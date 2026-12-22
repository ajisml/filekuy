/* FileKuy — halaman Pembaruan: cek GitHub, update, upload ZIP, restore backup. */
(function () {
  'use strict';
  var FK = window.FK;
  var $ = function (s) { return document.querySelector(s); };
  var latest = null;
  var busy = false;

  function setStatus(text, cls) {
    var el = $('#updateStatus');
    el.textContent = text;
    el.className = 'update-status' + (cls ? ' ' + cls : '');
  }

  function check(force) {
    $('#btnCheck').disabled = true;
    setStatus('Memeriksa GitHub…');
    return FK.api('update_check', force ? { force: 1 } : {}).then(function (data) {
      latest = data;
      $('#latestVersion').textContent = 'v' + data.latest;
      var box = $('#releaseBox');
      if (data.notes || data.release_name) {
        box.hidden = false;
        var when = data.published_at ? new Date(data.published_at).toLocaleDateString('id-ID',
          { day: 'numeric', month: 'long', year: 'numeric' }) : '';
        $('#releaseMeta').innerHTML =
          FK.esc(data.release_name) + (when ? ' · ' + FK.esc(when) : '') +
          (data.asset ? ' · ' + FK.esc(data.asset.name) + ' (' + FK.humanSize(data.asset.size) + ')' : '') +
          (data.release_url ? ' · <a href="' + FK.esc(data.release_url) + '" target="_blank" rel="noopener">lihat di GitHub</a>' : '');
        $('#releaseNotes').textContent = data.notes || '(tidak ada catatan rilis)';
      }
      if (data.update_available) {
        setStatus('Ada versi baru v' + data.latest + ' — siap dipasang.', 'avail');
        $('#btnUpdate').disabled = !data.asset;
        if (!data.asset) setStatus('Versi baru ada, tapi release-nya tidak menyediakan file ZIP.', 'error');
      } else {
        setStatus('Sudah versi terbaru. Tidak ada update.', 'ok');
        $('#btnUpdate').disabled = true;
      }
    }).catch(function (err) {
      $('#latestVersion').textContent = '?';
      setStatus('Gagal memeriksa: ' + err.message, 'error');
    }).then(function () {
      $('#btnCheck').disabled = false;
    });
  }

  function confirmDialog(title, bodyHtml, confirmLabel) {
    return FK.modal({
      title: title, icon: 'refresh', iconBlue: true,
      bodyHtml: bodyHtml,
      buttons: [
        { label: 'Batal', value: null },
        { label: confirmLabel, value: true, className: 'btn-primary' }
      ]
    });
  }

  function showResult(data) {
    var to = data.to_version ? 'v' + data.to_version : 'versi baru';
    return FK.modal({
      title: 'Update berhasil', icon: 'check', iconBlue: true,
      bodyHtml: '<p>FileKuy sekarang <strong>' + FK.esc(to) + '</strong> ' +
        '(' + data.files_copied + ' file dipasang dari ' + FK.esc(data.source) + ').</p>' +
        '<p>Backup versi sebelumnya: <code>' + FK.esc(data.backup) + '</code></p>' +
        '<p>Halaman akan dimuat ulang. Kalau tampilan masih versi lama, tekan Ctrl+F5.</p>',
      buttons: [{ label: 'Muat ulang sekarang', value: true, className: 'btn-primary' }]
    }).then(function () { location.reload(); });
  }

  function doUpdate() {
    if (busy || !latest) return;
    confirmDialog('Update ke v' + latest.latest + '?',
      '<p>FileKuy akan mengunduh <code>' + FK.esc(latest.asset.name) + '</code> dari GitHub ' +
      '<strong>' + FK.esc(latest.repo) + '</strong>, memverifikasi checksum-nya, membuat backup ' +
      'versi sekarang, lalu memasangnya.</p>' +
      '<p>File <code>.env</code> dan folder <code>storage/</code> tidak ditimpa. ' +
      'Jangan tutup halaman ini selama proses berjalan.</p>',
      'Ya, update sekarang').then(function (ok) {
      if (!ok) return;
      busy = true;
      $('#btnUpdate').disabled = true;
      setStatus('Mengunduh & memasang update… jangan tutup halaman ini.');
      FK.api('update_apply', {}, 'POST').then(showResult).catch(function (err) {
        setStatus('Update gagal: ' + err.message, 'error');
        FK.toast('Update gagal: ' + err.message, true);
      }).then(function () {
        busy = false;
        loadBackups();
      });
    });
  }

  /* ---- upload ZIP manual ---- */
  var zipInput = $('#zipInput');
  $('#btnPickZip').addEventListener('click', function () { zipInput.click(); });
  zipInput.addEventListener('change', function () {
    var file = zipInput.files[0];
    $('#zipName').textContent = file ? file.name + ' (' + FK.humanSize(file.size) + ')' : 'Belum ada file dipilih.';
    $('#btnUploadZip').disabled = !file;
  });
  $('#btnUploadZip').addEventListener('click', function () {
    var file = zipInput.files[0];
    if (!file || busy) return;
    confirmDialog('Pasang ZIP ini?',
      '<p>Isi <code>' + FK.esc(file.name) + '</code> akan dipasang menimpa FileKuy sekarang. ' +
      'Backup dibuat dulu; <code>.env</code> dan <code>storage/</code> tidak ditimpa.</p>',
      'Ya, pasang').then(function (ok) {
      if (!ok) return;
      busy = true;
      $('#btnUploadZip').disabled = true;
      setStatus('Memasang ZIP… jangan tutup halaman ini.');
      var form = new FormData();
      form.append('package', file);
      fetch('api.php?action=update_upload', {
        method: 'POST',
        headers: { 'X-CSRF-Token': FK.csrf },
        body: form,
        credentials: 'same-origin'
      }).then(function (res) { return res.json(); }).then(function (data) {
        if (!data.ok) throw new Error(data.error || 'Gagal memasang ZIP.');
        return showResult(data);
      }).catch(function (err) {
        setStatus('Pasang ZIP gagal: ' + err.message, 'error');
        FK.toast('Pasang ZIP gagal: ' + err.message, true);
      }).then(function () {
        busy = false;
        $('#btnUploadZip').disabled = false;
        loadBackups();
      });
    });
  });

  /* ---- backup & restore ---- */
  function loadBackups() {
    FK.api('update_backups').then(function (data) {
      var wrap = $('#backupList');
      if (!data.backups.length) {
        wrap.innerHTML = '<p class="card-text">Belum ada backup. Backup pertama dibuat otomatis saat update.</p>';
        return;
      }
      wrap.innerHTML = '';
      data.backups.forEach(function (b) {
        var row = document.createElement('div');
        row.className = 'backup-row';
        row.innerHTML =
          '<div><div class="backup-name">' + FK.esc(b.name) + '</div>' +
          '<div class="backup-meta">' + FK.humanSize(b.size) + ' · ' +
          FK.esc(FK.formatDate(b.mtime)) + '</div></div><span class="spacer"></span>';
        var btn = document.createElement('button');
        btn.className = 'btn btn-sm';
        btn.textContent = 'Kembalikan versi ini';
        btn.addEventListener('click', function () { restore(b.name); });
        row.appendChild(btn);
        wrap.appendChild(row);
      });
    }).catch(function (err) {
      $('#backupList').innerHTML = '<p class="card-text">Gagal memuat backup: ' + FK.esc(err.message) + '</p>';
    });
  }

  function restore(name) {
    if (busy) return;
    confirmDialog('Kembalikan backup?',
      '<p>FileKuy akan dikembalikan ke isi <code>' + FK.esc(name) + '</code>. ' +
      'Versi sekarang di-backup dulu; <code>.env</code> dan <code>storage/</code> tetap yang sekarang.</p>',
      'Ya, kembalikan').then(function (ok) {
      if (!ok) return;
      busy = true;
      setStatus('Mengembalikan backup… jangan tutup halaman ini.');
      FK.api('update_restore', { name: name }, 'POST').then(showResult).catch(function (err) {
        setStatus('Restore gagal: ' + err.message, 'error');
        FK.toast('Restore gagal: ' + err.message, true);
      }).then(function () {
        busy = false;
        loadBackups();
      });
    });
  }

  $('#btnCheck').addEventListener('click', function () { check(true); });
  $('#btnUpdate').addEventListener('click', doUpdate);
  check(false);
  loadBackups();
})();
