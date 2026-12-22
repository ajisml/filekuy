<?php
declare(strict_types=1);

/**
 * Semua akses file lewat sini. Setiap path divalidasi supaya tetap
 * di dalam drive/root yang dipilih (anti path traversal & symlink keluar).
 */

const TEXT_EXTS = [
    'txt','md','markdown','php','phtml','html','htm','css','scss','sass','less',
    'js','mjs','cjs','ts','tsx','jsx','vue','json','xml','svg','yml','yaml','toml',
    'ini','conf','config','env','sql','py','rb','go','rs','java','c','h','cpp','hpp',
    'cs','sh','bash','zsh','bat','cmd','ps1','log','csv','tsv','gitignore','htaccess',
    'dockerignore','editorconfig','lock','gradle','properties','plist','diff','patch',
];
const IMAGE_EXTS = ['jpg','jpeg','png','gif','webp','bmp','ico','avif','svg'];
const VIDEO_EXTS = ['mp4','webm','mov','m4v'];
const AUDIO_EXTS = ['mp3','wav','ogg','m4a','flac'];

/** Daftar drive/root yang bisa dipilih. */
function list_roots(): array
{
    $cfg = app_config();
    $roots = [];
    $seen = [];

    foreach ((array)$cfg['roots'] as $label => $path) {
        $abs = $path;
        if (!preg_match('#^([a-zA-Z]:[\\\\/]|/)#', $path)) {
            $abs = APP_ROOT . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $path);
        }
        if (!is_dir($abs)) @mkdir($abs, 0775, true);
        if (!is_dir($abs)) continue;
        $real = realpath($abs) ?: $abs;
        $id = 'root-' . substr(sha1(strtolower($real)), 0, 10);
        if (isset($seen[$id])) continue;
        $seen[$id] = true;
        $roots[] = ['id' => $id, 'label' => (string)$label, 'path' => $real, 'kind' => 'folder'];
    }

    if (!empty($cfg['allow_auto_drives'])) {
        if (DIRECTORY_SEPARATOR === '\\') {
            foreach (range('A', 'Z') as $letter) {
                $drive = $letter . ':\\';
                if (!is_dir($drive)) continue;
                $id = 'drive-' . strtolower($letter);
                if (isset($seen[$id])) continue;
                $seen[$id] = true;
                $roots[] = ['id' => $id, 'label' => 'Drive ' . $letter . ':', 'path' => $drive, 'kind' => 'drive'];
            }
        } else {
            $home = getenv('HOME') ?: '';
            if ($home !== '' && is_dir($home)) {
                $id = 'root-' . substr(sha1(strtolower($home)), 0, 10);
                if (!isset($seen[$id])) {
                    $roots[] = ['id' => $id, 'label' => 'Home', 'path' => $home, 'kind' => 'folder'];
                }
            }
            $roots[] = ['id' => 'drive-root', 'label' => 'Root (/)', 'path' => '/', 'kind' => 'drive'];
        }
    }
    return $roots;
}

function find_root(string $id): array
{
    foreach (list_roots() as $r) {
        if ($r['id'] === $id) return $r;
    }
    throw new RuntimeException('Drive tidak ditemukan. Muat ulang halaman.');
}

/** Normalisasi path relatif: buang ./ dan selesaikan ../ secara leksikal. */
function normalize_rel(string $rel): string
{
    $rel = str_replace('\\', '/', $rel);
    $parts = [];
    foreach (explode('/', $rel) as $p) {
        if ($p === '' || $p === '.') continue;
        if ($p === '..') { array_pop($parts); continue; }
        $parts[] = $p;
    }
    return implode('/', $parts);
}

/**
 * Ubah (rootId, pathRelatif) menjadi path absolut yang aman.
 * $mustExist=false untuk target buat-baru (induknya tetap divalidasi).
 */
function resolve_path(string $rootId, string $rel, bool $mustExist = true): array
{
    $root = find_root($rootId);
    $rel = normalize_rel($rel);
    $rootPath = rtrim($root['path'], DIRECTORY_SEPARATOR);
    if ($rootPath === '') $rootPath = DIRECTORY_SEPARATOR;
    $abs = $rel === '' ? $rootPath : $rootPath . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);

    $check = $mustExist ? $abs : dirname($abs);
    $realCheck = realpath($check);
    $realRoot = realpath($rootPath) ?: $rootPath;
    if ($realCheck === false) {
        throw new RuntimeException($mustExist ? 'File atau folder tidak ditemukan.' : 'Folder tujuan tidak ditemukan.');
    }
    $prefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
    if ($realCheck !== $realRoot && !str_starts_with($realCheck . DIRECTORY_SEPARATOR, $prefix)) {
        throw new RuntimeException('Path berada di luar drive yang dipilih.');
    }
    if ($mustExist) $abs = $realCheck;
    return ['root' => $root, 'rel' => $rel, 'abs' => $abs];
}

/** File inti aplikasi: boleh diedit, tapi tidak boleh dihapus/dipindah/di-rename. */
function is_protected(string $abs): bool
{
    $real = realpath($abs);
    if ($real === false) return false;
    $app = realpath(APP_ROOT) ?: APP_ROOT;
    if ($real === $app) return true;
    if (!str_starts_with($real, rtrim($app, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR)) return false;
    $rel = str_replace('\\', '/', substr($real, strlen(rtrim($app, DIRECTORY_SEPARATOR)) + 1));
    foreach (['.env', 'index.php', 'login.php', 'logout.php', 'editor.php', 'terminal.php', 'update.php', 'api.php', 'config/', 'app/', 'assets/'] as $p) {
        if ($rel === rtrim($p, '/') || str_starts_with($rel, $p)) return true;
    }
    return false;
}

function ext_of(string $name): string
{
    if (str_starts_with($name, '.') && substr_count($name, '.') === 1) {
        return strtolower(substr($name, 1)); // .env, .gitignore
    }
    $pos = strrpos($name, '.');
    return $pos === false ? '' : strtolower(substr($name, $pos + 1));
}

function entry_info(string $abs, string $rel): array
{
    $name = basename($abs);
    $isDir = is_dir($abs);
    $ext = $isDir ? '' : ext_of($name);
    return [
        'name'     => $name,
        'path'     => $rel,
        'type'     => $isDir ? 'dir' : 'file',
        'ext'      => $ext,
        'size'     => $isDir ? null : (int)@filesize($abs),
        'mtime'    => (int)@filemtime($abs),
        'perm'     => substr(sprintf('%o', (int)@fileperms($abs)), -4),
        'readable' => is_readable($abs),
        'writable' => is_writable($abs),
        'hidden'   => str_starts_with($name, '.'),
        'is_text'  => !$isDir && in_array($ext, TEXT_EXTS, true),
        'is_image' => !$isDir && in_array($ext, IMAGE_EXTS, true),
        'is_video' => !$isDir && in_array($ext, VIDEO_EXTS, true),
        'is_audio' => !$isDir && in_array($ext, AUDIO_EXTS, true),
        'protected'=> is_protected($abs),
    ];
}

function list_dir(string $rootId, string $rel, bool $showHidden): array
{
    $r = resolve_path($rootId, $rel);
    if (!is_dir($r['abs'])) throw new RuntimeException('Bukan folder.');
    $names = scandir($r['abs']);
    if ($names === false) throw new RuntimeException('Folder tidak bisa dibaca (izin akses).');
    $entries = [];
    foreach ($names as $name) {
        if ($name === '.' || $name === '..') continue;
        if (!$showHidden && str_starts_with($name, '.')) continue;
        $childRel = $r['rel'] === '' ? $name : $r['rel'] . '/' . $name;
        $entries[] = entry_info($r['abs'] . DIRECTORY_SEPARATOR . $name, $childRel);
    }
    usort($entries, static function ($a, $b) {
        if ($a['type'] !== $b['type']) return $a['type'] === 'dir' ? -1 : 1;
        return strnatcasecmp($a['name'], $b['name']);
    });
    $free = @disk_free_space($r['abs']);
    $total = @disk_total_space($r['abs']);
    return [
        'root' => ['id' => $r['root']['id'], 'label' => $r['root']['label']],
        'path' => $r['rel'],
        'entries' => $entries,
        'disk' => ($free === false || $total === false) ? null : ['free' => (int)$free, 'total' => (int)$total],
    ];
}

/** Cari rekursif dari folder saat ini, dibatasi supaya tidak menggantung. */
function search_files(string $rootId, string $rel, string $query, bool $showHidden, int $limit = 400): array
{
    $r = resolve_path($rootId, $rel);
    if (!is_dir($r['abs'])) throw new RuntimeException('Bukan folder.');
    $query = mb_strtolower(trim($query));
    $results = [];
    $stack = [[$r['abs'], $r['rel']]];
    $visited = 0;
    while ($stack && count($results) < $limit && $visited < 20000) {
        [$dir, $dirRel] = array_pop($stack);
        $names = @scandir($dir);
        if ($names === false) continue;
        foreach ($names as $name) {
            if ($name === '.' || $name === '..') continue;
            if (!$showHidden && str_starts_with($name, '.')) continue;
            $visited++;
            $abs = $dir . DIRECTORY_SEPARATOR . $name;
            $childRel = $dirRel === '' ? $name : $dirRel . '/' . $name;
            if (str_contains(mb_strtolower($name), $query)) {
                $results[] = entry_info($abs, $childRel);
                if (count($results) >= $limit) break;
            }
            if (is_dir($abs) && !is_link($abs)) $stack[] = [$abs, $childRel];
        }
    }
    usort($results, static fn($a, $b) => strnatcasecmp($a['path'], $b['path']));
    return ['path' => $r['rel'], 'entries' => $results, 'truncated' => count($results) >= $limit];
}

function validate_name(string $name): string
{
    $name = trim($name);
    if ($name === '' || $name === '.' || $name === '..') throw new RuntimeException('Nama tidak boleh kosong.');
    if (preg_match('#[\\\\/:*?"<>|]#', $name)) throw new RuntimeException('Nama mengandung karakter terlarang: \\ / : * ? " < > |');
    if (mb_strlen($name) > 200) throw new RuntimeException('Nama terlalu panjang.');
    return $name;
}

/** Nama bebas tabrakan: "file.txt" -> "file (1).txt" */
function unique_path(string $abs): string
{
    if (!file_exists($abs)) return $abs;
    $dir = dirname($abs);
    $name = basename($abs);
    $ext = '';
    $stem = $name;
    if (!is_dir($abs)) {
        $pos = strrpos($name, '.');
        if ($pos > 0) { $stem = substr($name, 0, $pos); $ext = substr($name, $pos); }
    }
    for ($i = 1; $i < 1000; $i++) {
        $candidate = $dir . DIRECTORY_SEPARATOR . $stem . ' (' . $i . ')' . $ext;
        if (!file_exists($candidate)) return $candidate;
    }
    throw new RuntimeException('Terlalu banyak file bernama sama.');
}

function delete_recursive(string $abs): void
{
    if (is_link($abs) || is_file($abs)) {
        if (!@unlink($abs)) throw new RuntimeException('Gagal menghapus ' . basename($abs) . ' (izin akses?).');
        return;
    }
    if (is_dir($abs)) {
        foreach (scandir($abs) ?: [] as $name) {
            if ($name === '.' || $name === '..') continue;
            delete_recursive($abs . DIRECTORY_SEPARATOR . $name);
        }
        if (!@rmdir($abs)) throw new RuntimeException('Gagal menghapus folder ' . basename($abs) . '.');
    }
}

function copy_recursive(string $src, string $dst): void
{
    if (is_dir($src) && !is_link($src)) {
        if (!is_dir($dst) && !@mkdir($dst, 0775, true)) throw new RuntimeException('Gagal membuat folder ' . basename($dst) . '.');
        foreach (scandir($src) ?: [] as $name) {
            if ($name === '.' || $name === '..') continue;
            copy_recursive($src . DIRECTORY_SEPARATOR . $name, $dst . DIRECTORY_SEPARATOR . $name);
        }
        return;
    }
    if (!@copy($src, $dst)) throw new RuntimeException('Gagal menyalin ' . basename($src) . '.');
}

function dir_stats(string $abs, int $cap = 50000): array
{
    $size = 0; $files = 0; $dirs = 0; $count = 0;
    $stack = [$abs];
    while ($stack && $count < $cap) {
        $dir = array_pop($stack);
        foreach (@scandir($dir) ?: [] as $name) {
            if ($name === '.' || $name === '..') continue;
            $count++;
            $p = $dir . DIRECTORY_SEPARATOR . $name;
            if (is_dir($p) && !is_link($p)) { $dirs++; $stack[] = $p; }
            else { $files++; $size += (int)@filesize($p); }
        }
    }
    return ['size' => $size, 'files' => $files, 'dirs' => $dirs, 'capped' => $count >= $cap];
}

function add_to_zip(ZipArchive $zip, string $abs, string $arcName): void
{
    if (is_dir($abs) && !is_link($abs)) {
        $zip->addEmptyDir($arcName);
        foreach (scandir($abs) ?: [] as $name) {
            if ($name === '.' || $name === '..') continue;
            add_to_zip($zip, $abs . DIRECTORY_SEPARATOR . $name, $arcName . '/' . $name);
        }
        return;
    }
    $zip->addFile($abs, $arcName);
}

function require_zip(): void
{
    if (!class_exists('ZipArchive')) {
        throw new RuntimeException('Ekstensi PHP zip belum aktif. Aktifkan extension=zip di php.ini.');
    }
}
