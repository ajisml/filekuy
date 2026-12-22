<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/view.php';
require_login_page();
$cfg = app_config();
$user = (string)($_SESSION['filekuy_user'] ?? 'admin');

$drive  = (string)($_GET['drive'] ?? '');
$folder = (string)($_GET['folder'] ?? '');
$file   = (string)($_GET['file'] ?? '');
$mode = 'picker';
if ($drive !== '' && $file !== '') $mode = 'single';
elseif ($drive !== '' && isset($_GET['folder'])) $mode = 'workspace';

$cmCss = [
    'assets/vendor/codemirror/codemirror.min.css',
    'assets/vendor/codemirror/addon/hint/show-hint.min.css',
    'assets/vendor/codemirror/addon/dialog/dialog.min.css',
    'assets/vendor/codemirror/addon/fold/foldgutter.min.css',
    'assets/css/editor.css',
];
page_head('Text Editor', $mode === 'picker' ? ['assets/css/editor.css'] : $cmCss);
?>
<body>
<div class="app">
  <header class="topbar">
    <a class="brand" href="index.php">
      <span class="brand-mark"><?= ui_icon('folder', 18) ?></span><?= e($cfg['app_name']) ?>
    </a>
    <?php if ($mode !== 'picker'): ?>
      <span class="editor-path" id="editorPath" title=""></span>
    <?php endif; ?>
    <div class="spacer"></div>
    <?php if ($mode !== 'picker'): ?>
      <div class="editor-tools">
        <?php if ($mode === 'workspace'): ?>
          <button class="icon-btn" id="btnToggleTree" title="Tampilkan / sembunyikan pohon file" aria-label="Pohon file"><?= ui_icon('sidebar', 18) ?></button>
          <button class="icon-btn" id="btnNewFileEd" title="File baru di folder ini" aria-label="File baru"><?= ui_icon('file', 18) ?></button>
        <?php endif; ?>
        <button class="btn btn-sm" id="btnSave"><?= ui_icon('save', 15) ?>Simpan</button>
        <?php if ($mode === 'workspace'): ?>
          <button class="btn btn-sm" id="btnSaveAll">Simpan semua</button>
        <?php endif; ?>
        <button class="icon-btn" id="btnWrap" title="Bungkus baris panjang (word wrap)" aria-label="Word wrap"><?= ui_icon('wrap', 18) ?></button>
        <button class="icon-btn" id="btnTheme" title="Tema gelap / terang editor" aria-label="Tema editor"><?= ui_icon('sun', 18) ?></button>
        <button class="icon-btn font-btn" id="btnFontDown" title="Perkecil huruf" aria-label="Perkecil huruf">A−</button>
        <button class="icon-btn font-btn" id="btnFontUp" title="Perbesar huruf" aria-label="Perbesar huruf">A+</button>
      </div>
    <?php endif; ?>
    <div class="user-chip">
      <span class="avatar"><?= e(mb_substr($user, 0, 1)) ?></span>
      <span class="user-name"><?= e($user) ?></span>
    </div>
    <a class="icon-btn" href="logout.php" title="Keluar" aria-label="Keluar"><?= ui_icon('logout', 19) ?></a>
  </header>

  <?php if ($mode === 'picker'): ?>
  <div class="shell">
    <aside class="sidebar">
      <nav>
        <p class="side-label">Menu</p>
        <a class="nav-item" href="index.php"><?= ui_icon('folder', 18) ?> File Manager</a>
        <a class="nav-item active" href="editor.php"><?= ui_icon('code', 18) ?> Text Editor</a>
        <a class="nav-item" href="terminal.php"><?= ui_icon('terminal', 18) ?> Terminal</a>
        <a class="nav-item" href="update.php"><?= ui_icon('refresh', 18) ?> Pembaruan</a>
      </nav>
      <div class="side-foot">
        Editor mendukung syntax highlight, autocomplete (<kbd>Ctrl</kbd>+<kbd>Space</kbd>),
        tab banyak file, cari/ganti (<kbd>Ctrl</kbd>+<kbd>F</kbd> / <kbd>Ctrl</kbd>+<kbd>H</kbd>),
        dan keymap Sublime.
      </div>
    </aside>

    <main class="main picker-main">
      <div class="picker-card">
        <div class="picker-head">
          <span class="picker-icon"><?= ui_icon('code', 22) ?></span>
          <div>
            <h1>Buka folder di text editor</h1>
            <p>Pilih drive, masuk ke folder proyekmu, lalu buka. Pohon file muncul di kiri editor seperti Sublime Text.</p>
          </div>
        </div>

        <label class="field">Drive
          <select id="pickerDrive" class="input drive-select"></select>
        </label>

        <div class="folder-picker">
          <div class="fp-head" id="pickerHead"></div>
          <div class="fp-list picker-list" id="pickerList">
            <div class="loading"><div class="spinner"></div>Memuat folder…</div>
          </div>
        </div>

        <div id="recentWrap" hidden>
          <p class="side-label" style="margin:18px 0 7px">Terakhir dibuka</p>
          <div id="recentList"></div>
        </div>

        <div class="picker-foot">
          <span class="hint" id="pickerTarget"></span>
          <button class="btn btn-primary" id="btnOpenWorkspace"><?= ui_icon('code', 16) ?>Buka folder ini di editor</button>
        </div>
      </div>
    </main>
  </div>
  <?php else: ?>
  <div class="editor-shell" id="editorShell">
    <?php if ($mode === 'workspace'): ?>
    <aside class="tree-pane" id="treePane">
      <div class="tree-head">
        <span id="treeTitle">Folder</span>
        <span class="tree-actions">
          <button class="icon-btn" id="btnTreeNewFile" title="File baru" aria-label="File baru"><?= ui_icon('file', 15) ?></button>
          <button class="icon-btn" id="btnTreeNewFolder" title="Folder baru" aria-label="Folder baru"><?= ui_icon('folder', 15) ?></button>
          <button class="icon-btn" id="btnTreeRefresh" title="Muat ulang pohon file" aria-label="Muat ulang"><?= ui_icon('refresh', 15) ?></button>
        </span>
      </div>
      <div class="tree-body" id="treeBody"><div class="loading"><div class="spinner"></div>Memuat…</div></div>
    </aside>
    <?php endif; ?>

    <section class="editor-pane">
      <div class="tabs" id="tabs" role="tablist"></div>
      <div class="editor-host" id="editorHost">
        <div class="editor-empty" id="editorEmpty">
          <span class="file-icon lg"><?= ui_icon('code', 40) ?></span>
          <h2><?= $mode === 'single' ? 'Memuat file…' : 'Belum ada file terbuka' ?></h2>
          <p><?= $mode === 'single' ? '' : 'Klik file di pohon sebelah kiri untuk mulai mengedit. Ctrl+Space untuk autocomplete, Ctrl+S untuk menyimpan.' ?></p>
        </div>
      </div>
      <footer class="editor-status" id="editorStatus">
        <span id="statusFile">—</span>
        <span class="spacer"></span>
        <span id="statusPos" class="num">Ln 1, Col 1</span>
        <span id="statusLang">Teks</span>
        <span id="statusSize" class="num"></span>
        <span>UTF-8</span>
      </footer>
    </section>
  </div>
  <?php endif; ?>
</div>

<div class="ctx-menu" id="ctxMenu" role="menu"></div>
<script>
window.FK_EDITOR = <?= json_encode(['mode' => $mode, 'drive' => $drive, 'folder' => $folder, 'file' => $file], JSON_UNESCAPED_SLASHES) ?>;
</script>
<script src="assets/js/icons.js"></script>
<script src="assets/js/common.js"></script>
<?php if ($mode !== 'picker'): ?>
<script src="assets/vendor/codemirror/codemirror.min.js"></script>
<script src="assets/vendor/codemirror/mode/xml/xml.min.js"></script>
<script src="assets/vendor/codemirror/mode/javascript/javascript.min.js"></script>
<script src="assets/vendor/codemirror/mode/css/css.min.js"></script>
<script src="assets/vendor/codemirror/mode/htmlmixed/htmlmixed.min.js"></script>
<script src="assets/vendor/codemirror/mode/clike/clike.min.js"></script>
<script src="assets/vendor/codemirror/mode/php/php.min.js"></script>
<script src="assets/vendor/codemirror/mode/sql/sql.min.js"></script>
<script src="assets/vendor/codemirror/mode/python/python.min.js"></script>
<script src="assets/vendor/codemirror/mode/markdown/markdown.min.js"></script>
<script src="assets/vendor/codemirror/mode/yaml/yaml.min.js"></script>
<script src="assets/vendor/codemirror/mode/shell/shell.min.js"></script>
<script src="assets/vendor/codemirror/mode/go/go.min.js"></script>
<script src="assets/vendor/codemirror/mode/sass/sass.min.js"></script>
<script src="assets/vendor/codemirror/mode/vue/vue.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/show-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/anyword-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/css-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/xml-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/html-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/javascript-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/hint/sql-hint.min.js"></script>
<script src="assets/vendor/codemirror/addon/edit/matchbrackets.min.js"></script>
<script src="assets/vendor/codemirror/addon/edit/closebrackets.min.js"></script>
<script src="assets/vendor/codemirror/addon/edit/closetag.min.js"></script>
<script src="assets/vendor/codemirror/addon/comment/comment.min.js"></script>
<script src="assets/vendor/codemirror/addon/dialog/dialog.min.js"></script>
<script src="assets/vendor/codemirror/addon/search/searchcursor.min.js"></script>
<script src="assets/vendor/codemirror/addon/search/search.min.js"></script>
<script src="assets/vendor/codemirror/addon/search/jump-to-line.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/foldcode.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/foldgutter.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/brace-fold.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/xml-fold.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/indent-fold.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/markdown-fold.min.js"></script>
<script src="assets/vendor/codemirror/addon/fold/comment-fold.min.js"></script>
<script src="assets/vendor/codemirror/addon/selection/active-line.min.js"></script>
<script src="assets/vendor/codemirror/keymap/sublime.min.js"></script>
<?php endif; ?>
<script src="assets/js/editor.js"></script>
</body>
</html>
