<?php
declare(strict_types=1);

/**
 * Terminal web FileKuy — shell seperti CMD untuk pengguna yang login.
 * Perintah dijalankan lewat shell sistem (cmd.exe di Windows, sh di Linux),
 * output di-streaming baris demi baris (NDJSON) ke browser.
 * php & mysql dicari otomatis di DevStack/Laragon/XAMPP supaya langsung
 * bisa dipakai walau belum masuk PATH proses web server.
 */

function terminal_enabled(): bool
{
    $cfg = app_config();
    return !empty($cfg['terminal_enabled']);
}

function is_windows(): bool
{
    return DIRECTORY_SEPARATOR === '\\';
}

/** Folder-folder yang ditambahkan ke PATH terminal. */
function terminal_path_dirs(): array
{
    $cfg = app_config();
    $dirs = [];
    $add = static function (?string $dir) use (&$dirs): void {
        if ($dir && is_dir($dir) && !in_array($dir, $dirs, true)) $dirs[] = $dir;
    };

    foreach (explode('|', (string)($cfg['terminal_path_extra'] ?? '')) as $extra) {
        $add(trim($extra));
    }

    if (is_windows()) {
        // Kandidat root DevStack/Laragon/XAMPP: env, folder induk FileKuy
        // (mis. FileKuy di E:\laragon\www\filekuy -> E:\laragon), lalu semua drive.
        $roots = [];
        $addRoot = static function (?string $root) use (&$roots): void {
            if ($root && is_dir($root) && !in_array($root, $roots, true)) $roots[] = $root;
        };
        $addRoot(getenv('DEVSTACK_HOME') ?: null);
        $ancestor = APP_ROOT;
        for ($i = 0; $i < 4; $i++) {
            $ancestor = dirname($ancestor);
            $addRoot($ancestor);
            if (preg_match('/^[a-zA-Z]:\\\\?$/', $ancestor)) break;
        }
        foreach (range('A', 'Z') as $letter) {
            if (!is_dir($letter . ':\\')) continue;
            foreach (['DevStack', 'laragon', 'xampp'] as $name) {
                $addRoot($letter . ':\\' . $name);
            }
        }
        // MySQL Server resmi / MariaDB terpasang terpisah
        foreach (['C:\\Program Files\\MySQL\\MySQL Server *\\bin',
                  'C:\\Program Files\\MariaDB *\\bin'] as $pattern) {
            foreach (glob($pattern, GLOB_ONLYDIR) ?: [] as $d) $add($d);
        }

        foreach ($roots as $home) {
            // DevStack: versi aktif dari devstack.json didahulukan
            $jsonFile = $home . '\\devstack.json';
            if (is_file($jsonFile)) {
                $active = json_decode((string)file_get_contents($jsonFile), true);
                if (is_array($active)) {
                    if (!empty($active['php_active'])) $add($home . '\\bin\\php\\php-' . $active['php_active']);
                    if (!empty($active['mysql'])) $add($home . '\\bin\\mysql\\mysql-' . $active['mysql'] . '\\bin');
                }
                $add($home); // devstack.exe sendiri
            }
            // DevStack & Laragon: bin\php\php-*, bin\mysql\<versi>\bin, bin\mariadb\<versi>\bin
            // (versi terbaru dulu supaya yang terpakai yang paling baru)
            foreach (['\\bin\\php\\php-*', '\\bin\\mysql\\*\\bin', '\\bin\\mariadb\\*\\bin'] as $suffix) {
                $found = glob($home . $suffix, GLOB_ONLYDIR) ?: [];
                rsort($found, SORT_NATURAL);
                foreach ($found as $d) $add($d);
            }
            // XAMPP: php\, mysql\bin
            $add($home . '\\php');
            $add($home . '\\mysql\\bin');
        }
    }

    // PHP yang sedang menjalankan FileKuy (bila ini php CLI, bukan mod_php/httpd)
    if (defined('PHP_BINARY') && PHP_BINARY !== '' && str_starts_with(strtolower(basename(PHP_BINARY)), 'php')) {
        $add(dirname(PHP_BINARY));
    }
    return $dirs;
}

function terminal_env(array $sessionEnv): array
{
    $env = getenv() ?: [];
    if (!is_array($env)) $env = [];
    $sep = is_windows() ? ';' : ':';
    $pathKey = 'PATH';
    foreach (array_keys($env) as $k) {
        if (strtoupper($k) === 'PATH') { $pathKey = $k; break; }
    }
    $extra = terminal_path_dirs();
    if ($extra) {
        $env[$pathKey] = implode($sep, $extra) . $sep . ($env[$pathKey] ?? '');
    }
    $env['NO_COLOR'] = '1';
    $env['TERM'] = 'dumb';
    foreach ($sessionEnv as $k => $v) $env[$k] = $v;
    return $env;
}

/** Cari executable di PATH terminal (termasuk folder tambahan). */
function terminal_which(string $name): ?string
{
    $env = terminal_env([]);
    $sep = is_windows() ? ';' : ':';
    $exts = is_windows() ? ['.exe', '.bat', '.cmd', ''] : [''];
    foreach (explode($sep, $env['PATH'] ?? $env['Path'] ?? '') as $dir) {
        $dir = trim($dir, " \t\"");
        if ($dir === '') continue;
        foreach ($exts as $ext) {
            $candidate = $dir . DIRECTORY_SEPARATOR . $name . $ext;
            if (is_file($candidate) && (is_windows() || is_executable($candidate))) return $candidate;
        }
    }
    return null;
}

/** Jalankan perintah singkat dan ambil outputnya (untuk deteksi versi). */
function terminal_capture(string $command, string $cwd, int $timeoutSec = 5): ?string
{
    $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['redirect', 1]];
    $proc = @proc_open($command, $descriptors, $pipes, $cwd, terminal_env([]));
    if (!is_resource($proc)) return null;
    fclose($pipes[0]);
    stream_set_blocking($pipes[1], false);
    $out = '';
    $deadline = microtime(true) + $timeoutSec;
    while (microtime(true) < $deadline) {
        $chunk = fread($pipes[1], 8192);
        if ($chunk !== false && $chunk !== '') $out .= $chunk;
        $status = proc_get_status($proc);
        if (!$status['running']) break;
        usleep(20000);
    }
    $status = proc_get_status($proc);
    if ($status['running']) proc_terminate($proc, 9);
    fclose($pipes[1]);
    proc_close($proc);
    $out = trim(strip_ansi($out));
    if ($out === '') return null;
    // Lewati baris peringatan (mis. "Deprecated program name" MariaDB):
    // ambil baris yang benar-benar berisi versi.
    foreach (preg_split('/\R/', $out) ?: [] as $line) {
        if (preg_match('/^(PHP\s+\d|.*\bVer\s+\d|.*\bDistrib\s+\d)/', trim($line))) return trim($line);
    }
    return strtok($out, "\n");
}

function strip_ansi(string $text): string
{
    return (string)preg_replace('/\x1B\[[0-9;?]*[ -\/]*[@-~]|\x1B\][^\x07]*\x07|\x1B[@-Z\\-_]/', '', $text);
}

function terminal_default_cwd(): string
{
    $home = getenv('USERPROFILE') ?: getenv('HOME') ?: '';
    // Apache sebagai service berjalan sebagai SYSTEM: USERPROFILE-nya
    // C:\Windows\system32\config\systemprofile — bukan tempat mulai yang berguna.
    $isServiceProfile = is_windows() && $home !== ''
        && !preg_match('#^[a-zA-Z]:\\\\Users\\\\#i', $home);
    if ($home !== '' && is_dir($home) && !$isServiceProfile) return $home;
    return APP_ROOT;
}

function terminal_info(?string $drive, ?string $path): array
{
    start_session();
    if ($drive !== null && $drive !== '') {
        try {
            $r = resolve_path($drive, (string)$path);
            $_SESSION['fk_term_cwd'] = is_dir($r['abs']) ? $r['abs'] : dirname($r['abs']);
        } catch (Throwable) {
            // abaikan, pakai cwd sesi
        }
    }
    $cwd = $_SESSION['fk_term_cwd'] ?? terminal_default_cwd();
    if (!is_dir($cwd)) $cwd = terminal_default_cwd();
    // Sesi lama bisa terlanjur menyimpan folder profil service Apache.
    if (is_windows() && preg_match('#\\\\system32\\\\config\\\\systemprofile#i', $cwd)
        && ($drive === null || $drive === '')) {
        $cwd = terminal_default_cwd();
    }
    $_SESSION['fk_term_cwd'] = $cwd;

    $phpPath = terminal_which('php');
    $mysqlPath = terminal_which('mysql');
    return [
        'enabled' => terminal_enabled(),
        'os' => is_windows() ? 'Windows' : PHP_OS_FAMILY,
        'shell' => is_windows() ? 'cmd.exe' : '/bin/sh',
        'cwd' => $cwd,
        'user' => getenv('USERNAME') ?: getenv('USER') ?: '',
        'php' => $phpPath ? ['path' => $phpPath, 'version' => terminal_capture('php -v', $cwd)] : null,
        'mysql' => $mysqlPath ? ['path' => $mysqlPath, 'version' => terminal_capture('mysql --version', $cwd)] : null,
        'timeout' => (int)(app_config()['terminal_timeout'] ?? 120),
    ];
}

/** File penanda PID untuk tombol Stop / Ctrl+C. */
function terminal_pid_file(string $runId): string
{
    return sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'filekuy_term_' . hash('sha256', $runId) . '.pid';
}

function terminal_kill(string $runId): bool
{
    $file = terminal_pid_file($runId);
    if (!is_file($file)) return false;
    $pid = (int)file_get_contents($file);
    @unlink($file);
    if ($pid <= 0) return false;
    if (is_windows()) {
        @exec('taskkill /PID ' . $pid . ' /T /F 2>NUL');
    } else {
        @exec('kill -TERM -' . $pid . ' 2>/dev/null; kill -TERM ' . $pid . ' 2>/dev/null');
        usleep(200000);
        @exec('kill -KILL -' . $pid . ' 2>/dev/null; kill -KILL ' . $pid . ' 2>/dev/null');
    }
    return true;
}

/**
 * Perintah interaktif yang akan menggantung karena menunggu ketikan
 * (stdin terminal web tertutup). Kembalikan petunjuk penggantinya.
 */
function terminal_interactive_hint(string $command): ?string
{
    $cmd = trim($command);
    $lower = strtolower($cmd);
    if (preg_match('/^mysql(\.exe)?\b/', $lower) && !preg_match('/\s(-e|--execute|--version|-V|--help|<\s*\S)/', $lower)) {
        return null; // ditangani mode MySQL di sisi browser
    }
    if (preg_match('/^php(\.exe)?\s+-a\b/', $lower)) return null; // mode PHP di browser
    $interactive = [
        '/^(cmd|powershell|pwsh|bash|sh|zsh|fish)(\.exe)?\s*$/' => 'Shell di dalam shell tidak didukung — terminal ini sendiri sudah shell-nya. Langsung ketik perintahnya saja.',
        '/^(ssh|ftp|telnet|sftp)\b/' => 'Sesi interaktif jarak jauh tidak didukung di terminal web ini.',
        '/^(vim|vi|nano|emacs|edit|notepad)(\.exe)?\b/' => 'Editor teks layar-penuh tidak bisa jalan di sini. Pakai menu Text Editor FileKuy untuk mengedit file.',
        '/^(top|htop|less|more)\b/' => 'Program layar-penuh tidak didukung. Coba: ' . (is_windows() ? 'tasklist' : 'ps aux | head -20'),
        '/^(python3?|node|irb|psql|sqlite3)(\.exe)?\s*$/' => 'REPL interaktif tidak didukung. Jalankan file/skripnya, contoh: python skrip.py atau node app.js.',
        '/^php(\.exe)?\s*$/' => 'PHP tanpa argumen menunggu input. Coba: php -v, php file.php, atau php -a untuk mode PHP interaktif FileKuy.',
    ];
    foreach ($interactive as $pattern => $hint) {
        if (preg_match($pattern, $lower)) return $hint;
    }
    return null;
}

/** Selesaikan target cd terhadap cwd sekarang. Null bila folder tidak ada. */
function terminal_resolve_cd(string $cwd, string $target): ?string
{
    $target = trim($target, " \t\"'");
    if ($target === '' || $target === '~') {
        $home = getenv('USERPROFILE') ?: getenv('HOME') ?: '';
        return $home !== '' && is_dir($home) ? $home : null;
    }
    if (is_windows() && preg_match('/^[a-zA-Z]:$/', $target)) {
        $target .= '\\';
    }
    $isAbsolute = str_starts_with($target, '/') || str_starts_with($target, '\\')
        || (is_windows() && preg_match('/^[a-zA-Z]:[\\\\\/]/', $target));
    $abs = $isAbsolute ? $target : $cwd . DIRECTORY_SEPARATOR . $target;
    $real = realpath($abs);
    return ($real !== false && is_dir($real)) ? $real : null;
}

/**
 * Jalankan satu perintah dan streaming hasilnya sebagai NDJSON:
 * {"type":"out","data":"..."} ... {"type":"exit","code":0,"cwd":"..."}
 * Builtin cd/set/cls/help ditangani sendiri supaya cwd & env nempel.
 */
function terminal_run(string $command, string $runId, int $timeoutSec): void
{
    $cfg = app_config();
    $maxTimeout = (int)($cfg['terminal_timeout'] ?? 120);
    $timeoutSec = max(5, min($timeoutSec > 0 ? $timeoutSec : $maxTimeout, max($maxTimeout, 600)));

    start_session();
    $cwd = $_SESSION['fk_term_cwd'] ?? terminal_default_cwd();
    if (!is_dir($cwd)) $cwd = terminal_default_cwd();
    $sessionEnv = $_SESSION['fk_term_env'] ?? [];

    header('Content-Type: application/x-ndjson; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-cache');
    header('X-Accel-Buffering: no');
    while (ob_get_level() > 0) ob_end_flush();
    set_time_limit($timeoutSec + 30);
    ignore_user_abort(false);

    $send = static function (array $row): void {
        echo json_encode($row, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
        flush();
    };
    $finish = static function (int $code, string $cwdNow) use ($send): void {
        $send(['type' => 'exit', 'code' => $code, 'cwd' => $cwdNow]);
    };

    $cmd = trim($command);
    if ($cmd === '') { $finish(0, $cwd); return; }

    // ---- builtin: cls/clear, help, exit, pwd, cd, set, pindah drive "D:" ----
    $lower = strtolower($cmd);
    if (in_array($lower, ['cls', 'clear'], true)) {
        $send(['type' => 'clear']);
        $finish(0, $cwd);
        return;
    }
    if (in_array($lower, ['exit', 'quit'], true)) {
        $send(['type' => 'out', 'data' => "Terminal web tetap terbuka — tutup tab browser bila sudah selesai.\n"]);
        $finish(0, $cwd);
        return;
    }
    if ($lower === 'help' || $lower === 'bantuan') {
        $send(['type' => 'out', 'data' => terminal_help_text()]);
        $finish(0, $cwd);
        return;
    }
    if ($lower === 'pwd' || $lower === 'cd') {
        $send(['type' => 'out', 'data' => $cwd . "\n"]);
        $finish(0, $cwd);
        return;
    }
    if (is_windows() && preg_match('/^[a-zA-Z]:$/', $cmd)) {
        $target = terminal_resolve_cd($cwd, $cmd);
        if ($target === null) {
            $send(['type' => 'out', 'data' => "Drive $cmd tidak ditemukan.\n"]);
            $finish(1, $cwd);
            return;
        }
        $_SESSION['fk_term_cwd'] = $target;
        session_write_close();
        $finish(0, $target);
        return;
    }
    // cd [ /d ] <folder> [ && perintah lanjutan ]
    if (preg_match('/^cd(?:\s+\/d)?(?:\s+(.+?))?\s*(?:&&\s*(.+))?$/i', $cmd, $m)) {
        $target = terminal_resolve_cd($cwd, $m[1] ?? '');
        if ($target === null) {
            $send(['type' => 'out', 'data' => 'Folder tidak ditemukan: ' . ($m[1] ?? '') . "\n"]);
            $finish(1, $cwd);
            return;
        }
        $cwd = $target;
        $_SESSION['fk_term_cwd'] = $cwd;
        if (empty($m[2])) {
            session_write_close();
            $finish(0, $cwd);
            return;
        }
        $cmd = trim($m[2]); // lanjut jalankan sisanya di folder baru
        $lower = strtolower($cmd);
    }
    if (preg_match('/^set\s+([A-Za-z_][A-Za-z0-9_]*)=(.*)$/', $cmd, $m)) {
        $sessionEnv[$m[1]] = $m[2];
        $_SESSION['fk_term_env'] = $sessionEnv;
        session_write_close();
        $finish(0, $cwd);
        return;
    }
    if ($lower === 'set') {
        $lines = [];
        foreach (terminal_env($sessionEnv) as $k => $v) $lines[] = $k . '=' . $v;
        sort($lines);
        $send(['type' => 'out', 'data' => implode("\n", $lines) . "\n"]);
        $finish(0, $cwd);
        return;
    }

    $hint = terminal_interactive_hint($cmd);
    if ($hint !== null) {
        $send(['type' => 'out', 'data' => $hint . "\n"]);
        $finish(1, $cwd);
        return;
    }

    // Lepas kunci sesi supaya tombol Stop & halaman lain tidak ikut menunggu.
    session_write_close();

    $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
    $proc = @proc_open($cmd, $descriptors, $pipes, $cwd, terminal_env($sessionEnv));
    if (!is_resource($proc)) {
        $send(['type' => 'out', 'data' => "Gagal menjalankan perintah (proc_open tidak tersedia di server ini).\n"]);
        $finish(1, $cwd);
        return;
    }
    fclose($pipes[0]); // stdin tertutup: perintah yang menunggu input akan selesai/EOF
    stream_set_blocking($pipes[1], false);
    stream_set_blocking($pipes[2], false);

    $status = proc_get_status($proc);
    if ($runId !== '' && !empty($status['pid'])) {
        @file_put_contents(terminal_pid_file($runId), (string)$status['pid']);
    }

    $deadline = microtime(true) + $timeoutSec;
    $lastBeat = microtime(true);
    $sentBytes = 0;
    $truncated = false;
    $exitCode = null;
    $timedOut = false;

    while (true) {
        $read = [];
        if (!feof($pipes[1])) $read[] = $pipes[1];
        if (!feof($pipes[2])) $read[] = $pipes[2];
        if ($read) {
            $write = null; $except = null;
            if (@stream_select($read, $write, $except, 0, 100000) !== false) {
                foreach ($read as $pipe) {
                    $chunk = fread($pipe, 8192);
                    if ($chunk === false || $chunk === '') continue;
                    $chunk = strip_ansi($chunk);
                    if ($sentBytes > 5 * 1024 * 1024) {
                        if (!$truncated) {
                            $truncated = true;
                            $send(['type' => 'out', 'data' => "\n[output dipotong di 5 MB — arahkan ke file bila perlu, contoh: perintah > hasil.txt]\n"]);
                        }
                        continue;
                    }
                    $sentBytes += strlen($chunk);
                    $send(['type' => 'out', 'data' => $chunk]);
                }
            }
        }
        $status = proc_get_status($proc);
        if (!$status['running']) {
            $exitCode = $status['exitcode'];
            // kuras sisa output
            foreach ([$pipes[1], $pipes[2]] as $pipe) {
                while (!feof($pipe)) {
                    $chunk = fread($pipe, 8192);
                    if ($chunk === false || $chunk === '') break;
                    if ($sentBytes <= 5 * 1024 * 1024) {
                        $sentBytes += strlen($chunk);
                        $send(['type' => 'out', 'data' => strip_ansi($chunk)]);
                    }
                }
            }
            break;
        }
        if (microtime(true) > $deadline) {
            $timedOut = true;
            if ($runId !== '') terminal_kill($runId);
            proc_terminate($proc, 9);
            $send(['type' => 'out', 'data' => "\n[perintah dihentikan: melewati batas $timeoutSec detik. Naikkan TERMINAL_TIMEOUT di .env bila memang perlu.]\n"]);
            break;
        }
        if (microtime(true) - $lastBeat > 2) {
            // heartbeat: flush berkala supaya putusnya koneksi (tombol Stop
            // di browser) cepat terdeteksi walau perintah tidak mengeluarkan output
            $lastBeat = microtime(true);
            $send(['type' => 'ping']);
        }
        if (connection_aborted()) {
            if ($runId !== '') terminal_kill($runId);
            proc_terminate($proc, 9);
            break;
        }
        if (!$read) usleep(50000);
    }

    fclose($pipes[1]);
    fclose($pipes[2]);
    $closeCode = proc_close($proc);
    if ($runId !== '') @unlink(terminal_pid_file($runId));
    if ($exitCode === null || $exitCode === -1) $exitCode = $closeCode;
    $finish($timedOut ? 124 : (int)$exitCode, $cwd);
}

function terminal_help_text(): string
{
    $win = is_windows();
    $lines = [
        'Terminal FileKuy — perintah dijalankan di komputer/server ini, seperti CMD.',
        '',
        'Contoh:',
        '  php -v                          versi PHP',
        '  php file.php                    jalankan skrip PHP',
        '  php -S localhost:8000           server PHP bawaan (Ctrl+C untuk stop)',
        '  mysql --version                 versi client MySQL',
        '  mysql -u root                   masuk mode MySQL interaktif (prompt mysql>)',
        '  mysql -u root -e "SHOW DATABASES;"',
        $win ? '  dir                             daftar isi folder' : '  ls -la                          daftar isi folder',
        $win ? '  cd C:\\DevStack\\www             pindah folder (cwd nempel)' : '  cd /var/www                     pindah folder (cwd nempel)',
        $win ? '  D:                              pindah drive' : '  cd ~                            ke folder home',
        '  set NAMA=nilai                  set variabel lingkungan sesi ini',
        '  cls                             bersihkan layar',
        '',
        'Tombol: panah atas/bawah = riwayat, Tab = lengkapi nama file/perintah,',
        'Ctrl+C = hentikan perintah yang jalan, Ctrl+L = bersihkan layar.',
        '',
        'Catatan: program layar-penuh (vim, top) dan REPL lain tidak didukung;',
        'mode MySQL & PHP interaktif FileKuy yang menggantikannya.',
    ];
    return implode("\n", $lines) . "\n";
}

/** Lengkapi nama file/folder untuk tombol Tab. */
function terminal_complete(string $cwd, string $prefix): array
{
    $dirPart = '';
    $namePart = $prefix;
    $pos = max(strrpos($prefix, '/'), is_windows() ? (strrpos($prefix, '\\') ?: -1) : -1);
    if ($pos !== false && $pos >= 0) {
        $dirPart = substr($prefix, 0, $pos + 1);
        $namePart = substr($prefix, $pos + 1);
    }
    $base = $dirPart === '' ? $cwd : terminal_resolve_cd($cwd, rtrim($dirPart, '/\\'));
    if ($base === null) return [];
    $matches = [];
    foreach (@scandir($base) ?: [] as $name) {
        if ($name === '.' || $name === '..') continue;
        if ($namePart !== '' && stripos($name, $namePart) !== 0) continue;
        $isDir = is_dir($base . DIRECTORY_SEPARATOR . $name);
        $matches[] = $dirPart . $name . ($isDir ? DIRECTORY_SEPARATOR : '');
        if (count($matches) >= 40) break;
    }
    sort($matches, SORT_NATURAL | SORT_FLAG_CASE);
    return $matches;
}
