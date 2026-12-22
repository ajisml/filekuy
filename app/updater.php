<?php
declare(strict_types=1);

/**
 * Pembaruan FileKuy dari GitHub Releases (ajisml/filekuy).
 * Alur aman: cek release -> unduh ZIP -> verifikasi SHA-256 (digest GitHub)
 * -> backup versi sekarang -> ekstrak ke staging (anti zip-slip)
 * -> salin menimpa, kecuali .env dan storage/ yang dipertahankan.
 */

require_once __DIR__ . '/version.php';

function updater_repo(): string
{
    $cfg = app_config();
    $repo = trim((string)($cfg['update_repo'] ?? ''));
    return $repo !== '' ? $repo : FILEKUY_UPDATE_REPO;
}

function updater_api_base(): string
{
    $cfg = app_config();
    $base = rtrim(trim((string)($cfg['update_api_base'] ?? '')), '/');
    return $base !== '' ? $base : 'https://api.github.com';
}

function updater_storage_dir(): string
{
    $dir = APP_ROOT . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'updates';
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    return $dir;
}

/** HTTP GET sederhana (curl bila ada, selain itu stream). */
function updater_http_get(string $url, int $timeoutSec = 30): array
{
    $headers = [
        'User-Agent: FileKuy-Updater/' . FILEKUY_VERSION,
        'Accept: application/vnd.github+json',
    ];
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => $timeoutSec,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        $body = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        if ($body === false) throw new RuntimeException('Gagal menghubungi GitHub: ' . $error);
        return ['status' => $status, 'body' => (string)$body];
    }
    $context = stream_context_create(['http' => [
        'method' => 'GET',
        'header' => implode("\r\n", $headers),
        'timeout' => $timeoutSec,
        'ignore_errors' => true,
        'follow_location' => 1,
    ]]);
    $body = @file_get_contents($url, false, $context);
    if ($body === false) throw new RuntimeException('Gagal menghubungi GitHub (cek koneksi internet server).');
    $status = 0;
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $line, $m)) $status = (int)$m[1];
    }
    return ['status' => $status, 'body' => $body];
}

/** Info release terbaru dari GitHub (di-cache 1 jam di storage/updates). */
function updater_check(bool $force = false): array
{
    $cacheFile = updater_storage_dir() . DIRECTORY_SEPARATOR . 'check-cache.json';
    if (!$force && is_file($cacheFile) && filemtime($cacheFile) > time() - 3600) {
        $cached = json_decode((string)file_get_contents($cacheFile), true);
        if (is_array($cached) && isset($cached['latest'])) {
            $cached['current'] = FILEKUY_VERSION;
            $cached['update_available'] = version_compare($cached['latest'], FILEKUY_VERSION, '>');
            $cached['cached'] = true;
            return $cached;
        }
    }

    $repo = updater_repo();
    $res = updater_http_get(updater_api_base() . '/repos/' . $repo . '/releases/latest');
    if ($res['status'] === 404) throw new RuntimeException("Release tidak ditemukan di github.com/$repo.");
    if ($res['status'] === 403) throw new RuntimeException('GitHub membatasi permintaan (rate limit). Coba lagi nanti.');
    if ($res['status'] !== 200) throw new RuntimeException('GitHub menjawab HTTP ' . $res['status'] . '.');
    $release = json_decode($res['body'], true);
    if (!is_array($release) || empty($release['tag_name'])) {
        throw new RuntimeException('Respons GitHub tidak dikenali.');
    }

    $asset = null;
    foreach ($release['assets'] ?? [] as $a) {
        if (strtolower((string)($a['name'] ?? '')) === 'filekuy.zip') { $asset = $a; break; }
    }
    if ($asset === null) {
        foreach ($release['assets'] ?? [] as $a) {
            if (str_ends_with(strtolower((string)($a['name'] ?? '')), '.zip')) { $asset = $a; break; }
        }
    }

    $latest = ltrim((string)$release['tag_name'], 'vV');
    $info = [
        'current' => FILEKUY_VERSION,
        'latest' => $latest,
        'update_available' => version_compare($latest, FILEKUY_VERSION, '>'),
        'release_name' => (string)($release['name'] ?? $release['tag_name']),
        'release_url' => (string)($release['html_url'] ?? ''),
        'published_at' => (string)($release['published_at'] ?? ''),
        'notes' => (string)($release['body'] ?? ''),
        'asset' => $asset ? [
            'name' => (string)$asset['name'],
            'size' => (int)($asset['size'] ?? 0),
            'url' => (string)($asset['browser_download_url'] ?? ''),
            'digest' => (string)($asset['digest'] ?? ''),
        ] : null,
        'repo' => $repo,
        'checked_at' => date('c'),
        'cached' => false,
    ];
    @file_put_contents($cacheFile, json_encode($info));
    return $info;
}

/** Unduh file ke disk (streaming, batas 50 MB). */
function updater_download(string $url, string $dest): void
{
    $host = parse_url($url, PHP_URL_HOST);
    $allowedHosts = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'];
    // Base API khusus (mis. untuk uji lokal) boleh mengunduh dari host-nya sendiri.
    $apiHost = parse_url(updater_api_base(), PHP_URL_HOST);
    if ($apiHost) $allowedHosts[] = $apiHost;
    if (!in_array($host, $allowedHosts, true)) {
        throw new RuntimeException('Alamat unduhan tidak dikenal: ' . $host);
    }
    $maxBytes = 50 * 1024 * 1024;
    $out = fopen($dest, 'wb');
    if ($out === false) throw new RuntimeException('Tidak bisa menulis file unduhan di storage/updates.');

    if (function_exists('curl_init')) {
        $written = 0;
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 300,
            CURLOPT_HTTPHEADER => ['User-Agent: FileKuy-Updater/' . FILEKUY_VERSION],
            CURLOPT_WRITEFUNCTION => static function ($ch, $chunk) use ($out, &$written, $maxBytes) {
                $written += strlen($chunk);
                if ($written > $maxBytes) return 0; // batalkan
                return fwrite($out, $chunk);
            },
        ]);
        $ok = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        fclose($out);
        if ($ok === false || $status !== 200) {
            @unlink($dest);
            throw new RuntimeException('Unduhan gagal (HTTP ' . $status . ($error ? ', ' . $error : '') . ').');
        }
        return;
    }

    $context = stream_context_create(['http' => [
        'header' => 'User-Agent: FileKuy-Updater/' . FILEKUY_VERSION,
        'timeout' => 300,
        'follow_location' => 1,
    ]]);
    $in = @fopen($url, 'rb', false, $context);
    if ($in === false) {
        fclose($out);
        @unlink($dest);
        throw new RuntimeException('Unduhan gagal (cek koneksi internet server).');
    }
    $written = stream_copy_to_stream($in, $out, $maxBytes + 1);
    fclose($in);
    fclose($out);
    if ($written === false || $written > $maxBytes) {
        @unlink($dest);
        throw new RuntimeException('Unduhan gagal atau melebihi 50 MB.');
    }
}

/** Path yang tidak boleh ditimpa pembaruan. */
function updater_is_preserved(string $relativePath): bool
{
    $rel = str_replace('\\', '/', $relativePath);
    return $rel === '.env'
        || $rel === 'storage' || str_starts_with($rel, 'storage/')
        || $rel === '.git' || str_starts_with($rel, '.git/');
}

/** Backup seluruh FileKuy sekarang (kecuali storage/updates) ke ZIP. */
function updater_backup(): string
{
    if (!class_exists('ZipArchive')) throw new RuntimeException('Ekstensi PHP zip tidak aktif di server ini.');
    $dir = updater_storage_dir() . DIRECTORY_SEPARATOR . 'backups';
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $name = 'filekuy-backup-v' . FILEKUY_VERSION . '-' . date('Ymd-His') . '.zip';
    $path = $dir . DIRECTORY_SEPARATOR . $name;
    $zip = new ZipArchive();
    if ($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
        throw new RuntimeException('Tidak bisa membuat file backup di storage/updates/backups.');
    }
    $rootLen = strlen(APP_ROOT) + 1;
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator(APP_ROOT, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::SELF_FIRST
    );
    foreach ($iterator as $item) {
        $rel = str_replace('\\', '/', substr($item->getPathname(), $rootLen));
        if ($rel === 'storage/updates' || str_starts_with($rel, 'storage/updates/')) continue;
        if ($item->isDir()) {
            $zip->addEmptyDir($rel);
        } elseif ($item->isFile()) {
            $zip->addFile($item->getPathname(), $rel);
        }
    }
    $zip->close();
    return $path;
}

function updater_list_backups(): array
{
    $dir = updater_storage_dir() . DIRECTORY_SEPARATOR . 'backups';
    $backups = [];
    foreach (glob($dir . DIRECTORY_SEPARATOR . '*.zip') ?: [] as $file) {
        $backups[] = [
            'name' => basename($file),
            'size' => filesize($file),
            'mtime' => filemtime($file),
        ];
    }
    usort($backups, static fn($a, $b) => $b['mtime'] <=> $a['mtime']);
    return $backups;
}

function updater_delete_tree(string $dir): void
{
    if (!is_dir($dir)) return;
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($iterator as $item) {
        $item->isDir() ? @rmdir($item->getPathname()) : @unlink($item->getPathname());
    }
    @rmdir($dir);
}

/**
 * Pasang ZIP pembaruan (dari GitHub atau upload manual).
 * Mengembalikan ringkasan: versi baru, jumlah file, nama backup.
 */
function updater_apply_zip(string $zipPath, string $sourceLabel): array
{
    if (!class_exists('ZipArchive')) throw new RuntimeException('Ekstensi PHP zip tidak aktif di server ini.');
    if (!is_writable(APP_ROOT)) {
        throw new RuntimeException('Folder FileKuy tidak bisa ditulis web server: ' . APP_ROOT);
    }
    $zip = new ZipArchive();
    if ($zip->open($zipPath) !== true) throw new RuntimeException('File ZIP tidak bisa dibuka / rusak.');

    // Tentukan prefix folder di dalam ZIP (filekuy/... atau langsung di akar)
    $prefix = '';
    $hasIndex = false;
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $name = str_replace('\\', '/', (string)$zip->getNameIndex($i));
        if ($name === 'index.php' || $name === 'app/version.php') $hasIndex = true;
        if (preg_match('#^([^/]+)/(index\.php|app/version\.php)$#', $name, $m)) {
            $prefix = $m[1] . '/';
            $hasIndex = true;
        }
        // anti zip-slip
        if (str_contains($name, '../') || str_starts_with($name, '/') || preg_match('/^[a-zA-Z]:/', $name)) {
            $zip->close();
            throw new RuntimeException('ZIP mengandung path berbahaya: ' . $name);
        }
    }
    if (!$hasIndex) {
        $zip->close();
        throw new RuntimeException('ZIP ini bukan paket FileKuy (index.php tidak ditemukan).');
    }

    // Versi di dalam paket (bila ada app/version.php)
    $newVersion = null;
    $versionCode = $zip->getFromName($prefix . 'app/version.php');
    if ($versionCode !== false && preg_match("/FILEKUY_VERSION\s*=\s*'([^']+)'/", $versionCode, $m)) {
        $newVersion = $m[1];
    }

    // Ekstrak ke staging
    $staging = updater_storage_dir() . DIRECTORY_SEPARATOR . 'staging-' . bin2hex(random_bytes(4));
    @mkdir($staging, 0775, true);
    if (!$zip->extractTo($staging)) {
        $zip->close();
        updater_delete_tree($staging);
        throw new RuntimeException('Gagal mengekstrak ZIP pembaruan.');
    }
    $zip->close();
    $sourceRoot = $prefix === '' ? $staging : $staging . DIRECTORY_SEPARATOR . rtrim($prefix, '/');

    // Backup dulu, baru timpa
    $backupPath = updater_backup();

    $copied = 0;
    $failed = [];
    $rootLen = strlen($sourceRoot) + 1;
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($sourceRoot, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::SELF_FIRST
    );
    foreach ($iterator as $item) {
        $rel = str_replace('\\', '/', substr($item->getPathname(), $rootLen));
        if (updater_is_preserved($rel)) continue;
        $dest = APP_ROOT . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        if ($item->isDir()) {
            if (!is_dir($dest)) @mkdir($dest, 0775, true);
        } elseif ($item->isFile()) {
            $destDir = dirname($dest);
            if (!is_dir($destDir)) @mkdir($destDir, 0775, true);
            if (@copy($item->getPathname(), $dest)) $copied++;
            else $failed[] = $rel;
        }
    }
    updater_delete_tree($staging);

    // Cache cek update dibuang supaya halaman menampilkan versi baru
    @unlink(updater_storage_dir() . DIRECTORY_SEPARATOR . 'check-cache.json');

    if ($failed) {
        throw new RuntimeException(
            'Sebagian file gagal ditimpa (' . count($failed) . '): ' . implode(', ', array_slice($failed, 0, 5))
            . '. Backup tersedia di storage/updates/backups/' . basename($backupPath)
        );
    }
    return [
        'source' => $sourceLabel,
        'from_version' => FILEKUY_VERSION,
        'to_version' => $newVersion,
        'files_copied' => $copied,
        'backup' => basename($backupPath),
    ];
}

/** Update dari GitHub: cek -> unduh -> verifikasi digest -> pasang. */
function updater_apply_github(): array
{
    $info = updater_check(true);
    if (empty($info['asset']['url'])) {
        throw new RuntimeException('Release terbaru tidak menyediakan file ZIP.');
    }
    $zipPath = updater_storage_dir() . DIRECTORY_SEPARATOR . 'download-' . $info['latest'] . '.zip';
    updater_download($info['asset']['url'], $zipPath);

    $digest = (string)($info['asset']['digest'] ?? '');
    if (str_starts_with($digest, 'sha256:')) {
        $actual = hash_file('sha256', $zipPath);
        if (!hash_equals(strtolower(substr($digest, 7)), strtolower((string)$actual))) {
            @unlink($zipPath);
            throw new RuntimeException('Checksum SHA-256 unduhan tidak cocok dengan GitHub — update dibatalkan.');
        }
    }
    try {
        $result = updater_apply_zip($zipPath, 'GitHub ' . $info['repo'] . ' v' . $info['latest']);
    } finally {
        @unlink($zipPath);
    }
    $result['to_version'] = $result['to_version'] ?? $info['latest'];
    return $result;
}

/** Kembalikan backup (tetap mempertahankan .env dan storage/ saat ini). */
function updater_restore_backup(string $name): array
{
    $name = basename($name);
    $path = updater_storage_dir() . DIRECTORY_SEPARATOR . 'backups' . DIRECTORY_SEPARATOR . $name;
    if (!is_file($path)) throw new RuntimeException('Backup tidak ditemukan: ' . $name);
    return updater_apply_zip($path, 'Backup ' . $name);
}
