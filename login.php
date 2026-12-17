<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/view.php';

if (is_logged_in()) { header('Location: index.php'); exit; }

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    start_session();
    $attempts = $_SESSION['filekuy_attempts'] ?? ['count' => 0, 'until' => 0];
    if ($attempts['until'] > time()) {
        $error = 'Terlalu banyak percobaan. Tunggu ' . ($attempts['until'] - time()) . ' detik.';
    } else {
        $cfg = app_config();
        $user = (string)($_POST['username'] ?? '');
        $pass = (string)($_POST['password'] ?? '');
        $passOk = !empty($cfg['password_hash'])
            ? password_verify($pass, (string)$cfg['password_hash'])
            : hash_equals((string)$cfg['password'], $pass);
        if (hash_equals((string)$cfg['username'], $user) && $passOk) {
            session_regenerate_id(true);
            $_SESSION['filekuy_user'] = $user;
            unset($_SESSION['filekuy_attempts']);
            header('Location: index.php');
            exit;
        }
        $attempts['count']++;
        if ($attempts['count'] >= 5) { $attempts['until'] = time() + 60; $attempts['count'] = 0; }
        $_SESSION['filekuy_attempts'] = $attempts;
        usleep(400000);
        $error = 'Username atau password salah.';
    }
}

$cfg = app_config();
page_head('Masuk');
?>
<body class="login-body">
<main class="login-card">
  <div class="login-logo"><?= ui_icon('folder', 26) ?></div>
  <h1><?= e($cfg['app_name']) ?></h1>
  <p class="login-sub">File manager &amp; text editor untuk server kamu.</p>
  <?php if ($error): ?><div class="alert-error" role="alert"><?= ui_icon('alert', 16) ?><span><?= e($error) ?></span></div><?php endif; ?>
  <form method="post" autocomplete="on">
    <label>Username
      <input type="text" name="username" required autofocus autocomplete="username" placeholder="admin">
    </label>
    <label>Password
      <input type="password" name="password" required autocomplete="current-password" placeholder="••••••••">
    </label>
    <button type="submit" class="btn btn-primary btn-block">Masuk</button>
  </form>
  <p class="login-hint">Bawaan <code>admin</code> / <code>admin123</code>, ganti di <code>.env</code></p>
</main>
</body>
</html>
