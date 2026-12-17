/* FileKuy — helper bersama: API, toast, modal, format. */
(function () {
  'use strict';
  var FK = window.FK = window.FK || {};
  var csrf = (document.querySelector('meta[name=csrf]') || {}).content || '';

  FK.api = function (action, params, method) {
    method = method || 'GET';
    var url = 'api.php?action=' + encodeURIComponent(action);
    var opts = { method: method, headers: {}, credentials: 'same-origin' };
    if (method === 'GET') {
      var qs = new URLSearchParams(params || {}).toString();
      if (qs) url += '&' + qs;
    } else {
      opts.headers['Content-Type'] = 'application/json';
      opts.headers['X-CSRF-Token'] = csrf;
      opts.body = JSON.stringify(params || {});
    }
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'Respons server tidak valid.' }; })
        .then(function (data) {
          if (res.status === 401) { location.href = 'login.php'; throw new Error('Belum login.'); }
          if (!data.ok) {
            var err = new Error(data.error || 'Terjadi kesalahan.');
            err.data = data; err.status = res.status;
            throw err;
          }
          return data;
        });
    });
  };
  FK.csrf = csrf;

  FK.humanSize = function (bytes) {
    if (bytes == null) return '—';
    if (bytes < 1024) return bytes + ' B';
    var units = ['KB', 'MB', 'GB', 'TB'], v = bytes / 1024;
    for (var i = 0; i < units.length; i++) {
      if (v < 1024) return (Math.round(v * 10) / 10).toString().replace('.', ',') + ' ' + units[i];
      v /= 1024;
    }
    return v.toFixed(1) + ' PB';
  };

  FK.formatDate = function (mtime) {
    if (!mtime) return '—';
    var d = new Date(mtime * 1000);
    var bulan = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getDate() + ' ' + bulan[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad(d.getHours()) + '.' + pad(d.getMinutes());
  };

  FK.toast = function (message, isError) {
    var wrap = document.querySelector('.toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; document.body.appendChild(wrap); }
    var el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.innerHTML = FK.uiIcon(isError ? 'alert' : 'check', 16) + '<span>' + FK.esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .25s ease'; }, 3400);
    setTimeout(function () { el.remove(); }, 3750);
  };

  /* Modal generik. Mengembalikan Promise; resolve nilai dari tombol / null bila batal. */
  FK.modal = function (opts) {
    return new Promise(function (resolve) {
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop show';
      var buttons = (opts.buttons || [{ label: 'Tutup', value: null }]).map(function (b, i) {
        return '<button type="button" class="btn ' + (b.className || '') + '" data-i="' + i + '">' + FK.esc(b.label) + '</button>';
      }).join('');
      backdrop.innerHTML =
        '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + FK.esc(opts.title || '') + '">' +
          '<div class="modal-head">' +
            (opts.icon ? '<div class="modal-icon' + (opts.iconBlue ? ' blue' : '') + '">' + FK.uiIcon(opts.icon, 20) + '</div>' : '') +
            '<h2>' + FK.esc(opts.title || '') + '</h2>' +
            '<button type="button" class="icon-btn" data-close aria-label="Tutup">' + FK.uiIcon('x', 18) + '</button>' +
          '</div>' +
          '<div class="modal-body">' + (opts.bodyHtml || '') + '</div>' +
          '<div class="modal-foot">' + buttons + '</div>' +
        '</div>';
      document.body.appendChild(backdrop);

      var done = false;
      function finish(value) {
        if (done) return; done = true;
        document.removeEventListener('keydown', onKey, true);
        backdrop.remove();
        resolve(value);
      }
      function onKey(ev) {
        if (ev.key === 'Escape') { ev.stopPropagation(); finish(null); }
        if (ev.key === 'Enter' && opts.enterValue !== undefined && !/TEXTAREA/.test(document.activeElement.tagName)) {
          ev.preventDefault(); finish(opts.enterValue);
        }
      }
      document.addEventListener('keydown', onKey, true);
      backdrop.addEventListener('mousedown', function (ev) { if (ev.target === backdrop) finish(null); });
      backdrop.querySelector('[data-close]').addEventListener('click', function () { finish(null); });
      backdrop.querySelectorAll('.modal-foot .btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var b = (opts.buttons || [])[Number(btn.dataset.i)];
          finish(b ? b.value : null);
        });
      });
      var focusEl = backdrop.querySelector('[data-autofocus]') || backdrop.querySelector('.modal-foot .btn-primary, .modal-foot .btn-danger, .modal-foot .btn');
      if (focusEl) setTimeout(function () { focusEl.focus(); if (focusEl.select) focusEl.select(); }, 30);
      if (opts.onOpen) opts.onOpen(backdrop, finish);
    });
  };

  /* Alert konfirmasi hapus — daftar item, peringatan permanen, tombol merah. */
  FK.confirmDelete = function (entries) {
    var names = entries.slice(0, 8).map(function (en) {
      return '<div>' + FK.esc(en.name) + (en.type === 'dir' ? ' <span class="hint">(folder beserta isinya)</span>' : '') + '</div>';
    }).join('');
    if (entries.length > 8) names += '<div class="hint">…dan ' + (entries.length - 8) + ' item lainnya</div>';
    var judul = entries.length === 1
      ? 'Hapus "' + entries[0].name + '"?'
      : 'Hapus ' + entries.length + ' item?';
    return FK.modal({
      title: judul, icon: 'trash',
      bodyHtml: '<div class="delete-list">' + names + '</div>' +
        '<p>Item yang dihapus <b>tidak masuk Recycle Bin / Trash</b> dan tidak bisa dikembalikan.</p>',
      buttons: [
        { label: 'Batal', value: false },
        { label: 'Ya, hapus permanen', value: true, className: 'btn-danger' }
      ]
    });
  };

  /* Modal satu input teks (buat file/folder, rename, nama zip). */
  FK.promptText = function (opts) {
    return FK.modal({
      title: opts.title, icon: opts.icon || 'edit', iconBlue: true, enterValue: true,
      bodyHtml: '<label class="field">' + FK.esc(opts.label || 'Nama') +
        '<input class="input" data-autofocus data-prompt-input value="' + FK.esc(opts.value || '') + '" placeholder="' + FK.esc(opts.placeholder || '') + '" autocomplete="off" spellcheck="false">' +
        (opts.hint ? '<span class="hint">' + FK.esc(opts.hint) + '</span>' : '') + '</label>',
      buttons: [
        { label: 'Batal', value: null },
        { label: opts.confirmLabel || 'Simpan', value: true, className: 'btn-primary' }
      ],
      onOpen: function (backdrop, finish) {
        backdrop._getValue = function () { return backdrop.querySelector('[data-prompt-input]').value.trim(); };
        FK._lastPrompt = backdrop;
      }
    }).then(function (ok) {
      if (!ok) return null;
      var val = FK._lastPrompt ? FK._lastPrompt._getValue() : '';
      return val || null;
    });
  };
})();
