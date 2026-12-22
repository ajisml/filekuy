<?php
declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__));

/** Baca .env sederhana: KEY=value per baris, # komentar. */
function load_env(string $file): array
{
    $env = [];
    if (!is_file($file)) return $env;
    foreach (file($file, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') continue;
        $pos = strpos($line, '=');
        if ($pos === false) continue;
        $key = trim(substr($line, 0, $pos));
        $val = trim(substr($line, $pos + 1));
        if (strlen($val) >= 2 && ($val[0] === '"' || $val[0] === "'") && $val[strlen($val) - 1] === $val[0]) {
            $val = substr($val, 1, -1);
        }
        $env[$key] = $val;
    }
    return $env;
}

function app_config(): array
{
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $cfg = require APP_ROOT . '/config/config.php';
    $env = load_env(APP_ROOT . '/.env');
    $bool = static fn($v, $d) => $v === null ? $d : in_array(strtolower((string)$v), ['1', 'true', 'yes', 'on'], true);

    if (!empty($env['APP_NAME']))        $cfg['app_name'] = $env['APP_NAME'];
    if (!empty($env['APP_USERNAME']))    $cfg['username'] = $env['APP_USERNAME'];
    if (isset($env['APP_PASSWORD']))     $cfg['password'] = $env['APP_PASSWORD'];
    if (!empty($env['APP_PASSWORD_HASH'])) $cfg['password_hash'] = $env['APP_PASSWORD_HASH'];
    if (!empty($env['MAX_UPLOAD_MB']))   $cfg['max_upload_mb'] = max(1, (int)$env['MAX_UPLOAD_MB']);
    if (!empty($env['EDITOR_MAX_KB']))   $cfg['editor_max_kb'] = max(16, (int)$env['EDITOR_MAX_KB']);
    $cfg['show_hidden']       = $bool($env['SHOW_HIDDEN'] ?? null, (bool)$cfg['show_hidden']);
    $cfg['allow_auto_drives'] = $bool($env['ALLOW_AUTO_DRIVES'] ?? null, (bool)$cfg['allow_auto_drives']);
    $cfg['terminal_enabled']  = $bool($env['TERMINAL_ENABLED'] ?? null, (bool)($cfg['terminal_enabled'] ?? true));
    if (!empty($env['TERMINAL_TIMEOUT'])) $cfg['terminal_timeout'] = max(5, min(3600, (int)$env['TERMINAL_TIMEOUT']));
    if (isset($env['TERMINAL_PATH_EXTRA'])) $cfg['terminal_path_extra'] = $env['TERMINAL_PATH_EXTRA'];
    if (!empty($env['UPDATE_REPO'])) $cfg['update_repo'] = $env['UPDATE_REPO'];
    if (!empty($env['UPDATE_API_BASE'])) $cfg['update_api_base'] = $env['UPDATE_API_BASE'];
    if (!empty($env['ROOTS'])) {
        $roots = [];
        foreach (explode(';', $env['ROOTS']) as $pair) {
            $pair = trim($pair);
            if ($pair === '') continue;
            $pos = strpos($pair, '=');
            if ($pos === false) { $roots[basename($pair)] = $pair; continue; }
            $roots[trim(substr($pair, 0, $pos))] = trim(substr($pair, $pos + 1));
        }
        if ($roots) $cfg['roots'] = $roots;
    }
    return $cfg;
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('filekuy_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    ]);
    session_start();
}

function is_logged_in(): bool
{
    start_session();
    return !empty($_SESSION['filekuy_user']);
}

function require_login_page(): void
{
    if (!is_logged_in()) {
        header('Location: login.php');
        exit;
    }
}

function csrf_token(): string
{
    start_session();
    if (empty($_SESSION['filekuy_csrf'])) {
        $_SESSION['filekuy_csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['filekuy_csrf'];
}

function check_csrf(): void
{
    start_session();
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
    if (!is_string($sent) || !hash_equals($_SESSION['filekuy_csrf'] ?? '', $sent)) {
        json_out(['ok' => false, 'error' => 'Sesi kedaluwarsa. Muat ulang halaman lalu coba lagi.'], 419);
    }
}

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function e(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function human_size(int|float $bytes): string
{
    if ($bytes < 1024) return $bytes . ' B';
    $units = ['KB', 'MB', 'GB', 'TB'];
    $v = $bytes / 1024;
    foreach ($units as $u) {
        if ($v < 1024) return rtrim(rtrim(number_format($v, $v >= 100 ? 0 : 1, ',', '.'), '0'), ',') . ' ' . $u;
        $v /= 1024;
    }
    return number_format($v, 1, ',', '.') . ' PB';
}
