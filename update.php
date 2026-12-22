<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/view.php';
require __DIR__ . '/app/version.php';
require_login_page();
$cfg = app_config();
$user = (string)($_SESSION['filekuy_user'] ?? 'admin');
page_head('Pembaruan', ['assets/css/update.css']);
?>
<body>
<div class="app">
  <header class="topbar">
    <a class="brand" href="index.php">
      <span class="brand-mark"><?= ui_icon('folder', 18) ?></span><?= e($cfg['app_name']) ?>
    </a>
    <span class="version-chip">v<?= e(FILEKUY_VERSION) ?></span>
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
        <a class="nav-item" href="terminal.php"><?= ui_icon('terminal', 18) ?> Terminal</a>
        <a class="nav-item active" href="update.php"><?= ui_icon('refresh', 18) ?> Pembaruan</a>
      </nav>
      <div class="disk-box">
        <div class="disk-title"><?= ui_icon('info', 17) ?><span>Cara kerja</span></div>
        <div class="disk-meta">
          Update diambil dari release GitHub <strong>ajisml/filekuy</strong>,
          checksum SHA-256 diverifikasi, versi sekarang di-backup dulu.
          File <code>.env</code> dan folder <code>storage/</code> tidak ditimpa.
        </div>
      </div>
    </aside>

    <main class="main update-main">
      <div class="update-wrap">
        <h1>Pembaruan FileKuy</h1>

        <section class="card" id="checkCard">
          <div class="version-row">
            <div>
              <p class="version-label">Versi terpasang</p>
              <p class="version-num">v<?= e(FILEKUY_VERSION) ?></p>
            </div>
            <div class="version-arrow"><?= ui_icon('chevron', 22) ?></div>
            <div>
              <p class="version-label">Versi terbaru di GitHub</p>
              <p class="version-num" id="latestVersion">…</p>
            </div>
            <span class="spacer"></span>
            <button class="btn" id="btnCheck"><?= ui_icon('refresh', 16) ?>Cek lagi</button>
          </div>
          <p class="update-status" id="updateStatus">Memeriksa GitHub…</p>
          <div id="releaseBox" hidden>
            <p class="release-meta" id="releaseMeta"></p>
            <pre class="release-notes" id="releaseNotes"></pre>
          </div>
          <div class="update-actions">
            <button class="btn btn-primary" id="btnUpdate" disabled>
              <?= ui_icon('download', 16) ?>Update Sekarang
            </button>
            <span class="update-hint">Backup otomatis dibuat sebelum update dipasang.</span>
          </div>
        </section>

        <section class="card">
          <h2>Update manual (upload ZIP)</h2>
          <p class="card-text">
            Punya file <code>filekuy.zip</code> dari release GitHub? Upload di sini,
            isinya dipasang dengan cara yang sama (backup dulu, <code>.env</code> aman).
          </p>
          <div class="update-actions">
            <input type="file" id="zipInput" accept=".zip,application/zip" hidden>
            <button class="btn" id="btnPickZip"><?= ui_icon('upload', 16) ?>Pilih file ZIP…</button>
            <span class="update-hint" id="zipName">Belum ada file dipilih.</span>
            <button class="btn btn-primary" id="btnUploadZip" disabled>Pasang ZIP ini</button>
          </div>
        </section>

        <section class="card">
          <h2>Backup &amp; kembalikan versi</h2>
          <p class="card-text">
            Setiap update menyimpan backup versi sebelumnya di
            <code>storage/updates/backups/</code>. Kalau update bermasalah,
            kembalikan dari sini.
          </p>
          <div id="backupList"><p class="card-text">Memuat daftar backup…</p></div>
        </section>
      </div>
    </main>
  </div>
</div>

<script src="assets/js/icons.js"></script>
<script src="assets/js/common.js"></script>
<script src="assets/js/update.js"></script>
</body>
</html>
