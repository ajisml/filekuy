<?php
/**
 * Router untuk PHP built-in server:
 *   php -S localhost:8080 router.php
 * Di Apache / DevStack file ini tidak dipakai.
 */
$path = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
if (preg_match('#^/(\.env|app/|config/)#', $path)) {
    http_response_code(403);
    echo '403 Forbidden';
    return true;
}
$file = __DIR__ . $path;
if ($path !== '/' && is_file($file)) return false; // file statis / .php langsung
require __DIR__ . '/index.php';
return true;
