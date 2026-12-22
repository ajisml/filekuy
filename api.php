<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/filesystem.php';
require __DIR__ . '/app/terminal.php';
require __DIR__ . '/app/updater.php';

if (!is_logged_in()) json_out(['ok' => false, 'error' => 'Belum login.'], 401);

$action = (string)($_GET['action'] ?? '');
$cfg = app_config();

/** Body JSON untuk POST (upload & download-zip pakai form biasa). */
function body(): array
{
    static $b = null;
    if ($b !== null) return $b;
    $raw = file_get_contents('php://input') ?: '';
    $decoded = json_decode($raw, true);
    $b = is_array($decoded) ? $decoded : $_POST;
    return $b;
}
function param(string $key, $default = null)
{
    $b = body();
    return $b[$key] ?? ($_GET[$key] ?? $default);
}
function root_rel(): array
{
    return [(string)param('drive', ''), (string)param('path', '')];
}

try {
    switch ($action) {
        case 'terminal_info': {
            if (!terminal_enabled()) json_out(['ok' => true, 'enabled' => false]);
            json_out(['ok' => true] + terminal_info(
                isset($_GET['drive']) ? (string)$_GET['drive'] : null,
                isset($_GET['path']) ? (string)$_GET['path'] : null
            ));
        }

        case 'terminal_complete': {
            if (!terminal_enabled()) json_out(['ok' => false, 'error' => 'Terminal dimatikan di .env (TERMINAL_ENABLED=false).'], 403);
            start_session();
            $cwd = $_SESSION['fk_term_cwd'] ?? terminal_default_cwd();
            session_write_close();
            json_out(['ok' => true, 'matches' => terminal_complete($cwd, (string)($_GET['prefix'] ?? ''))]);
        }

        case 'update_check': {
            json_out(['ok' => true] + updater_check(!empty($_GET['force'])));
        }

        case 'update_backups': {
            json_out(['ok' => true, 'current' => FILEKUY_VERSION, 'backups' => updater_list_backups()]);
        }

        case 'drives': {
            $roots = array_map(static fn($r) => ['id' => $r['id'], 'label' => $r['label'], 'kind' => $r['kind']], list_roots());
            json_out(['ok' => true, 'drives' => $roots, 'show_hidden' => (bool)$cfg['show_hidden'],
                      'max_upload_mb' => (int)$cfg['max_upload_mb']]);
        }

        case 'list': {
            [$drive, $path] = root_rel();
            $showHidden = filter_var(param('hidden', $cfg['show_hidden']), FILTER_VALIDATE_BOOLEAN);
            json_out(['ok' => true] + list_dir($drive, $path, $showHidden));
        }

        case 'search': {
            [$drive, $path] = root_rel();
            $showHidden = filter_var(param('hidden', $cfg['show_hidden']), FILTER_VALIDATE_BOOLEAN);
            json_out(['ok' => true] + search_files($drive, $path, (string)param('q', ''), $showHidden));
        }

        case 'tree': { // anak folder+file untuk sidebar editor
            [$drive, $path] = root_rel();
            $showHidden = filter_var(param('hidden', $cfg['show_hidden']), FILTER_VALIDATE_BOOLEAN);
            json_out(['ok' => true] + list_dir($drive, $path, $showHidden));
        }

        case 'read': {
            [$drive, $path] = root_rel();
            $r = resolve_path($drive, $path);
            if (!is_file($r['abs'])) throw new RuntimeException('Bukan file.');
            $max = (int)$cfg['editor_max_kb'] * 1024;
            $size = (int)filesize($r['abs']);
            if ($size > $max) {
                throw new RuntimeException('File terlalu besar untuk editor (' . human_size($size) . ', batas ' . human_size($max) . '). Naikkan EDITOR_MAX_KB di .env bila perlu.');
            }
            $content = file_get_contents($r['abs']);
            if ($content === false) throw new RuntimeException('File tidak bisa dibaca.');
            if (str_contains(substr($content, 0, 8192), "\0")) {
                throw new RuntimeException('File ini biner, bukan teks — tidak bisa dibuka di editor.');
            }
            json_out(['ok' => true, 'name' => basename($r['abs']), 'path' => $r['rel'],
                      'content' => $content, 'mtime' => (int)filemtime($r['abs']), 'size' => $size]);
        }

        case 'properties': {
            [$drive, $path] = root_rel();
            $r = resolve_path($drive, $path);
            $info = entry_info($r['abs'], $r['rel']);
            $info['abs_path'] = $r['abs'];
            $info['mime'] = is_file($r['abs']) ? (mime_content_type($r['abs']) ?: '-') : 'folder';
            if (is_dir($r['abs'])) $info += dir_stats($r['abs']);
            json_out(['ok' => true, 'info' => $info]);
        }

        case 'download': {
            [$drive, $path] = root_rel();
            $r = resolve_path($drive, $path);
            if (is_dir($r['abs'])) { // folder -> zip sementara
                require_zip();
                $tmp = tempnam(sys_get_temp_dir(), 'filekuy_');
                $zip = new ZipArchive();
                if ($zip->open($tmp, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                    throw new RuntimeException('Gagal membuat ZIP.');
                }
                add_to_zip($zip, $r['abs'], basename($r['abs']));
                $zip->close();
                send_file($tmp, basename($r['abs']) . '.zip', 'application/zip', true);
            }
            send_file($r['abs'], basename($r['abs']), 'application/octet-stream', false);
        }

        case 'preview': {
            [$drive, $path] = root_rel();
            $r = resolve_path($drive, $path);
            if (!is_file($r['abs'])) throw new RuntimeException('Bukan file.');
            $mime = mime_content_type($r['abs']) ?: 'application/octet-stream';
            // Jangan sajikan HTML/PHP sebagai halaman (XSS / eksekusi tampilan)
            if (preg_match('#^(text/html|application/xhtml|image/svg)#', $mime)) $mime = 'text/plain; charset=utf-8';
            header('Content-Type: ' . $mime);
            header('Content-Length: ' . filesize($r['abs']));
            header('Content-Disposition: inline; filename="' . rawurlencode(basename($r['abs'])) . '"');
            header('X-Content-Type-Options: nosniff');
            readfile($r['abs']);
            exit;
        }
    }

    // ---- Semua aksi ubah-data di bawah ini POST + CSRF ----
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false, 'error' => 'Metode tidak didukung.'], 405);
    check_csrf();

    switch ($action) {
        case 'terminal_run': {
            if (!terminal_enabled()) json_out(['ok' => false, 'error' => 'Terminal dimatikan di .env (TERMINAL_ENABLED=false).'], 403);
            terminal_run(
                (string)param('command', ''),
                (string)param('run_id', ''),
                (int)param('timeout', 0)
            );
            exit;
        }

        case 'terminal_kill': {
            if (!terminal_enabled()) json_out(['ok' => false, 'error' => 'Terminal dimatikan di .env (TERMINAL_ENABLED=false).'], 403);
            $killed = terminal_kill((string)param('run_id', ''));
            session_write_close();
            json_out(['ok' => true, 'killed' => $killed]);
        }

        case 'update_apply': {
            set_time_limit(600);
            session_write_close();
            json_out(['ok' => true] + updater_apply_github());
        }

        case 'update_upload': {
            set_time_limit(600);
            if (empty($_FILES['package']) || ($_FILES['package']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                throw new RuntimeException('Tidak ada file ZIP yang diunggah.');
            }
            $tmp = (string)$_FILES['package']['tmp_name'];
            if (!is_uploaded_file($tmp)) throw new RuntimeException('Unggahan tidak valid.');
            if ((int)$_FILES['package']['size'] > 50 * 1024 * 1024) {
                throw new RuntimeException('ZIP pembaruan melebihi 50 MB.');
            }
            session_write_close();
            json_out(['ok' => true] + updater_apply_zip($tmp, 'Upload manual ' . basename((string)$_FILES['package']['name'])));
        }

        case 'update_restore': {
            set_time_limit(600);
            session_write_close();
            json_out(['ok' => true] + updater_restore_backup((string)param('name', '')));
        }

        case 'mkdir': {
            [$drive, $path] = root_rel();
            $name = validate_name((string)param('name', ''));
            $target = resolve_path($drive, ($path === '' ? $name : $path . '/' . $name), false);
            if (file_exists($target['abs'])) throw new RuntimeException('Sudah ada yang bernama "' . $name . '".');
            if (!@mkdir($target['abs'], 0775)) throw new RuntimeException('Gagal membuat folder (izin akses?).');
            json_out(['ok' => true, 'path' => $target['rel']]);
        }

        case 'create': {
            [$drive, $path] = root_rel();
            $name = validate_name((string)param('name', ''));
            $target = resolve_path($drive, ($path === '' ? $name : $path . '/' . $name), false);
            if (file_exists($target['abs'])) throw new RuntimeException('Sudah ada yang bernama "' . $name . '".');
            if (@file_put_contents($target['abs'], (string)param('content', '')) === false) {
                throw new RuntimeException('Gagal membuat file (izin akses?).');
            }
            json_out(['ok' => true, 'path' => $target['rel']]);
        }

        case 'rename': {
            [$drive, $path] = root_rel();
            $name = validate_name((string)param('name', ''));
            $r = resolve_path($drive, $path);
            if ($r['rel'] === '') throw new RuntimeException('Root drive tidak bisa di-rename.');
            if (is_protected($r['abs'])) throw new RuntimeException('File inti FileKuy tidak bisa di-rename. Edit isinya saja lewat editor.');
            $parentRel = str_contains($r['rel'], '/') ? substr($r['rel'], 0, strrpos($r['rel'], '/')) : '';
            $target = resolve_path($drive, ($parentRel === '' ? $name : $parentRel . '/' . $name), false);
            if (file_exists($target['abs'])) throw new RuntimeException('Sudah ada yang bernama "' . $name . '".');
            if (!@rename($r['abs'], $target['abs'])) throw new RuntimeException('Gagal rename (izin akses?).');
            json_out(['ok' => true, 'path' => $target['rel']]);
        }

        case 'delete': {
            $drive = (string)param('drive', '');
            $paths = (array)param('paths', []);
            if (!$paths) throw new RuntimeException('Tidak ada yang dipilih.');
            $deleted = 0; $errors = [];
            foreach ($paths as $p) {
                try {
                    $r = resolve_path($drive, (string)$p);
                    if ($r['rel'] === '') throw new RuntimeException('Root drive tidak bisa dihapus.');
                    if (is_protected($r['abs'])) throw new RuntimeException(basename($r['abs']) . ' adalah file inti FileKuy, tidak bisa dihapus dari sini.');
                    delete_recursive($r['abs']);
                    $deleted++;
                } catch (Throwable $ex) { $errors[] = $ex->getMessage(); }
            }
            json_out(['ok' => $deleted > 0, 'deleted' => $deleted, 'errors' => $errors,
                      'error' => $deleted === 0 ? implode(' ', $errors) : null]);
        }

        case 'paste': { // copy / move dari clipboard, boleh lintas drive
            $mode = (string)param('mode', 'copy');
            $srcDrive = (string)param('src_drive', '');
            $dstDrive = (string)param('dst_drive', '');
            $dstPath = (string)param('dst_path', '');
            $paths = (array)param('paths', []);
            if (!$paths) throw new RuntimeException('Clipboard kosong.');
            $dst = resolve_path($dstDrive, $dstPath);
            if (!is_dir($dst['abs'])) throw new RuntimeException('Tujuan bukan folder.');
            $done = 0; $errors = [];
            foreach ($paths as $p) {
                try {
                    $src = resolve_path($srcDrive, (string)$p);
                    if ($src['rel'] === '') throw new RuntimeException('Root drive tidak bisa disalin/dipindah.');
                    if ($mode === 'move' && is_protected($src['abs'])) {
                        throw new RuntimeException(basename($src['abs']) . ' adalah file inti FileKuy, tidak bisa dipindah.');
                    }
                    $targetAbs = $dst['abs'] . DIRECTORY_SEPARATOR . basename($src['abs']);
                    if (is_dir($src['abs']) && str_starts_with($targetAbs . DIRECTORY_SEPARATOR, rtrim($src['abs'], DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR)) {
                        throw new RuntimeException('Folder tidak bisa dipindah ke dalam dirinya sendiri.');
                    }
                    if (realpath(dirname($targetAbs)) === realpath(dirname($src['abs'])) && basename($targetAbs) === basename($src['abs']) && $mode === 'move') {
                        $done++; continue; // sudah di tempatnya
                    }
                    $targetAbs = unique_path($targetAbs);
                    if ($mode === 'move') {
                        if (!@rename($src['abs'], $targetAbs)) { // lintas drive: salin lalu hapus
                            copy_recursive($src['abs'], $targetAbs);
                            delete_recursive($src['abs']);
                        }
                    } else {
                        copy_recursive($src['abs'], $targetAbs);
                    }
                    $done++;
                } catch (Throwable $ex) { $errors[] = $ex->getMessage(); }
            }
            json_out(['ok' => $done > 0, 'done' => $done, 'errors' => $errors,
                      'error' => $done === 0 ? implode(' ', $errors) : null]);
        }

        case 'upload': {
            [$drive, $path] = root_rel();
            $dst = resolve_path($drive, $path);
            if (!is_dir($dst['abs'])) throw new RuntimeException('Tujuan bukan folder.');
            if (empty($_FILES['files'])) throw new RuntimeException('Tidak ada file yang diunggah.');
            $maxBytes = (int)$cfg['max_upload_mb'] * 1024 * 1024;
            $saved = []; $errors = [];
            $files = $_FILES['files'];
            $count = is_array($files['name']) ? count($files['name']) : 1;
            for ($i = 0; $i < $count; $i++) {
                $name = is_array($files['name']) ? $files['name'][$i] : $files['name'];
                $tmp  = is_array($files['tmp_name']) ? $files['tmp_name'][$i] : $files['tmp_name'];
                $err  = is_array($files['error']) ? $files['error'][$i] : $files['error'];
                $size = is_array($files['size']) ? $files['size'][$i] : $files['size'];
                try {
                    $name = validate_name(basename((string)$name));
                    if ($err !== UPLOAD_ERR_OK) throw new RuntimeException($name . ': unggahan gagal (kode ' . $err . '). Cek upload_max_filesize di php.ini.');
                    if ($size > $maxBytes) throw new RuntimeException($name . ' melebihi batas ' . $cfg['max_upload_mb'] . ' MB.');
                    $targetAbs = unique_path($dst['abs'] . DIRECTORY_SEPARATOR . $name);
                    if (is_protected($dst['abs'] . DIRECTORY_SEPARATOR . $name) && file_exists($dst['abs'] . DIRECTORY_SEPARATOR . $name)) {
                        throw new RuntimeException($name . ' adalah file inti FileKuy, tidak bisa ditimpa lewat unggah.');
                    }
                    if (!move_uploaded_file($tmp, $targetAbs)) throw new RuntimeException($name . ': gagal menyimpan (izin akses?).');
                    $saved[] = basename($targetAbs);
                } catch (Throwable $ex) { $errors[] = $ex->getMessage(); }
            }
            json_out(['ok' => count($saved) > 0, 'saved' => $saved, 'errors' => $errors,
                      'error' => count($saved) === 0 ? implode(' ', $errors) : null]);
        }

        case 'zip': { // kompres pilihan menjadi satu .zip di folder yang sama
            $drive = (string)param('drive', '');
            $paths = (array)param('paths', []);
            $zipName = validate_name((string)param('name', 'arsip.zip'));
            if (!str_ends_with(strtolower($zipName), '.zip')) $zipName .= '.zip';
            if (!$paths) throw new RuntimeException('Tidak ada yang dipilih.');
            require_zip();
            $first = resolve_path($drive, (string)$paths[0]);
            $parentRel = str_contains($first['rel'], '/') ? substr($first['rel'], 0, strrpos($first['rel'], '/')) : '';
            $target = resolve_path($drive, ($parentRel === '' ? $zipName : $parentRel . '/' . $zipName), false);
            $targetAbs = unique_path($target['abs']);
            $zip = new ZipArchive();
            if ($zip->open($targetAbs, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Gagal membuat ZIP (izin akses?).');
            }
            foreach ($paths as $p) {
                $r = resolve_path($drive, (string)$p);
                if ($r['rel'] === '') throw new RuntimeException('Root drive tidak bisa dikompres dari sini.');
                add_to_zip($zip, $r['abs'], basename($r['abs']));
            }
            $zip->close();
            json_out(['ok' => true, 'name' => basename($targetAbs)]);
        }

        case 'download_zip': { // unduh banyak pilihan sebagai satu ZIP
            $drive = (string)param('drive', '');
            $paths = (array)param('paths', []);
            if (!$paths) throw new RuntimeException('Tidak ada yang dipilih.');
            require_zip();
            $tmp = tempnam(sys_get_temp_dir(), 'filekuy_');
            $zip = new ZipArchive();
            if ($zip->open($tmp, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Gagal membuat ZIP.');
            }
            foreach ($paths as $p) {
                $r = resolve_path($drive, (string)$p);
                if ($r['rel'] === '') continue;
                add_to_zip($zip, $r['abs'], basename($r['abs']));
            }
            $zip->close();
            send_file($tmp, 'filekuy-' . date('Ymd-His') . '.zip', 'application/zip', true);
        }

        case 'extract': {
            [$drive, $path] = root_rel();
            $r = resolve_path($drive, $path);
            if (!is_file($r['abs']) || ext_of($r['abs']) !== 'zip') throw new RuntimeException('Pilih file .zip dulu.');
            require_zip();
            $zip = new ZipArchive();
            if ($zip->open($r['abs']) !== true) throw new RuntimeException('File ZIP tidak bisa dibuka.');
            $destName = validate_name(pathinfo($r['abs'], PATHINFO_FILENAME));
            $parentRel = str_contains($r['rel'], '/') ? substr($r['rel'], 0, strrpos($r['rel'], '/')) : '';
            $dest = resolve_path($drive, ($parentRel === '' ? $destName : $parentRel . '/' . $destName), false);
            $destAbs = unique_path($dest['abs']);
            if (!@mkdir($destAbs, 0775, true)) throw new RuntimeException('Gagal membuat folder hasil ekstrak.');
            $destReal = realpath($destAbs);
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $entry = $zip->getNameIndex($i);
                if ($entry === false) continue;
                $clean = normalize_rel($entry);
                if ($clean === '') continue;
                $out = $destReal . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $clean);
                if (!str_starts_with($out, $destReal . DIRECTORY_SEPARATOR)) continue; // zip-slip
                if (str_ends_with($entry, '/')) { @mkdir($out, 0775, true); continue; }
                @mkdir(dirname($out), 0775, true);
                $in = $zip->getStream($entry);
                if ($in === false) continue;
                $fh = fopen($out, 'wb');
                if ($fh) { stream_copy_to_stream($in, $fh); fclose($fh); }
                fclose($in);
            }
            $zip->close();
            json_out(['ok' => true, 'folder' => basename($destAbs)]);
        }

        case 'save': {
            [$drive, $path] = root_rel();
            $content = (string)param('content', '');
            $knownMtime = (int)param('mtime', 0);
            $force = filter_var(param('force', false), FILTER_VALIDATE_BOOLEAN);
            $r = resolve_path($drive, $path);
            if (!is_file($r['abs'])) throw new RuntimeException('Bukan file.');
            $currentMtime = (int)filemtime($r['abs']);
            if (!$force && $knownMtime > 0 && $currentMtime !== $knownMtime) {
                json_out(['ok' => false, 'conflict' => true,
                          'error' => 'File ini berubah di server sejak kamu membukanya. Timpa dengan versimu?'], 409);
            }
            $tmp = $r['abs'] . '.filekuy-tmp';
            if (@file_put_contents($tmp, $content) === false || !@rename($tmp, $r['abs'])) {
                @unlink($tmp);
                throw new RuntimeException('Gagal menyimpan (izin akses?).');
            }
            clearstatcache(true, $r['abs']);
            json_out(['ok' => true, 'mtime' => (int)filemtime($r['abs']), 'size' => strlen($content)]);
        }

        case 'chmod': {
            [$drive, $path] = root_rel();
            $perm = (string)param('perm', '');
            if (!preg_match('/^[0-7]{3,4}$/', $perm)) throw new RuntimeException('Izin harus 3-4 digit oktal, contoh 644 atau 755.');
            $r = resolve_path($drive, $path);
            if (!@chmod($r['abs'], octdec($perm))) throw new RuntimeException('Gagal mengubah izin (sistem ini mungkin tidak mendukung chmod).');
            json_out(['ok' => true]);
        }

        default:
            json_out(['ok' => false, 'error' => 'Aksi tidak dikenal.'], 400);
    }
} catch (Throwable $ex) {
    json_out(['ok' => false, 'error' => $ex->getMessage()], 400);
}

function send_file(string $abs, string $downloadName, string $mime, bool $deleteAfter): void
{
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($abs));
    header('Content-Disposition: attachment; filename="' . rawurlencode($downloadName) . '"');
    header('X-Content-Type-Options: nosniff');
    $fh = fopen($abs, 'rb');
    if ($fh) {
        while (!feof($fh)) { echo fread($fh, 8192); flush(); }
        fclose($fh);
    }
    if ($deleteAfter) @unlink($abs);
    exit;
}
