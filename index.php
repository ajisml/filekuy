<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/view.php';
require_login_page();
$cfg = app_config();
$user = (string)($_SESSION['filekuy_user'] ?? 'admin');
page_head('File Manager');
?>
<body>
<div class="app">
  <header class="topbar">
    <a class="brand" href="index.php">
      <span class="brand-mark"><?= ui_icon('folder', 18) ?></span><?= e($cfg['app_name']) ?>
    </a>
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
        <a class="nav-item active" href="index.php"><?= ui_icon('folder', 18) ?> File Manager</a>
        <a class="nav-item" href="editor.php"><?= ui_icon('code', 18) ?> Text Editor</a>
        <a class="nav-item" href="terminal.php"><?= ui_icon('terminal', 18) ?> Terminal</a>
        <a class="nav-item" href="update.php"><?= ui_icon('refresh', 18) ?> Pembaruan</a>
      </nav>

      <div>
        <p class="side-label">Drive</p>
        <select id="driveSelect" class="input drive-select" aria-label="Pilih drive"></select>
      </div>

      <div class="disk-box" id="diskBox" hidden>
        <div class="disk-title"><?= ui_icon('harddrive', 17) ?><span id="diskLabel">Penyimpanan</span></div>
        <div class="disk-bar"><div class="disk-fill" id="diskFill"></div></div>
        <div class="disk-meta num" id="diskMeta"></div>
      </div>

      <div class="side-foot">
        <kbd>Ctrl</kbd>+<kbd>klik</kbd> pilih banyak<br>
        <kbd>Shift</kbd>+<kbd>klik</kbd> pilih rentang<br>
        <kbd>Del</kbd> hapus &nbsp; <kbd>F2</kbd> rename
      </div>
    </aside>

    <main class="main">
      <div class="toolbar">
        <button class="icon-btn" id="btnUp" title="Naik satu folder" aria-label="Naik satu folder"><?= ui_icon('back', 19) ?></button>
        <nav class="breadcrumb" id="breadcrumb" aria-label="Path saat ini"></nav>
        <select id="driveSelectMobile" class="input mobile-drive" aria-label="Pilih drive"></select>
        <div class="search-box">
          <?= ui_icon('search', 16) ?>
          <input id="searchInput" class="input" type="search" placeholder="Cari di folder ini…" aria-label="Cari file">
        </div>
        <button class="icon-btn" id="btnRefresh" title="Muat ulang" aria-label="Muat ulang"><?= ui_icon('refresh', 18) ?></button>
        <button class="icon-btn" id="btnView" title="Ganti tampilan daftar / grid" aria-label="Ganti tampilan"><?= ui_icon('grid', 18) ?></button>
      </div>

      <div class="actionbar">
        <button class="btn btn-primary" id="btnUpload"><?= ui_icon('upload', 16) ?><span class="btn-label">Unggah</span></button>
        <button class="btn" id="btnNewFolder"><?= ui_icon('folder', 16) ?><span class="btn-label">Folder baru</span></button>
        <button class="btn" id="btnNewFile"><?= ui_icon('file', 16) ?><span class="btn-label">File baru</span></button>
        <span class="sep"></span>
        <button class="btn" id="btnPaste" disabled><?= ui_icon('clipboard', 16) ?><span class="btn-label">Tempel</span></button>
        <button class="btn" id="btnMore"><?= ui_icon('dots', 16) ?><span class="btn-label">Lainnya</span></button>
        <span class="selection-info" id="selectionInfo"></span>
        <input type="file" id="fileInput" multiple hidden>
      </div>

      <div class="file-area" id="fileArea">
        <div id="fileList"><div class="loading"><div class="spinner"></div>Memuat…</div></div>
        <div class="drop-overlay" id="dropOverlay"><div><?= ui_icon('upload', 34) ?><br>Lepaskan untuk mengunggah ke folder ini</div></div>
      </div>

      <footer class="statusbar" id="statusbar"></footer>
    </main>
  </div>
</div>

<div class="ctx-menu" id="ctxMenu" role="menu"></div>
<div class="upload-progress" id="uploadProgress">
  <div class="up-title"><span>Mengunggah…</span><span class="num" id="upPercent">0%</span></div>
  <div class="up-bar"><div class="up-fill" id="upFill"></div></div>
  <div class="up-meta" id="upMeta"></div>
</div>

<script src="assets/js/icons.js"></script>
<script src="assets/js/common.js"></script>
<script src="assets/js/app.js"></script>
</body>
</html>
