/* FileKuy — text editor (CodeMirror 5, keymap Sublime). */
(function () {
  'use strict';
  var FK = window.FK;
  var CFG = window.FK_EDITOR || { mode: 'picker' };
  var $ = function (s) { return document.querySelector(s); };

  function parentPath(p) { var i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); }
  function baseName(p) { var i = p.lastIndexOf('/'); return i < 0 ? p : p.slice(i + 1); }
  function extOf(name) {
    if (name.charAt(0) === '.' && name.indexOf('.', 1) < 0) return name.slice(1).toLowerCase();
    var i = name.lastIndexOf('.');
    return i < 0 ? '' : name.slice(i + 1).toLowerCase();
  }

  /* ================= pemilih folder ================= */
  if (CFG.mode === 'picker') {
    var cur = { drive: '', path: '' };
    var drives = [];
    function driveLabel(id) {
      var d = drives.find(function (x) { return x.id === id; });
      return d ? d.label : '';
    }
    function renderPicker() {
      $('#pickerHead').innerHTML =
        (cur.path ? '<button class="icon-btn" id="pickerUp" style="width:28px;height:28px" aria-label="Naik">' + FK.uiIcon('back', 15) + '</button>' : '') +
        FK.uiIcon('harddrive', 16) + '<span>' + FK.esc(driveLabel(cur.drive)) + (cur.path ? ' / ' + FK.esc(cur.path) : '') + '</span>';
      var up = $('#pickerUp');
      if (up) up.addEventListener('click', function () { cur.path = parentPath(cur.path); renderPicker(); });
      $('#pickerTarget').textContent = driveLabel(cur.drive) + (cur.path ? '/' + cur.path : '/');
      $('#pickerList').innerHTML = '<div class="loading"><div class="spinner"></div>Memuat folder…</div>';
      FK.api('list', { drive: cur.drive, path: cur.path, hidden: 0 }).then(function (data) {
        var dirs = data.entries.filter(function (en) { return en.type === 'dir'; });
        var files = data.entries.filter(function (en) { return en.type === 'file'; }).length;
        $('#pickerList').innerHTML =
          (dirs.length ? dirs.map(function (en) {
            return '<button type="button" class="fp-item" data-path="' + FK.esc(en.path) + '">' +
              FK.fileIcon(en) + '<span>' + FK.esc(en.name) + '</span>' +
              '<span class="go">' + FK.uiIcon('chevron', 15) + '</span></button>';
          }).join('') : '<div class="fp-empty">Tidak ada subfolder di sini' + (files ? ' (' + files + ' file)' : '') + '. Folder ini tetap bisa dibuka.</div>');
        document.querySelectorAll('#pickerList .fp-item').forEach(function (btn) {
          btn.addEventListener('click', function () { cur.path = btn.dataset.path; renderPicker(); });
        });
      }).catch(function (err) {
        $('#pickerList').innerHTML = '<div class="fp-empty">' + FK.esc(err.message) + '</div>';
      });
    }
    function renderRecent() {
      var recent = [];
      try { recent = JSON.parse(localStorage.getItem('fk_recent') || '[]'); } catch (e) { recent = []; }
      if (!recent.length) return;
      $('#recentWrap').hidden = false;
      $('#recentList').innerHTML = recent.slice(0, 5).map(function (r, i) {
        return '<button type="button" class="recent-item" data-i="' + i + '">' + FK.uiIcon('folder', 17) +
          '<span><b>' + FK.esc(baseName(r.folder) || r.label) + '</b><br><span class="r-path">' +
          FK.esc(r.label + (r.folder ? '/' + r.folder : '')) + '</span></span></button>';
      }).join('');
      document.querySelectorAll('.recent-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var r = recent[Number(btn.dataset.i)];
          location.href = 'editor.php?drive=' + encodeURIComponent(r.drive) + '&folder=' + encodeURIComponent(r.folder);
        });
      });
    }
    FK.api('drives').then(function (data) {
      drives = data.drives;
      var sel = $('#pickerDrive');
      sel.innerHTML = drives.map(function (d) {
        return '<option value="' + FK.esc(d.id) + '">' + FK.esc(d.label) + '</option>';
      }).join('');
      var last = localStorage.getItem('fk_drive');
      cur.drive = drives.some(function (d) { return d.id === last; }) ? last : (drives[0] || {}).id || '';
      sel.value = cur.drive;
      sel.addEventListener('change', function () { cur.drive = sel.value; cur.path = ''; renderPicker(); });
      renderPicker();
      renderRecent();
    }).catch(function (err) { FK.toast(err.message, true); });

    $('#btnOpenWorkspace').addEventListener('click', function () {
      location.href = 'editor.php?drive=' + encodeURIComponent(cur.drive) + '&folder=' + encodeURIComponent(cur.path);
    });
    return;
  }

  /* ================= editor ================= */
  var LANG = {
    php: ['PHP', 'application/x-httpd-php'], phtml: ['PHP', 'application/x-httpd-php'],
    html: ['HTML', 'htmlmixed'], htm: ['HTML', 'htmlmixed'], vue: ['Vue', 'vue'],
    css: ['CSS', 'css'], scss: ['SCSS', 'text/x-scss'], sass: ['Sass', 'sass'], less: ['Less', 'text/x-less'],
    js: ['JavaScript', 'javascript'], mjs: ['JavaScript', 'javascript'], cjs: ['JavaScript', 'javascript'],
    jsx: ['JavaScript JSX', 'text/jsx'], ts: ['TypeScript', 'text/typescript'], tsx: ['TypeScript JSX', 'text/typescript-jsx'],
    json: ['JSON', 'application/json'], xml: ['XML', 'xml'], svg: ['XML', 'xml'],
    sql: ['SQL', 'sql'], py: ['Python', 'python'], go: ['Go', 'go'],
    md: ['Markdown', 'markdown'], markdown: ['Markdown', 'markdown'],
    yml: ['YAML', 'yaml'], yaml: ['YAML', 'yaml'], sh: ['Shell', 'shell'], bash: ['Shell', 'shell'],
    zsh: ['Shell', 'shell'], bat: ['Batch', 'shell'], cmd: ['Batch', 'shell'],
    java: ['Java', 'text/x-java'], c: ['C', 'text/x-csrc'], h: ['C', 'text/x-csrc'],
    cpp: ['C++', 'text/x-c++src'], hpp: ['C++', 'text/x-c++src'], cs: ['C#', 'text/x-csharp'],
    env: ['Environment', 'shell'], ini: ['INI', 'shell'], conf: ['Config', 'shell'],
    htaccess: ['Apache Config', 'shell'], gitignore: ['Git Ignore', 'shell'],
    txt: ['Teks', 'null'], log: ['Log', 'null'], csv: ['CSV', 'null']
  };
  function langOf(name) { return LANG[extOf(name)] || ['Teks', 'null']; }

  var PHP_WORDS = ('echo print function return if elseif else endif foreach endforeach while endwhile for endfor switch case break continue ' +
    'class interface trait extends implements public private protected static final abstract const var new clone instanceof namespace use as ' +
    'try catch finally throw global isset empty unset array list true false null this self parent void int string float bool iterable callable ' +
    'fn match enum readonly require require_once include include_once die exit declare strict_types ' +
    'strlen substr strpos str_replace str_contains str_starts_with str_ends_with strtolower strtoupper ucfirst trim ltrim rtrim ' +
    'explode implode sprintf printf number_format htmlspecialchars htmlentities strip_tags nl2br json_encode json_decode ' +
    'count in_array array_map array_filter array_merge array_keys array_values array_push array_pop sort rsort usort ksort asort ' +
    'is_array is_string is_int is_numeric is_null is_bool is_dir is_file file_exists file_get_contents file_put_contents readfile unlink mkdir rmdir rename copy ' +
    'date time strtotime mktime header session_start password_hash password_verify hash_equals filter_var preg_match preg_replace ' +
    'PDO mysqli_connect mysqli_query fetch_assoc fetchAll prepare execute bindParam lastInsertId').split(' ');
  var JS_WORDS = ('const let var function return if else for while do switch case break continue new delete typeof instanceof in of ' +
    'class extends constructor super this import export from default async await try catch finally throw yield static get set ' +
    'console log error warn document querySelector querySelectorAll getElementById createElement addEventListener removeEventListener ' +
    'fetch then catch Promise resolve reject JSON parse stringify Math floor ceil round random max min Array Object String Number Boolean ' +
    'parseInt parseFloat isNaN setTimeout setInterval clearTimeout localStorage sessionStorage location history event preventDefault ' +
    'map filter reduce forEach find findIndex includes indexOf slice splice push pop shift unshift join split replace trim toLowerCase toUpperCase').split(' ');

  var settings = {
    theme: localStorage.getItem('fk_ed_theme') || 'dark',
    font: Number(localStorage.getItem('fk_ed_font') || 14),
    wrap: localStorage.getItem('fk_ed_wrap') === '1',
    tree: localStorage.getItem('fk_ed_tree') !== '0'
  };

  var tabs = [];       // {path,name,doc,mtime,savedGen,lang}
  var active = null;
  var expanded = new Set();
  var driveLabelText = '';

  var host = $('#editorHost');
  var cm = CodeMirror(host, {
    value: '', mode: 'null', theme: 'filekuy-' + settings.theme,
    lineNumbers: true, styleActiveLine: true, matchBrackets: true,
    autoCloseBrackets: true, autoCloseTags: true,
    indentUnit: 4, tabSize: 4, indentWithTabs: false, smartIndent: true,
    lineWrapping: settings.wrap, foldGutter: true,
    gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
    keyMap: 'sublime',
    extraKeys: {
      'Ctrl-Space': function (editor) { showAutocomplete(editor); },
      'Cmd-Space': function (editor) { showAutocomplete(editor); },
      'Ctrl-S': function () { saveActive(); },
      'Cmd-S': function () { saveActive(); },
      'Tab': function (editor) {
        if (editor.somethingSelected()) editor.indentSelection('add');
        else editor.replaceSelection('    ', 'end');
      }
    }
  });
  host.querySelector('.CodeMirror').style.fontSize = settings.font + 'px';
  $('#editorEmpty').style.display = 'none';
  host.querySelector('.CodeMirror').style.display = 'none';

  function showAutocomplete(editor) {
    editor.showHint({ hint: hintFunction, completeSingle: false });
  }
  function hintFunction(editor) {
    var cur = editor.getCursor();
    var token = editor.getTokenAt(cur);
    var start = token.start, end = cur.ch;
    var word = editor.getRange({ line: cur.line, ch: start }, cur);
    if (!/^[\w$]+$/.test(word)) { start = cur.ch; word = ''; }
    var modeName = (editor.getMode() || {}).name || '';
    var inner = CodeMirror.innerMode(editor.getMode(), token.state);
    var innerName = (inner.mode || {}).name || modeName;
    var lists = [];

    if (innerName === 'css' && CodeMirror.hint.css) lists.push(CodeMirror.hint.css(editor));
    else if ((innerName === 'htmlmixed' || innerName === 'xml') && CodeMirror.hint.html) lists.push(CodeMirror.hint.html(editor));
    else if (innerName === 'sql' && CodeMirror.hint.sql) lists.push(CodeMirror.hint.sql(editor));
    else if (innerName === 'javascript' && CodeMirror.hint.javascript) lists.push(CodeMirror.hint.javascript(editor));

    var ext = active ? extOf(active.name) : '';
    var vocab = ext === 'php' || ext === 'phtml' ? PHP_WORDS
      : ['js','mjs','cjs','jsx','ts','tsx','vue'].indexOf(ext) >= 0 ? JS_WORDS : [];
    if (vocab.length && word) {
      lists.push({
        list: vocab.filter(function (w) { return w.toLowerCase().indexOf(word.toLowerCase()) === 0 && w !== word; }),
        from: { line: cur.line, ch: start }, to: { line: cur.line, ch: end }
      });
    }
    if (CodeMirror.hint.anyword) lists.push(CodeMirror.hint.anyword(editor));

    var seen = {}, merged = [], from = { line: cur.line, ch: start }, to = { line: cur.line, ch: end };
    lists.forEach(function (res) {
      if (!res || !res.list) return;
      if (res.from && res.from.ch < from.ch) from = res.from;
      res.list.forEach(function (item) {
        var text = typeof item === 'string' ? item : (item.text || item.displayText || '');
        if (!text || seen[text]) return;
        seen[text] = true;
        merged.push(item);
      });
    });
    if (!merged.length) return null;
    return { list: merged.slice(0, 60), from: from, to: to };
  }

  /* autocomplete otomatis saat mengetik kata */
  var hintTimer = null;
  cm.on('inputRead', function (editor, change) {
    if (change.origin !== '+input' || !change.text || change.text.length !== 1) return;
    var ch = change.text[0];
    if (!/[\w$]/.test(ch)) return;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () {
      if (editor.state.completionActive) return;
      var cur = editor.getCursor();
      var token = editor.getTokenAt(cur);
      if (/comment|string/.test(token.type || '')) return;
      var word = editor.getRange({ line: cur.line, ch: token.start }, cur);
      if (/^[\w$]{2,}$/.test(word)) showAutocomplete(editor);
    }, 160);
  });

  cm.on('cursorActivity', updateStatus);
  cm.on('change', function () { renderTabs(); updateStatus(); });

  /* ---------- tab ---------- */
  function isDirty(tab) { return !tab.doc.isClean(tab.savedGen); }

  function renderTabs() {
    var wrap = $('#tabs');
    wrap.innerHTML = tabs.map(function (tab, i) {
      return '<button class="tab' + (tab === active ? ' active' : '') + (isDirty(tab) ? ' dirty' : '') +
        '" data-i="' + i + '" role="tab" title="' + FK.esc(tab.path) + '">' +
        FK.fileIcon({ type: 'file', ext: extOf(tab.name), name: tab.name }) +
        '<span class="tab-name">' + FK.esc(tab.name) + '</span>' +
        '<span class="dirty-dot"></span>' +
        '<span class="tab-close" data-close="' + i + '" title="Tutup tab">' + FK.uiIcon('x', 13) + '</span></button>';
    }).join('');
    wrap.querySelectorAll('.tab').forEach(function (el) {
      el.addEventListener('click', function (ev) {
        var close = ev.target.closest('[data-close]');
        if (close) { ev.stopPropagation(); closeTab(tabs[Number(close.dataset.close)]); return; }
        activateTab(tabs[Number(el.dataset.i)]);
      });
      el.addEventListener('auxclick', function (ev) {
        if (ev.button === 1) closeTab(tabs[Number(el.dataset.i)]);
      });
    });
    document.title = (active && isDirty(active) ? '● ' : '') +
      (active ? active.name + ' — Text Editor' : 'Text Editor');
    markTreeOpen();
  }

  function activateTab(tab) {
    if (!tab) return;
    active = tab;
    $('#editorEmpty').style.display = 'none';
    host.querySelector('.CodeMirror').style.display = '';
    cm.swapDoc(tab.doc);
    cm.setOption('mode', tab.lang[1]);
    cm.refresh();
    cm.focus();
    renderTabs();
    updateStatus();
    updatePathLabel();
  }

  function openFile(path) {
    var existing = tabs.find(function (t) { return t.path === path; });
    if (existing) { activateTab(existing); return Promise.resolve(existing); }
    return FK.api('read', { drive: CFG.drive, path: path }).then(function (data) {
      var lang = langOf(data.name);
      var doc = CodeMirror.Doc(data.content, lang[1]);
      var tab = { path: path, name: data.name, doc: doc, mtime: data.mtime, lang: lang, savedGen: doc.changeGeneration() };
      tabs.push(tab);
      activateTab(tab);
      return tab;
    }).catch(function (err) {
      FK.toast(err.message, true);
      if (CFG.mode === 'single') {
        $('#editorEmpty').style.display = '';
        $('#editorEmpty').innerHTML = '<h2>Tidak bisa membuka file ini</h2><p>' + FK.esc(err.message) + '</p>' +
          '<p style="margin-top:16px"><a class="btn btn-primary" href="index.php?drive=' + encodeURIComponent(CFG.drive) +
          '&path=' + encodeURIComponent(parentPath(path)) + '">Kembali ke file manager</a></p>';
      }
      throw err;
    });
  }

  function closeTab(tab) {
    if (!tab) return;
    var doClose = function () {
      var i = tabs.indexOf(tab);
      tabs.splice(i, 1);
      if (active === tab) {
        active = null;
        if (tabs.length) activateTab(tabs[Math.min(i, tabs.length - 1)]);
        else {
          host.querySelector('.CodeMirror').style.display = 'none';
          $('#editorEmpty').style.display = '';
          if (CFG.mode === 'single') {
            location.href = 'index.php?drive=' + encodeURIComponent(CFG.drive) +
              '&path=' + encodeURIComponent(parentPath(tab.path));
            return;
          }
          renderTabs(); updateStatus(); updatePathLabel();
        }
      } else renderTabs();
    };
    if (!isDirty(tab)) { doClose(); return; }
    FK.modal({
      title: 'Simpan perubahan pada "' + tab.name + '"?', icon: 'save', iconBlue: true,
      bodyHtml: '<p>File ini punya perubahan yang belum disimpan.</p>',
      buttons: [
        { label: 'Batal', value: 'cancel' },
        { label: 'Buang perubahan', value: 'discard' },
        { label: 'Simpan', value: 'save', className: 'btn-primary' }
      ]
    }).then(function (v) {
      if (v === 'save') saveTab(tab).then(doClose).catch(function () {});
      else if (v === 'discard') doClose();
    });
  }

  function saveTab(tab, force) {
    if (!tab) return Promise.resolve();
    return FK.api('save', {
      drive: CFG.drive, path: tab.path, content: tab.doc.getValue(),
      mtime: tab.mtime, force: !!force
    }, 'POST').then(function (data) {
      tab.mtime = data.mtime;
      tab.savedGen = tab.doc.changeGeneration();
      renderTabs(); updateStatus(true);
      FK.toast(tab.name + ' tersimpan.');
    }).catch(function (err) {
      if (err.data && err.data.conflict) {
        return FK.modal({
          title: 'File berubah di server', icon: 'alert',
          bodyHtml: '<p><b>' + FK.esc(tab.name) + '</b> berubah sejak kamu membukanya (mungkin diedit dari tempat lain). ' +
            'Menimpa akan menghilangkan perubahan di server itu.</p>',
          buttons: [{ label: 'Batal', value: false }, { label: 'Ya, timpa', value: true, className: 'btn-danger' }]
        }).then(function (yes) {
          if (yes) return saveTab(tab, true);
          throw err;
        });
      }
      FK.toast(err.message, true);
      throw err;
    });
  }
  function saveActive() { if (active) saveTab(active).catch(function () {}); }
  function saveAll() {
    var dirty = tabs.filter(isDirty);
    if (!dirty.length) { FK.toast('Semua file sudah tersimpan.'); return; }
    dirty.reduce(function (p, tab) {
      return p.then(function () { return saveTab(tab); });
    }, Promise.resolve()).catch(function () {});
  }

  function updatePathLabel() {
    var el = $('#editorPath');
    if (!el) return;
    var text = CFG.mode === 'single'
      ? (driveLabelText ? driveLabelText + ' / ' : '') + CFG.file
      : (driveLabelText ? driveLabelText + ' / ' : '') + (CFG.folder || '(root)') +
        (active ? '  ·  ' + active.path : '');
    el.textContent = text;
    el.title = text + (CFG.mode === 'single' ? ' — klik untuk kembali ke foldernya' : '');
    if (CFG.mode === 'single') {
      el.style.cursor = 'pointer';
      el.onclick = function () {
        location.href = 'index.php?drive=' + encodeURIComponent(CFG.drive) +
          '&path=' + encodeURIComponent(parentPath(CFG.file));
      };
    }
  }

  function updateStatus(justSaved) {
    var pos = cm.getCursor();
    $('#statusPos').textContent = 'Ln ' + (pos.line + 1) + ', Col ' + (pos.ch + 1);
    if (active) {
      var dirty = isDirty(active);
      $('#statusFile').innerHTML = FK.esc(active.name) + ' — ' +
        (dirty ? '<span class="unsaved">belum disimpan</span>'
               : '<span class="saved">' + (justSaved ? 'tersimpan barusan' : 'tersimpan') + '</span>');
      $('#statusLang').textContent = active.lang[0];
      $('#statusSize').textContent = cm.lineCount() + ' baris · ' + FK.humanSize(new Blob([cm.getValue()]).size);
    } else {
      $('#statusFile').textContent = '—';
      $('#statusLang').textContent = 'Teks';
      $('#statusSize').textContent = '';
    }
  }

  /* ---------- pohon file (workspace) ---------- */
  function treeRowHtml(en, depth) {
    var isDir = en.type === 'dir';
    return '<div class="tree-node">' +
      '<div class="tree-row' + (expanded.has(en.path) ? ' expanded' : '') + '" data-path="' + FK.esc(en.path) +
      '" data-type="' + en.type + '" data-text="' + (en.is_text ? 1 : 0) + '" data-name="' + FK.esc(en.name) + '">' +
      '<span class="twisty">' + (isDir ? FK.uiIcon('chevron', 13) : '') + '</span>' +
      FK.fileIcon(en) + '<span class="t-name">' + FK.esc(en.name) + '</span></div>' +
      (isDir ? '<div class="tree-children" data-children="' + FK.esc(en.path) + '"' +
        (expanded.has(en.path) ? '' : ' hidden') + '></div>' : '') +
      '</div>';
  }

  function loadTreeInto(container, path) {
    return FK.api('list', { drive: CFG.drive, path: path, hidden: 1 }).then(function (data) {
      container.innerHTML = data.entries.length
        ? data.entries.map(function (en) { return treeRowHtml(en); }).join('')
        : '<div class="tree-note">Folder kosong.</div>';
      bindTree(container);
      var jobs = [];
      container.querySelectorAll('.tree-children:not([hidden])').forEach(function (child) {
        jobs.push(loadTreeInto(child, child.dataset.children));
      });
      markTreeOpen();
      return Promise.all(jobs);
    }).catch(function (err) {
      container.innerHTML = '<div class="tree-note">' + FK.esc(err.message) + '</div>';
    });
  }

  function bindTree(scope) {
    scope.querySelectorAll(':scope > .tree-node > .tree-row').forEach(function (row) {
      row.addEventListener('click', function () {
        var path = row.dataset.path;
        if (row.dataset.type === 'dir') {
          var children = row.parentElement.querySelector(':scope > .tree-children');
          if (expanded.has(path)) {
            expanded.delete(path);
            row.classList.remove('expanded');
            children.hidden = true;
          } else {
            expanded.add(path);
            row.classList.add('expanded');
            children.hidden = false;
            if (!children.innerHTML) loadTreeInto(children, path);
          }
        } else if (row.dataset.text === '1') {
          openFile(path).catch(function () {});
        } else {
          FK.toast('File ini bukan teks. Unduh atau pratinjau dari file manager.', true);
        }
      });
      row.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        showTreeMenu(ev.clientX, ev.clientY, row.dataset);
      });
    });
  }

  function markTreeOpen() {
    document.querySelectorAll('.tree-row').forEach(function (row) {
      row.classList.toggle('open-file', !!active && row.dataset.path === active.path);
    });
  }

  function refreshTree() {
    var body = $('#treeBody');
    if (!body) return;
    body.innerHTML = '<div class="loading"><div class="spinner"></div>Memuat…</div>';
    loadTreeInto(body, CFG.folder);
  }

  function showTreeMenu(x, y, data) {
    var ctx = $('#ctxMenu');
    var isDir = data.type === 'dir';
    var folderForNew = isDir ? data.path : parentPath(data.path);
    var items = [];
    if (!isDir && data.text === '1') items.push({ label: 'Buka di editor', icon: 'edit', fn: function () { openFile(data.path).catch(function () {}); } });
    items.push({ label: 'File baru di sini', icon: 'file', fn: function () { createIn(folderForNew, false); } });
    items.push({ label: 'Folder baru di sini', icon: 'folder', fn: function () { createIn(folderForNew, true); } });
    items.push({ sep: true });
    items.push({ label: 'Rename', icon: 'edit', fn: function () {
      FK.promptText({ title: 'Rename', label: 'Nama baru', value: data.name, confirmLabel: 'Rename' }).then(function (name) {
        if (!name || name === data.name) return;
        FK.api('rename', { drive: CFG.drive, path: data.path, name: name }, 'POST').then(function (res) {
          var tab = tabs.find(function (t) { return t.path === data.path; });
          if (tab) { tab.path = res.path; tab.name = name; tab.lang = langOf(name); if (tab === active) cm.setOption('mode', tab.lang[1]); }
          FK.toast('Di-rename menjadi ' + name + '.');
          refreshTree(); renderTabs(); updateStatus(); updatePathLabel();
        }).catch(function (err) { FK.toast(err.message, true); });
      });
    } });
    items.push({ label: 'Hapus', icon: 'trash', danger: true, fn: function () {
      FK.confirmDelete([{ name: data.name, type: data.type }]).then(function (yes) {
        if (!yes) return;
        FK.api('delete', { drive: CFG.drive, paths: [data.path] }, 'POST').then(function () {
          var tab = tabs.find(function (t) { return t.path === data.path; });
          if (tab) { tab.savedGen = tab.doc.changeGeneration(); closeTab(tab); }
          FK.toast(data.name + ' dihapus permanen.');
          refreshTree();
        }).catch(function (err) { FK.toast(err.message, true); });
      });
    } });
    items.push({ sep: true });
    items.push({ label: 'Buka di file manager', icon: 'folder', fn: function () {
      location.href = 'index.php?drive=' + encodeURIComponent(CFG.drive) +
        '&path=' + encodeURIComponent(isDir ? data.path : parentPath(data.path));
    } });

    ctx.innerHTML = items.map(function (it, i) {
      if (it.sep) return '<div class="ctx-sep"></div>';
      return '<button class="ctx-item' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' +
        FK.uiIcon(it.icon, 16) + FK.esc(it.label) + '</button>';
    }).join('');
    ctx.classList.add('show');
    ctx.style.left = Math.min(x, innerWidth - ctx.offsetWidth - 10) + 'px';
    ctx.style.top = Math.min(y, innerHeight - ctx.offsetHeight - 10) + 'px';
    ctx.querySelectorAll('.ctx-item').forEach(function (btn) {
      btn.addEventListener('click', function () { ctx.classList.remove('show'); items[Number(btn.dataset.i)].fn(); });
    });
  }
  document.addEventListener('click', function (ev) {
    var ctx = $('#ctxMenu');
    if (ctx && !ctx.contains(ev.target)) ctx.classList.remove('show');
  });

  function createIn(folder, isFolder) {
    FK.promptText({
      title: isFolder ? 'Folder baru' : 'File baru',
      label: isFolder ? 'Nama folder' : 'Nama file (boleh pakai subfolder/, contoh: assets/app.js)',
      placeholder: isFolder ? 'nama-folder' : 'contoh.php',
      confirmLabel: isFolder ? 'Buat folder' : 'Buat & buka',
      icon: isFolder ? 'folder' : 'file'
    }).then(function (name) {
      if (!name) return;
      var parts = name.split('/').filter(Boolean);
      var leaf = parts.pop();
      var targetFolder = [folder].concat(parts).filter(Boolean).join('/');
      var ensure = Promise.resolve();
      if (parts.length) {
        /* buat subfolder berurutan bila belum ada */
        var acc = folder;
        parts.forEach(function (part) {
          ensure = ensure.then(function () {
            var parent = acc;
            acc = acc ? acc + '/' + part : part;
            return FK.api('mkdir', { drive: CFG.drive, path: parent, name: part }, 'POST').catch(function () {});
          });
        });
      }
      ensure.then(function () {
        if (isFolder) {
          return FK.api('mkdir', { drive: CFG.drive, path: targetFolder, name: leaf }, 'POST')
            .then(function () { expanded.add(targetFolder); FK.toast('Folder ' + leaf + ' dibuat.'); refreshTree(); });
        }
        return FK.api('create', { drive: CFG.drive, path: targetFolder, name: leaf }, 'POST')
          .then(function (data) {
            expanded.add(targetFolder);
            refreshTree();
            return openFile(data.path);
          });
      }).catch(function (err) { FK.toast(err.message, true); });
    });
  }

  /* ---------- toolbar ---------- */
  function applySettings() {
    cm.setOption('theme', 'filekuy-' + settings.theme);
    cm.setOption('lineWrapping', settings.wrap);
    host.querySelector('.CodeMirror').style.fontSize = settings.font + 'px';
    $('#btnTheme').innerHTML = FK.uiIcon(settings.theme === 'dark' ? 'sun' : 'moon', 18);
    $('#btnWrap').classList.toggle('active', settings.wrap);
    var tree = $('#treePane');
    if (tree) tree.classList.toggle('hidden', !settings.tree);
    var toggle = $('#btnToggleTree');
    if (toggle) toggle.classList.toggle('active', settings.tree);
    cm.refresh();
  }
  $('#btnSave').addEventListener('click', saveActive);
  var saveAllBtn = $('#btnSaveAll');
  if (saveAllBtn) saveAllBtn.addEventListener('click', saveAll);
  $('#btnTheme').addEventListener('click', function () {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('fk_ed_theme', settings.theme);
    applySettings();
  });
  $('#btnWrap').addEventListener('click', function () {
    settings.wrap = !settings.wrap;
    localStorage.setItem('fk_ed_wrap', settings.wrap ? '1' : '0');
    applySettings();
  });
  $('#btnFontUp').addEventListener('click', function () {
    settings.font = Math.min(22, settings.font + 1);
    localStorage.setItem('fk_ed_font', settings.font);
    applySettings();
  });
  $('#btnFontDown').addEventListener('click', function () {
    settings.font = Math.max(11, settings.font - 1);
    localStorage.setItem('fk_ed_font', settings.font);
    applySettings();
  });
  var toggleTree = $('#btnToggleTree');
  if (toggleTree) toggleTree.addEventListener('click', function () {
    settings.tree = !settings.tree;
    localStorage.setItem('fk_ed_tree', settings.tree ? '1' : '0');
    applySettings();
  });
  ['btnNewFileEd', 'btnTreeNewFile'].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener('click', function () { createIn(CFG.folder, false); });
  });
  var newFolderBtn = $('#btnTreeNewFolder');
  if (newFolderBtn) newFolderBtn.addEventListener('click', function () { createIn(CFG.folder, true); });
  var refreshBtn = $('#btnTreeRefresh');
  if (refreshBtn) refreshBtn.addEventListener('click', refreshTree);

  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
      ev.preventDefault(); saveActive();
    }
  });
  window.addEventListener('beforeunload', function (ev) {
    if (tabs.some(isDirty)) { ev.preventDefault(); ev.returnValue = ''; }
  });

  /* ---------- mulai ---------- */
  applySettings();
  FK.api('drives').then(function (data) {
    var d = data.drives.find(function (x) { return x.id === CFG.drive; });
    driveLabelText = d ? d.label : '';
    updatePathLabel();
  }).catch(function () {});

  if (CFG.mode === 'workspace') {
    $('#treeTitle').textContent = baseName(CFG.folder) || 'Root drive';
    document.title = (baseName(CFG.folder) || 'Workspace') + ' — Text Editor';
    /* catat ke daftar terakhir dibuka */
    FK.api('drives').then(function (data) {
      var d = data.drives.find(function (x) { return x.id === CFG.drive; });
      var recent = [];
      try { recent = JSON.parse(localStorage.getItem('fk_recent') || '[]'); } catch (e) { recent = []; }
      recent = recent.filter(function (r) { return !(r.drive === CFG.drive && r.folder === CFG.folder); });
      recent.unshift({ drive: CFG.drive, folder: CFG.folder, label: d ? d.label : CFG.drive });
      localStorage.setItem('fk_recent', JSON.stringify(recent.slice(0, 8)));
    }).catch(function () {});
    refreshTree();
    renderTabs(); updateStatus();
  } else if (CFG.mode === 'single') {
    openFile(CFG.file).catch(function () {});
  }
})();
