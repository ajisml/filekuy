<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/view.php';
require __DIR__ . '/app/terminal.php';
require_login_page();
$cfg = app_config();
$user = (string)($_SESSION['filekuy_user'] ?? 'admin');
$drive = (string)($_GET['drive'] ?? '');
$path  = (string)($_GET['path'] ?? '');
page_head('Terminal', ['assets/css/terminal.css']);
?>
<body>
<div class="app">
  <header class="topbar">
    <a class="brand" href="index.php">
      <span class="brand-mark"><?= ui_icon('folder', 18) ?></span><?= e($cfg['app_name']) ?>
    </a>
    <span class="term-cwd-label" id="termCwdLabel" title=""></span>
    <div class="spacer"></div>
    <div class="user-chip">
      <span class="avatar"><?= e(mb_substr($user, 0, 1)) ?></span>
      <span class="user-name"><?= e($user) ?></span>
    </div>
    <a class="icon-btn" href="logout.php" title="Keluar" aria-label="Keluar"><?= ui_icon('logout', 19) ?></a>
  </header>

  <div class="shell">
    <aside class="sidebar">
      <nav>
        <p class="side-label">Menu</p>
        <a class="nav-item" href="index.php"><?= ui_icon('folder', 18) ?> File Manager</a>
        <a class="nav-item" href="editor.php"><?= ui_icon('code', 18) ?> Text Editor</a>
        <a class="nav-item active" href="terminal.php"><?= ui_icon('terminal', 18) ?> Terminal</a>
        <a class="nav-item" href="update.php"><?= ui_icon('refresh', 18) ?> Pembaruan</a>
      </nav>

      <div>
        <p class="side-label">Perintah cepat</p>
        <div class="quick-list" id="quickList">
          <button class="quick-item" data-cmd="php -v">php -v</button>
          <button class="quick-item" data-cmd="mysql --version">mysql --version</button>
          <button class="quick-item" data-cmd="mysql -u root">mysql -u root</button>
          <button class="quick-item" data-cmd="help">help</button>
        </div>
      </div>

      <div class="disk-box" id="termInfoBox">
        <div class="disk-title"><?= ui_icon('terminal', 17) ?><span>Lingkungan</span></div>
        <div class="disk-meta" id="termInfoMeta">Memuat…</div>
      </div>

      <div class="side-foot">
        <kbd>↑</kbd><kbd>↓</kbd> riwayat perintah<br>
        <kbd>Tab</kbd> lengkapi nama file<br>
        <kbd>Ctrl</kbd>+<kbd>C</kbd> hentikan perintah<br>
        <kbd>Ctrl</kbd>+<kbd>L</kbd> bersihkan layar
      </div>
    </aside>

    <main class="main term-main">
      <?php if (!terminal_enabled()): ?>
        <div class="empty">
          <h2>Terminal dimatikan</h2>
          <p>Fitur terminal sedang nonaktif. Aktifkan dengan
             <code>TERMINAL_ENABLED=true</code> di file <code>.env</code>, lalu muat ulang halaman ini.</p>
        </div>
      <?php else: ?>
      <div class="term-toolbar">
        <span class="term-title"><?= ui_icon('terminal', 17) ?> Command Line</span>
        <span class="term-mode-chip" id="termModeChip" hidden></span>
        <span class="spacer"></span>
        <label class="term-timeout">Batas
          <select id="termTimeout" class="input">
            <option value="30">30 dtk</option>
            <option value="60">1 mnt</option>
            <option value="120" selected>2 mnt</option>
            <option value="300">5 mnt</option>
            <option value="600">10 mnt</option>
          </select>
        </label>
        <button class="btn btn-sm" id="btnTermClear">Bersihkan</button>
        <button class="btn btn-sm" id="btnTermStop" disabled style="color:var(--danger)"><?= ui_icon('x', 14) ?>Stop</button>
      </div>

      <div class="term-screen" id="termScreen" aria-label="Terminal">
        <div class="term-output" id="termOutput"></div>
        <div class="term-input-line" id="termInputLine">
          <span class="term-prompt" id="termPrompt">&gt;</span>
          <input id="termInput" type="text" autocomplete="off" autocapitalize="off"
                 autocorrect="off" spellcheck="false" aria-label="Ketik perintah">
        </div>
      </div>
      <footer class="statusbar">
        <span id="termStatus">Siap.</span>
        <span id="termExit" class="num"></span>
      </footer>
      <?php endif; ?>
    </main>
  </div>
</div>

<script>
window.FK_TERMINAL = <?= json_encode(['drive' => $drive, 'path' => $path], JSON_UNESCAPED_SLASHES) ?>;
</script>
<script src="assets/js/icons.js"></script>
<script src="assets/js/common.js"></script>
<script src="assets/js/terminal.js"></script>
</body>
</html>
