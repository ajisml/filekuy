/* FileKuy — file manager. */
(function () {
  'use strict';
  var FK = window.FK;
  var $ = function (s) { return document.querySelector(s); };

  var state = {
    drives: [], drive: '', path: '', entries: [], visible: [],
    selected: new Set(), lastIndex: -1,
    view: localStorage.getItem('fk_view') || 'list',
    sort: { key: 'name', dir: 1 },
    showHidden: true, searching: false, disk: null,
    clipboard: null
  };
  try { state.clipboard = JSON.parse(localStorage.getItem('fk_clip') || 'null'); } catch (e) { state.clipboard = null; }

  var els = {
    drive: $('#driveSelect'), driveMobile: $('#driveSelectMobile'),
    breadcrumb: $('#breadcrumb'), list: $('#fileList'), area: $('#fileArea'),
    search: $('#searchInput'), selectionInfo: $('#selectionInfo'),
    status: $('#statusbar'), ctx: $('#ctxMenu'), paste: $('#btnPaste'),
    diskBox: $('#diskBox'), diskFill: $('#diskFill'), diskMeta: $('#diskMeta'), diskLabel: $('#diskLabel')
  };

  function driveLabel() {
    var d = state.drives.find(function (x) { return x.id === state.drive; });
    return d ? d.label : 'Drive';
  }
  function selectedEntries() {
    return state.visible.filter(function (en) { return state.selected.has(en.path); });
  }
  function parentPath(p) {
    var i = p.lastIndexOf('/');
    return i < 0 ? '' : p.slice(0, i);
  }

  /* ---------- muat data ---------- */
  function loadDrives() {
    return FK.api('drives').then(function (data) {
      state.drives = data.drives;
      state.showHidden = data.show_hidden;
      var html = data.drives.map(function (d) {
        return '<option value="' + FK.esc(d.id) + '">' + FK.esc(d.label) + '</option>';
      }).join('');
      els.drive.innerHTML = html;
      els.driveMobile.innerHTML = html;
      var params = new URLSearchParams(location.search);
      var wanted = params.get('drive') || localStorage.getItem('fk_drive') || '';
      state.drive = data.drives.some(function (d) { return d.id === wanted; }) ? wanted : (data.drives[0] || {}).id || '';
      state.path = params.get('path') || '';
      els.drive.value = state.drive;
      els.driveMobile.value = state.drive;
    });
  }

  function navigate(path, push) {
    state.path = path;
    state.searching = false;
    els.search.value = '';
    load(push);
  }

  function load(push) {
    els.list.innerHTML = '<div class="loading"><div class="spinner"></div>Memuat…</div>';
    FK.api('list', { drive: state.drive, path: state.path, hidden: state.showHidden ? 1 : 0 })
      .then(function (data) {
        state.entries = data.entries;
        state.disk = data.disk;
        state.selected.clear();
        state.lastIndex = -1;
        localStorage.setItem('fk_drive', state.drive);
        if (push !== false) {
          var url = 'index.php?drive=' + encodeURIComponent(state.drive) +
            (state.path ? '&path=' + encodeURIComponent(state.path) : '');
          history.pushState({ drive: state.drive, path: state.path }, '', url);
        }
        render();
      })
      .catch(function (err) {
        els.list.innerHTML = '<div class="empty"><h2>Tidak bisa membuka folder ini</h2><p>' + FK.esc(err.message) + '</p>' +
          '<button class="btn btn-primary" id="btnHome">Ke folder utama drive</button></div>';
        var b = $('#btnHome');
        if (b) b.addEventListener('click', function () { navigate(''); });
        renderBreadcrumb(); renderStatus();
      });
  }

  function doSearch(q) {
    if (!q.trim()) { state.searching = false; load(false); return; }
    state.searching = true;
    els.list.innerHTML = '<div class="loading"><div class="spinner"></div>Mencari…</div>';
    FK.api('search', { drive: state.drive, path: state.path, q: q, hidden: state.showHidden ? 1 : 0 })
      .then(function (data) {
        state.entries = data.entries;
        state.selected.clear();
        render();
        if (data.truncated) FK.toast('Hasil dibatasi 400 item pertama. Persempit kata kunci.');
      })
      .catch(function (err) { FK.toast(err.message, true); });
  }

  /* ---------- render ---------- */
  function sortedEntries() {
    var arr = state.entries.slice();
    var k = state.sort.key, dir = state.sort.dir;
    arr.sort(function (a, b) {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      var va, vb;
      if (k === 'size') { va = a.size || 0; vb = b.size || 0; }
      else if (k === 'date') { va = a.mtime; vb = b.mtime; }
      else if (k === 'type') { va = a.ext; vb = b.ext; }
      else { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); }
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return a.name.localeCompare(b.name);
    });
    return arr;
  }

  function renderBreadcrumb() {
    var parts = state.path ? state.path.split('/') : [];
    var html = '<button class="crumb' + (parts.length ? '' : ' current') + '" data-crumb="">' +
      FK.uiIcon('harddrive', 16) + FK.esc(driveLabel()) + '</button>';
    var acc = '';
    parts.forEach(function (part, i) {
      acc = acc ? acc + '/' + part : part;
      html += '<span class="crumb-sep">' + FK.uiIcon('chevron', 14) + '</span>' +
        '<button class="crumb' + (i === parts.length - 1 ? ' current' : '') + '" data-crumb="' + FK.esc(acc) + '">' + FK.esc(part) + '</button>';
    });
    if (state.searching) html += '<span class="crumb-sep">' + FK.uiIcon('chevron', 14) + '</span><span class="crumb current">Hasil pencarian</span>';
    els.breadcrumb.innerHTML = html;
    els.breadcrumb.querySelectorAll('[data-crumb]').forEach(function (btn) {
      btn.addEventListener('click', function () { navigate(btn.dataset.crumb); });
    });
    $('#btnUp').disabled = !state.path && !state.searching;
  }

  function typeLabel(en) {
    if (en.type === 'dir') return 'Folder';
    return en.ext ? en.ext.toUpperCase() : 'File';
  }

  function render() {
    renderBreadcrumb();
    state.visible = sortedEntries();
    if (!state.visible.length) {
      els.list.innerHTML = '<div class="empty">' +
        '<span class="file-icon lg">' + FK.fileIcon({ type: 'dir' }) + '</span>' +
        '<h2>' + (state.searching ? 'Tidak ada hasil' : 'Folder ini kosong') + '</h2>' +
        '<p>' + (state.searching ? 'Coba kata kunci lain, atau cari dari folder yang lebih atas.' :
          'Unggah file, buat folder baru, atau seret file dari komputer ke sini.') + '</p>' +
        (state.searching ? '' : '<button class="btn btn-primary" id="emptyUpload">' + FK.uiIcon('upload', 16) + 'Unggah file</button>') +
        '</div>';
      var eu = $('#emptyUpload');
      if (eu) eu.addEventListener('click', function () { $('#fileInput').click(); });
      renderStatus(); renderSelection();
      return;
    }
    if (state.view === 'grid') renderGrid(); else renderTable();
    renderStatus(); renderSelection(); renderDisk();
  }

  function rowActions(en, i) {
    var html = '';
    if (en.is_text) html += '<button class="icon-btn" data-act="edit" data-i="' + i + '" title="Edit di text editor">' + FK.uiIcon('edit', 16) + '</button>';
    if (en.is_image || en.is_video || en.is_audio || en.ext === 'pdf') {
      html += '<button class="icon-btn" data-act="preview" data-i="' + i + '" title="Pratinjau">' + FK.uiIcon('eye', 16) + '</button>';
    }
    html += '<button class="icon-btn" data-act="download" data-i="' + i + '" title="Unduh">' + FK.uiIcon('download', 16) + '</button>';
    html += '<button class="icon-btn" data-act="menu" data-i="' + i + '" title="Menu lainnya">' + FK.uiIcon('dots', 16) + '</button>';
    return html;
  }

  function renderTable() {
    var arrow = function (key) {
      return state.sort.key === key ? ' <span class="arrow">' + (state.sort.dir === 1 ? '▲' : '▼') + '</span>' : '';
    };
    var allChecked = state.visible.length && state.visible.every(function (en) { return state.selected.has(en.path); });
    var html = '<table class="files"><thead><tr>' +
      '<th class="col-check"><input type="checkbox" class="pick" id="pickAll" ' + (allChecked ? 'checked' : '') + ' aria-label="Pilih semua"></th>' +
      '<th class="sortable" data-sort="name">Nama' + arrow('name') + '</th>' +
      '<th class="sortable" data-sort="type">Tipe' + arrow('type') + '</th>' +
      '<th class="sortable" data-sort="size">Ukuran' + arrow('size') + '</th>' +
      '<th class="sortable col-date" data-sort="date">Diubah' + arrow('date') + '</th>' +
      '<th class="col-perm">Izin</th><th></th></tr></thead><tbody>';
    state.visible.forEach(function (en, i) {
      var sel = state.selected.has(en.path);
      html += '<tr data-i="' + i + '" class="' + (sel ? 'selected' : '') + '">' +
        '<td class="col-check"><input type="checkbox" class="pick row-pick" data-i="' + i + '" ' + (sel ? 'checked' : '') + ' aria-label="Pilih ' + FK.esc(en.name) + '"></td>' +
        '<td><div class="file-cell">' + FK.fileIcon(en) + '<div>' +
          '<div class="file-name">' + FK.esc(en.name) + (en.protected ? ' <span class="hint" title="File inti FileKuy">' + FK.uiIcon('lock', 12) + '</span>' : '') + '</div>' +
          (state.searching ? '<div class="file-sub">' + FK.esc(parentPath(en.path) || driveLabel()) + '</div>' : '') +
        '</div></div></td>' +
        '<td>' + FK.esc(typeLabel(en)) + '</td>' +
        '<td class="col-size num">' + (en.type === 'dir' ? '—' : FK.humanSize(en.size)) + '</td>' +
        '<td class="col-date num">' + FK.formatDate(en.mtime) + '</td>' +
        '<td class="col-perm">' + FK.esc(en.perm) + '</td>' +
        '<td><div class="row-actions">' + rowActions(en, i) + '</div></td></tr>';
    });
    html += '</tbody></table>';
    els.list.innerHTML = html;
    bindListEvents();
  }

  function renderGrid() {
    var html = '<div class="grid-view">';
    state.visible.forEach(function (en, i) {
      var sel = state.selected.has(en.path);
      html += '<div class="grid-item' + (sel ? ' selected' : '') + '" data-i="' + i + '" tabindex="0">' +
        '<input type="checkbox" class="pick row-pick" data-i="' + i + '" ' + (sel ? 'checked' : '') + ' aria-label="Pilih ' + FK.esc(en.name) + '">' +
        FK.fileIcon(en) +
        '<div class="g-name">' + FK.esc(en.name) + '</div>' +
        '<div class="g-meta num">' + (en.type === 'dir' ? 'Folder' : FK.humanSize(en.size)) + '</div></div>';
    });
    html += '</div>';
    els.list.innerHTML = html;
    bindListEvents();
  }

  function bindListEvents() {
    var pickAll = $('#pickAll');
    if (pickAll) pickAll.addEventListener('change', function () {
      state.selected = pickAll.checked ? new Set(state.visible.map(function (en) { return en.path; })) : new Set();
      render();
    });
    els.list.querySelectorAll('th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.dataset.sort;
        if (state.sort.key === key) state.sort.dir *= -1;
        else state.sort = { key: key, dir: 1 };
        render();
      });
    });
    els.list.querySelectorAll('.row-pick').forEach(function (cb) {
      cb.addEventListener('click', function (ev) { ev.stopPropagation(); });
      cb.addEventListener('change', function () {
        var en = state.visible[Number(cb.dataset.i)];
        if (cb.checked) state.selected.add(en.path); else state.selected.delete(en.path);
        state.lastIndex = Number(cb.dataset.i);
        render();
      });
    });
    els.list.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var en = state.visible[Number(btn.dataset.i)];
        if (btn.dataset.act === 'edit') editEntry(en);
        else if (btn.dataset.act === 'preview') previewEntry(en);
        else if (btn.dataset.act === 'download') downloadEntries([en]);
        else if (btn.dataset.act === 'menu') {
          if (!state.selected.has(en.path)) { state.selected = new Set([en.path]); render(); }
          showContextMenu(ev.clientX, ev.clientY, en);
        }
      });
    });
    els.list.querySelectorAll('tr[data-i], .grid-item[data-i]').forEach(function (row) {
      row.addEventListener('click', function (ev) { onRowClick(ev, Number(row.dataset.i)); });
      row.addEventListener('dblclick', function () { openEntry(state.visible[Number(row.dataset.i)]); });
      row.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        var en = state.visible[Number(row.dataset.i)];
        if (!state.selected.has(en.path)) { state.selected = new Set([en.path]); state.lastIndex = Number(row.dataset.i); render(); }
        showContextMenu(ev.clientX, ev.clientY, en);
      });
    });
  }

  function onRowClick(ev, i) {
    var en = state.visible[i];
    if (ev.shiftKey && state.lastIndex >= 0) {
      var a = Math.min(state.lastIndex, i), b = Math.max(state.lastIndex, i);
      if (!ev.ctrlKey && !ev.metaKey) state.selected.clear();
      for (var j = a; j <= b; j++) state.selected.add(state.visible[j].path);
    } else if (ev.ctrlKey || ev.metaKey) {
      if (state.selected.has(en.path)) state.selected.delete(en.path); else state.selected.add(en.path);
      state.lastIndex = i;
    } else {
      /* Klik tunggal pada folder langsung masuk (seperti cPanel); file hanya dipilih. */
      if (en.type === 'dir' && !ev.target.closest('.row-pick')) { openEntry(en); return; }
      state.selected = new Set([en.path]);
      state.lastIndex = i;
    }
    render();
  }

  function renderSelection() {
    var sel = selectedEntries();
    if (!sel.length) {
      els.selectionInfo.textContent = '';
    } else {
      var size = sel.reduce(function (s, en) { return s + (en.size || 0); }, 0);
      els.selectionInfo.innerHTML = '<b>' + sel.length + '</b> dipilih' +
        (size ? ' · <span class="num">' + FK.humanSize(size) + '</span>' : '') +
        ' &nbsp;<button class="btn btn-sm" id="bulkDownload">' + FK.uiIcon('download', 14) + 'Unduh</button>' +
        ' <button class="btn btn-sm" id="bulkCopy">' + FK.uiIcon('copy', 14) + 'Salin</button>' +
        ' <button class="btn btn-sm" id="bulkCut">' + FK.uiIcon('scissors', 14) + 'Potong</button>' +
        ' <button class="btn btn-sm" id="bulkDelete" style="color:var(--danger)">' + FK.uiIcon('trash', 14) + 'Hapus</button>';
      $('#bulkDownload').addEventListener('click', function () { downloadEntries(sel); });
      $('#bulkCopy').addEventListener('click', function () { setClipboard('copy', sel); });
      $('#bulkCut').addEventListener('click', function () { setClipboard('move', sel); });
      $('#bulkDelete').addEventListener('click', function () { deleteEntries(sel); });
    }
    els.paste.disabled = !state.clipboard;
    renderStatus();
  }

  function renderStatus() {
    var folders = state.entries.filter(function (en) { return en.type === 'dir'; }).length;
    var files = state.entries.length - folders;
    var html = '<span><b>' + folders + '</b> folder · <b>' + files + '</b> file</span>';
    html += '<span>' + FK.esc(driveLabel()) + (state.path ? ' / ' + FK.esc(state.path) : '') + '</span>';
    if (state.clipboard) {
      html += '<span class="clip">' + (state.clipboard.mode === 'move' ? 'Dipotong' : 'Disalin') + ': ' +
        state.clipboard.paths.length + ' item — klik Tempel di folder tujuan</span>';
    }
    els.status.innerHTML = html;
  }

  function renderDisk() {
    if (!state.disk || !state.disk.total) { els.diskBox.hidden = true; return; }
    els.diskBox.hidden = false;
    els.diskLabel.textContent = 'Penyimpanan ' + driveLabel();
    var used = state.disk.total - state.disk.free;
    var pct = Math.min(100, Math.round(used / state.disk.total * 100));
    els.diskFill.style.width = pct + '%';
    els.diskFill.className = 'disk-fill' + (pct >= 92 ? ' full' : '');
    els.diskMeta.innerHTML = FK.humanSize(used) + ' terpakai dari ' + FK.humanSize(state.disk.total) +
      '<br>' + FK.humanSize(state.disk.free) + ' bebas (' + pct + '%)';
  }

  /* ---------- aksi file ---------- */
  function openEntry(en) {
    if (!en) return;
    if (en.type === 'dir') { navigate(en.path); return; }
    if (en.is_text) { editEntry(en); return; }
    if (en.is_image || en.is_video || en.is_audio || en.ext === 'pdf') { previewEntry(en); return; }
    if (en.ext === 'zip') { extractEntry(en); return; }
    downloadEntries([en]);
  }

  function editEntry(en) {
    location.href = 'editor.php?drive=' + encodeURIComponent(state.drive) + '&file=' + encodeURIComponent(en.path);
  }

  function downloadEntries(entries) {
    if (entries.length === 1) {
      location.href = 'api.php?action=download&drive=' + encodeURIComponent(state.drive) +
        '&path=' + encodeURIComponent(entries[0].path);
      return;
    }
    var form = document.createElement('form');
    form.method = 'post';
    form.action = 'api.php?action=download_zip';
    form.innerHTML = '<input type="hidden" name="_csrf" value="' + FK.esc(FK.csrf) + '">' +
      '<input type="hidden" name="drive" value="' + FK.esc(state.drive) + '">' +
      entries.map(function (en) { return '<input type="hidden" name="paths[]" value="' + FK.esc(en.path) + '">'; }).join('');
    document.body.appendChild(form);
    form.submit();
    form.remove();
    FK.toast('Menyiapkan ZIP berisi ' + entries.length + ' item…');
  }

  function previewEntry(en) {
    var url = 'api.php?action=preview&drive=' + encodeURIComponent(state.drive) + '&path=' + encodeURIComponent(en.path);
    var body;
    if (en.is_image) body = '<img class="preview-media" src="' + url + '" alt="' + FK.esc(en.name) + '">';
    else if (en.is_video) body = '<video class="preview-media" src="' + url + '" controls></video>';
    else if (en.is_audio) body = '<audio style="width:100%" src="' + url + '" controls></audio>';
    else if (en.ext === 'pdf') body = '<iframe class="preview-frame" src="' + url + '" title="' + FK.esc(en.name) + '"></iframe>';
    else if (en.is_text) {
      FK.api('read', { drive: state.drive, path: en.path }).then(function (data) {
        FK.modal({
          title: en.name, wide: true,
          bodyHtml: '<pre class="preview-text">' + FK.esc(data.content.slice(0, 60000)) + '</pre>',
          buttons: [{ label: 'Edit di text editor', value: 'edit', className: 'btn-primary' }, { label: 'Tutup', value: null }]
        }).then(function (v) { if (v === 'edit') editEntry(en); });
      }).catch(function (err) { FK.toast(err.message, true); });
      return;
    } else { downloadEntries([en]); return; }
    FK.modal({
      title: en.name, wide: true, bodyHtml: body,
      buttons: [{ label: 'Unduh', value: 'dl' }, { label: 'Tutup', value: null, className: 'btn-primary' }]
    }).then(function (v) { if (v === 'dl') downloadEntries([en]); });
  }

  function propertiesEntry(en) {
    FK.api('properties', { drive: state.drive, path: en.path }).then(function (data) {
      var i = data.info;
      var rows = [
        ['Nama', i.name], ['Tipe', i.type === 'dir' ? 'Folder' : (i.ext ? i.ext.toUpperCase() : 'File')],
        ['Lokasi', i.abs_path, true], ['Ukuran', FK.humanSize(i.size) + (i.capped ? ' (perkiraan)' : '')]
      ];
      if (i.type === 'dir') rows.push(['Isi', i.files + ' file, ' + i.dirs + ' folder']);
      rows.push(['Diubah', FK.formatDate(i.mtime)], ['MIME', i.mime],
        ['Bisa dibaca / ditulis', (i.readable ? 'Ya' : 'Tidak') + ' / ' + (i.writable ? 'Ya' : 'Tidak')]);
      var body = '<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">' + FK.fileIcon(en) +
        '<div><div style="font-weight:700;font-size:16px;word-break:break-all">' + FK.esc(i.name) + '</div>' +
        '<div class="hint">' + FK.esc(driveLabel()) + (parentPath(en.path) ? ' / ' + FK.esc(parentPath(en.path)) : '') + '</div></div></div>' +
        '<dl class="prop-grid">' + rows.map(function (r) {
          return '<dt>' + FK.esc(r[0]) + '</dt><dd' + (r[2] ? ' class="mono"' : '') + '>' + FK.esc(r[1]) + '</dd>';
        }).join('') + '</dl>' +
        '<label class="field" style="margin-top:18px">Izin file (chmod, oktal)' +
        '<span style="display:flex;gap:8px;margin-top:6px"><input class="input" id="chmodInput" value="' + FK.esc(i.perm) + '" maxlength="4" style="width:110px;font-family:var(--mono)">' +
        '<button class="btn" id="chmodSave" type="button">Terapkan</button></span>' +
        '<span class="hint">Umumnya 644 untuk file, 755 untuk folder. Di Windows chmod tidak berpengaruh.</span></label>';
      FK.modal({ title: 'Properti', bodyHtml: body, buttons: [{ label: 'Tutup', value: null, className: 'btn-primary' }],
        onOpen: function (backdrop) {
          backdrop.querySelector('#chmodSave').addEventListener('click', function () {
            FK.api('chmod', { drive: state.drive, path: en.path, perm: backdrop.querySelector('#chmodInput').value.trim() }, 'POST')
              .then(function () { FK.toast('Izin diubah.'); load(false); })
              .catch(function (err) { FK.toast(err.message, true); });
          });
        } });
    }).catch(function (err) { FK.toast(err.message, true); });
  }

  function renameEntry(en) {
    FK.promptText({ title: 'Rename', label: 'Nama baru', value: en.name, confirmLabel: 'Rename' }).then(function (name) {
      if (!name || name === en.name) return;
      FK.api('rename', { drive: state.drive, path: en.path, name: name }, 'POST')
        .then(function () { FK.toast('Di-rename menjadi ' + name + '.'); load(false); })
        .catch(function (err) { FK.toast(err.message, true); });
    });
  }

  function deleteEntries(entries) {
    if (!entries.length) return;
    FK.confirmDelete(entries).then(function (yes) {
      if (!yes) return;
      FK.api('delete', { drive: state.drive, paths: entries.map(function (en) { return en.path; }) }, 'POST')
        .then(function (data) {
          FK.toast(data.deleted + ' item dihapus permanen.');
          (data.errors || []).forEach(function (e) { FK.toast(e, true); });
          load(false);
        })
        .catch(function (err) { FK.toast(err.message, true); });
    });
  }

  function setClipboard(mode, entries) {
    state.clipboard = { mode: mode, drive: state.drive, paths: entries.map(function (en) { return en.path; }) };
    localStorage.setItem('fk_clip', JSON.stringify(state.clipboard));
    FK.toast(entries.length + ' item ' + (mode === 'move' ? 'dipotong' : 'disalin') + '. Buka folder tujuan lalu klik Tempel.');
    renderSelection();
  }

  function pasteClipboard() {
    if (!state.clipboard) return;
    var clip = state.clipboard;
    FK.api('paste', { mode: clip.mode, src_drive: clip.drive, dst_drive: state.drive, dst_path: state.path, paths: clip.paths }, 'POST')
      .then(function (data) {
        FK.toast(data.done + ' item ' + (clip.mode === 'move' ? 'dipindahkan' : 'disalin') + ' ke sini.');
        (data.errors || []).forEach(function (e) { FK.toast(e, true); });
        if (clip.mode === 'move') { state.clipboard = null; localStorage.removeItem('fk_clip'); }
        load(false);
      })
      .catch(function (err) { FK.toast(err.message, true); });
  }

  function zipEntries(entries) {
    var def = entries.length === 1 ? entries[0].name.replace(/\.[^.]+$/, '') + '.zip' : 'arsip.zip';
    FK.promptText({ title: 'Kompres ke ZIP', label: 'Nama file ZIP', value: def, confirmLabel: 'Kompres', icon: 'archive' })
      .then(function (name) {
        if (!name) return;
        FK.api('zip', { drive: state.drive, paths: entries.map(function (en) { return en.path; }), name: name }, 'POST')
          .then(function (data) { FK.toast('ZIP dibuat: ' + data.name); load(false); })
          .catch(function (err) { FK.toast(err.message, true); });
      });
  }

  function extractEntry(en) {
    FK.modal({
      title: 'Ekstrak "' + en.name + '"?', icon: 'archive', iconBlue: true,
      bodyHtml: '<p>Isi ZIP akan dikeluarkan ke folder baru bernama <b>' + FK.esc(en.name.replace(/\.zip$/i, '')) + '</b> di sini.</p>',
      buttons: [{ label: 'Batal', value: false }, { label: 'Ekstrak', value: true, className: 'btn-primary' }]
    }).then(function (yes) {
      if (!yes) return;
      FK.api('extract', { drive: state.drive, path: en.path }, 'POST')
        .then(function (data) { FK.toast('Diekstrak ke folder ' + data.folder + '.'); load(false); })
        .catch(function (err) { FK.toast(err.message, true); });
    });
  }

  /* Pemilih folder tujuan (pindah/salin ke…) */
  function pickFolder(title) {
    var cur = { drive: state.drive, path: state.path };
    return FK.modal({
      title: title, icon: 'folder', iconBlue: true, wide: false,
      bodyHtml: '<label class="field">Drive<select class="input" id="pfDrive">' +
        state.drives.map(function (d) { return '<option value="' + FK.esc(d.id) + '">' + FK.esc(d.label) + '</option>'; }).join('') +
        '</select></label><div class="folder-picker"><div class="fp-head" id="pfHead"></div><div class="fp-list" id="pfList"></div></div>' +
        '<p class="hint" style="margin-top:10px">Klik folder untuk masuk. Tujuan akhir adalah folder yang sedang terbuka di pemilih ini.</p>',
      buttons: [{ label: 'Batal', value: null }, { label: 'Pilih folder ini', value: true, className: 'btn-primary' }],
      onOpen: function (backdrop) {
        var driveSel = backdrop.querySelector('#pfDrive');
        driveSel.value = cur.drive;
        function renderPicker() {
          var label = (state.drives.find(function (d) { return d.id === cur.drive; }) || {}).label || '';
          backdrop.querySelector('#pfHead').innerHTML =
            (cur.path ? '<button class="icon-btn" id="pfUp" style="width:28px;height:28px">' + FK.uiIcon('back', 15) + '</button>' : '') +
            '<span>' + FK.esc(label) + (cur.path ? ' / ' + FK.esc(cur.path) : '') + '</span>';
          var up = backdrop.querySelector('#pfUp');
          if (up) up.addEventListener('click', function () { cur.path = parentPath(cur.path); renderPicker(); });
          FK.api('list', { drive: cur.drive, path: cur.path, hidden: 0 }).then(function (data) {
            var dirs = data.entries.filter(function (en) { return en.type === 'dir'; });
            backdrop.querySelector('#pfList').innerHTML = dirs.length ? dirs.map(function (en) {
              return '<button type="button" class="fp-item" data-path="' + FK.esc(en.path) + '">' +
                FK.uiIcon('folder', 17) + FK.esc(en.name) + '<span class="go">' + FK.uiIcon('chevron', 15) + '</span></button>';
            }).join('') : '<div class="fp-empty">Tidak ada subfolder di sini.</div>';
            backdrop.querySelectorAll('.fp-item').forEach(function (btn) {
              btn.addEventListener('click', function () { cur.path = btn.dataset.path; renderPicker(); });
            });
          }).catch(function (err) {
            backdrop.querySelector('#pfList').innerHTML = '<div class="fp-empty">' + FK.esc(err.message) + '</div>';
          });
        }
        driveSel.addEventListener('change', function () { cur.drive = driveSel.value; cur.path = ''; renderPicker(); });
        renderPicker();
        backdrop._cur = cur;
        FK._lastPicker = backdrop;
      }
    }).then(function (ok) {
      if (!ok) return null;
      return FK._lastPicker._cur;
    });
  }

  function moveCopyTo(entries, mode) {
    pickFolder(mode === 'move' ? 'Pindah ke folder…' : 'Salin ke folder…').then(function (dest) {
      if (!dest) return;
      FK.api('paste', { mode: mode, src_drive: state.drive, dst_drive: dest.drive, dst_path: dest.path,
        paths: entries.map(function (en) { return en.path; }) }, 'POST')
        .then(function (data) {
          FK.toast(data.done + ' item ' + (mode === 'move' ? 'dipindahkan' : 'disalin') + '.');
          (data.errors || []).forEach(function (e) { FK.toast(e, true); });
          load(false);
        })
        .catch(function (err) { FK.toast(err.message, true); });
    });
  }

  function openInEditorWorkspace(en) {
    var folder = en.type === 'dir' ? en.path : parentPath(en.path);
    location.href = 'editor.php?drive=' + encodeURIComponent(state.drive) + '&folder=' + encodeURIComponent(folder);
  }

  /* ---------- menu konteks ---------- */
  function hideContext() { els.ctx.classList.remove('show'); }
  function showContextMenu(x, y, en) {
    var sel = selectedEntries();
    var multi = sel.length > 1;
    var items = [];
    if (!multi) {
      items.push({ label: en.type === 'dir' ? 'Buka folder' : 'Buka', icon: en.type === 'dir' ? 'folder' : 'eye', fn: function () { openEntry(en); } });
      if (en.is_text) items.push({ label: 'Edit di text editor', icon: 'edit', fn: function () { editEntry(en); } });
      items.push({ label: 'Buka folder ini di text editor', icon: 'code', fn: function () { openInEditorWorkspace(en); } });
      items.push({ label: 'Buka terminal di sini', icon: 'terminal', fn: function () {
        location.href = 'terminal.php?drive=' + encodeURIComponent(state.drive) +
          '&path=' + encodeURIComponent(en.type === 'dir' ? en.path : parentPath(en.path));
      } });
      if (en.is_image || en.is_video || en.is_audio || en.ext === 'pdf') {
        items.push({ label: 'Pratinjau', icon: 'eye', fn: function () { previewEntry(en); } });
      }
      if (en.ext === 'zip') items.push({ label: 'Ekstrak di sini', icon: 'archive', fn: function () { extractEntry(en); } });
      items.push({ sep: true });
    }
    items.push({ label: multi ? 'Unduh ' + sel.length + ' item (ZIP)' : 'Unduh', icon: 'download', fn: function () { downloadEntries(sel); } });
    items.push({ label: 'Kompres ke ZIP', icon: 'archive', fn: function () { zipEntries(sel); } });
    items.push({ sep: true });
    items.push({ label: 'Salin', icon: 'copy', shortcut: 'Ctrl+C', fn: function () { setClipboard('copy', sel); } });
    items.push({ label: 'Potong', icon: 'scissors', shortcut: 'Ctrl+X', fn: function () { setClipboard('move', sel); } });
    items.push({ label: 'Salin ke folder…', icon: 'copy', fn: function () { moveCopyTo(sel, 'copy'); } });
    items.push({ label: 'Pindah ke folder…', icon: 'folder', fn: function () { moveCopyTo(sel, 'move'); } });
    if (!multi) items.push({ label: 'Rename', icon: 'edit', shortcut: 'F2', fn: function () { renameEntry(en); } });
    items.push({ sep: true });
    items.push({ label: multi ? 'Hapus ' + sel.length + ' item' : 'Hapus', icon: 'trash', danger: true, shortcut: 'Del',
      fn: function () { deleteEntries(sel); } });
    if (!multi) {
      items.push({ sep: true });
      items.push({ label: 'Properti', icon: 'info', fn: function () { propertiesEntry(en); } });
    }

    els.ctx.innerHTML = items.map(function (it, i) {
      if (it.sep) return '<div class="ctx-sep"></div>';
      return '<button class="ctx-item' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' +
        FK.uiIcon(it.icon, 16) + FK.esc(it.label) +
        (it.shortcut ? '<span class="shortcut">' + it.shortcut + '</span>' : '') + '</button>';
    }).join('');
    els.ctx.classList.add('show');
    var w = els.ctx.offsetWidth, h = els.ctx.offsetHeight;
    els.ctx.style.left = Math.min(x, innerWidth - w - 10) + 'px';
    els.ctx.style.top = Math.min(y, innerHeight - h - 10) + 'px';
    els.ctx.querySelectorAll('.ctx-item').forEach(function (btn) {
      btn.addEventListener('click', function () { hideContext(); items[Number(btn.dataset.i)].fn(); });
    });
  }
  document.addEventListener('click', function (ev) { if (!els.ctx.contains(ev.target)) hideContext(); });
  document.addEventListener('scroll', hideContext, true);

  /* Menu "Lainnya" di action bar */
  function showMoreMenu(btn) {
    var rect = btn.getBoundingClientRect();
    var sel = selectedEntries();
    var items = [
      { label: 'Buka folder ini di text editor', icon: 'code', fn: function () {
          location.href = 'editor.php?drive=' + encodeURIComponent(state.drive) + '&folder=' + encodeURIComponent(state.path);
        } },
      { label: 'Buka terminal di folder ini', icon: 'terminal', fn: function () {
          location.href = 'terminal.php?drive=' + encodeURIComponent(state.drive) +
            '&path=' + encodeURIComponent(state.path);
        } },
      { label: state.showHidden ? 'Sembunyikan file tersembunyi' : 'Tampilkan file tersembunyi', icon: 'eye',
        fn: function () { state.showHidden = !state.showHidden; load(false); } },
      { label: 'Pilih semua', icon: 'check', shortcut: 'Ctrl+A', fn: function () {
          state.selected = new Set(state.visible.map(function (en) { return en.path; })); render();
        } }
    ];
    if (sel.length) {
      items.push({ sep: true });
      items.push({ label: 'Kompres pilihan ke ZIP', icon: 'archive', fn: function () { zipEntries(sel); } });
      items.push({ label: 'Hapus pilihan', icon: 'trash', danger: true, fn: function () { deleteEntries(sel); } });
    }
    if (state.clipboard) {
      items.push({ sep: true });
      items.push({ label: 'Batalkan salin/potong', icon: 'x', fn: function () {
        state.clipboard = null; localStorage.removeItem('fk_clip'); renderSelection();
      } });
    }
    els.ctx.innerHTML = items.map(function (it, i) {
      if (it.sep) return '<div class="ctx-sep"></div>';
      return '<button class="ctx-item' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' +
        FK.uiIcon(it.icon, 16) + FK.esc(it.label) +
        (it.shortcut ? '<span class="shortcut">' + it.shortcut + '</span>' : '') + '</button>';
    }).join('');
    els.ctx.classList.add('show');
    els.ctx.style.left = Math.min(rect.left, innerWidth - els.ctx.offsetWidth - 10) + 'px';
    els.ctx.style.top = (rect.bottom + 6) + 'px';
    els.ctx.querySelectorAll('.ctx-item').forEach(function (b) {
      b.addEventListener('click', function () { hideContext(); items[Number(b.dataset.i)].fn(); });
    });
  }

  /* ---------- unggah ---------- */
  function uploadFiles(fileList) {
    var files = Array.from(fileList || []);
    if (!files.length) return;
    var form = new FormData();
    files.forEach(function (f) { form.append('files[]', f); });
    form.append('drive', state.drive);
    form.append('path', state.path);
    var box = $('#uploadProgress'), fill = $('#upFill'), pct = $('#upPercent'), meta = $('#upMeta');
    box.classList.add('show');
    meta.textContent = files.length + ' file ke ' + driveLabel() + (state.path ? ' / ' + state.path : '');
    var xhr = new XMLHttpRequest();
    xhr.open('POST', 'api.php?action=upload');
    xhr.setRequestHeader('X-CSRF-Token', FK.csrf);
    xhr.upload.addEventListener('progress', function (ev) {
      if (!ev.lengthComputable) return;
      var p = Math.round(ev.loaded / ev.total * 100);
      fill.style.width = p + '%'; pct.textContent = p + '%';
    });
    xhr.addEventListener('load', function () {
      box.classList.remove('show'); fill.style.width = '0';
      var data;
      try { data = JSON.parse(xhr.responseText); } catch (e) { data = { ok: false, error: 'Respons server tidak valid.' }; }
      if (data.ok) {
        FK.toast(data.saved.length + ' file terunggah' + (data.errors && data.errors.length ? ', sebagian gagal.' : '.'));
        (data.errors || []).forEach(function (e) { FK.toast(e, true); });
        load(false);
      } else FK.toast(data.error || 'Unggah gagal.', true);
    });
    xhr.addEventListener('error', function () {
      box.classList.remove('show');
      FK.toast('Unggah gagal: koneksi terputus.', true);
    });
    xhr.send(form);
  }

  /* ---------- event global ---------- */
  function bind() {
    var onDrive = function (value) {
      state.drive = value;
      els.drive.value = value; els.driveMobile.value = value;
      navigate('');
    };
    els.drive.addEventListener('change', function () { onDrive(els.drive.value); });
    els.driveMobile.addEventListener('change', function () { onDrive(els.driveMobile.value); });
    $('#btnUp').addEventListener('click', function () {
      if (state.searching) { state.searching = false; els.search.value = ''; load(false); }
      else navigate(parentPath(state.path));
    });
    $('#btnRefresh').addEventListener('click', function () { load(false); });
    $('#btnView').addEventListener('click', function () {
      state.view = state.view === 'list' ? 'grid' : 'list';
      localStorage.setItem('fk_view', state.view);
      $('#btnView').innerHTML = FK.uiIcon(state.view === 'list' ? 'grid' : 'list', 18);
      render();
    });
    $('#btnView').innerHTML = FK.uiIcon(state.view === 'list' ? 'grid' : 'list', 18);

    var searchTimer;
    els.search.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { doSearch(els.search.value); }, 350);
    });

    $('#btnUpload').addEventListener('click', function () { $('#fileInput').click(); });
    $('#fileInput').addEventListener('change', function (ev) {
      uploadFiles(ev.target.files);
      ev.target.value = '';
    });
    $('#btnNewFolder').addEventListener('click', function () {
      FK.promptText({ title: 'Folder baru', label: 'Nama folder', placeholder: 'nama-folder', confirmLabel: 'Buat folder', icon: 'folder' })
        .then(function (name) {
          if (!name) return;
          FK.api('mkdir', { drive: state.drive, path: state.path, name: name }, 'POST')
            .then(function () { FK.toast('Folder ' + name + ' dibuat.'); load(false); })
            .catch(function (err) { FK.toast(err.message, true); });
        });
    });
    $('#btnNewFile').addEventListener('click', function () {
      FK.promptText({ title: 'File baru', label: 'Nama file', placeholder: 'contoh.php', confirmLabel: 'Buat & edit', icon: 'file',
        hint: 'File dibuat kosong lalu langsung dibuka di text editor.' })
        .then(function (name) {
          if (!name) return;
          FK.api('create', { drive: state.drive, path: state.path, name: name }, 'POST')
            .then(function (data) {
              location.href = 'editor.php?drive=' + encodeURIComponent(state.drive) + '&file=' + encodeURIComponent(data.path);
            })
            .catch(function (err) { FK.toast(err.message, true); });
        });
    });
    els.paste.addEventListener('click', pasteClipboard);
    $('#btnMore').addEventListener('click', function (ev) { ev.stopPropagation(); showMoreMenu(ev.currentTarget); });

    /* drag & drop unggah */
    var overlay = $('#dropOverlay'), dragCount = 0;
    els.area.addEventListener('dragenter', function (ev) {
      ev.preventDefault(); dragCount++; overlay.classList.add('show');
    });
    els.area.addEventListener('dragleave', function () {
      if (--dragCount <= 0) { dragCount = 0; overlay.classList.remove('show'); }
    });
    els.area.addEventListener('dragover', function (ev) { ev.preventDefault(); });
    els.area.addEventListener('drop', function (ev) {
      ev.preventDefault(); dragCount = 0; overlay.classList.remove('show');
      uploadFiles(ev.dataTransfer.files);
    });

    document.addEventListener('keydown', function (ev) {
      var tag = (document.activeElement || {}).tagName;
      if (/INPUT|TEXTAREA|SELECT/.test(tag || '')) return;
      var sel = selectedEntries();
      if (ev.key === 'Delete' && sel.length) { ev.preventDefault(); deleteEntries(sel); }
      else if (ev.key === 'F2' && sel.length === 1) { ev.preventDefault(); renameEntry(sel[0]); }
      else if (ev.key === 'Enter' && sel.length === 1) { ev.preventDefault(); openEntry(sel[0]); }
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') {
        ev.preventDefault();
        state.selected = new Set(state.visible.map(function (en) { return en.path; }));
        render();
      }
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'c' && sel.length) setClipboard('copy', sel);
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'x' && sel.length) setClipboard('move', sel);
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v' && state.clipboard) pasteClipboard();
      else if (ev.key === 'Escape') { state.selected.clear(); render(); hideContext(); }
    });

    window.addEventListener('popstate', function (ev) {
      if (ev.state) {
        state.drive = ev.state.drive; state.path = ev.state.path;
        els.drive.value = state.drive; els.driveMobile.value = state.drive;
        state.searching = false; els.search.value = '';
        load(false);
      }
    });
  }

  bind();
  loadDrives().then(function () { load(false); })
    .catch(function (err) { FK.toast(err.message, true); });
})();
