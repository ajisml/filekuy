/* FileKuy — terminal web seperti CMD, plus mode MySQL & PHP interaktif. */
(function () {
  'use strict';
  var FK = window.FK;
  var CFG = window.FK_TERMINAL || {};
  var $ = function (s) { return document.querySelector(s); };
  var screen = $('#termScreen');
  if (!screen) return; // terminal dimatikan
  var output = $('#termOutput');
  var input = $('#termInput');
  var promptEl = $('#termPrompt');
  var statusEl = $('#termStatus');
  var exitEl = $('#termExit');

  var info = null;
  var cwd = '';
  var mode = 'shell';           // shell | mysql | php
  var mysqlArgs = '-u root';
  var mysqlDb = '';
  var mysqlBuffer = '';
  var running = null;           // {runId, controller}
  var history = [];
  try { history = JSON.parse(localStorage.getItem('fk_term_history') || '[]'); } catch (e) { history = []; }
  var histIndex = history.length;
  var histDraft = '';

  var COMMANDS = ['php', 'mysql', 'mysqldump', 'composer', 'git', 'node', 'npm', 'python', 'pip',
    'dir', 'ls', 'cd', 'cls', 'clear', 'echo', 'type', 'cat', 'mkdir', 'rmdir', 'del', 'rm', 'copy', 'cp',
    'move', 'mv', 'ren', 'rename', 'ping', 'ipconfig', 'ifconfig', 'tasklist', 'ps', 'where', 'which',
    'set', 'help', 'exit', 'devstack', 'curl', 'tar', 'zip', 'unzip'];

  function promptText() {
    if (mode === 'mysql') return mysqlBuffer ? '    ->' : 'mysql>';
    if (mode === 'php') return 'php >';
    var suffix = info && info.os === 'Windows' ? '>' : ' $';
    return (cwd || '~') + suffix;
  }
  function renderPrompt() {
    promptEl.textContent = promptText();
    promptEl.className = 'term-prompt' + (mode !== 'shell' ? ' ' + mode : '');
    promptEl.title = cwd;
    $('#termCwdLabel').textContent = cwd;
    $('#termCwdLabel').title = cwd;
    var chip = $('#termModeChip');
    if (mode === 'mysql') { chip.hidden = false; chip.textContent = 'mode MySQL' + (mysqlDb ? ' · db: ' + mysqlDb : ''); }
    else if (mode === 'php') { chip.hidden = false; chip.textContent = 'mode PHP'; }
    else chip.hidden = true;
  }

  function scrollDown() { screen.scrollTop = screen.scrollHeight; }
  function print(text, cls) {
    if (!text) return;
    var span = document.createElement('span');
    if (cls) span.className = cls;
    span.textContent = text;
    output.appendChild(span);
    scrollDown();
  }
  function printLine(text, cls) { print((text || '') + '\n', cls); }
  function echoCommand(cmd) {
    var line = document.createElement('div');
    line.className = 'cmd-line';
    var p = document.createElement('span');
    p.className = 'prompt-text';
    p.textContent = promptText() + ' ';
    line.appendChild(p);
    line.appendChild(document.createTextNode(cmd));
    output.appendChild(line);
    scrollDown();
  }

  function shellQuote(s) {
    if (info && info.os === 'Windows') return '"' + s.replace(/"/g, '\\"') + '"';
    return "'" + s.replace(/'/g, "'\\''") + "'";
  }

  /* ---------- jalankan perintah shell (streaming) ---------- */
  function runShell(command, opts) {
    opts = opts || {};
    var runId = 'run-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    var controller = new AbortController();
    running = { runId: runId, controller: controller };
    input.disabled = true;
    $('#btnTermStop').disabled = false;
    statusEl.innerHTML = '<span class="term-running">Menjalankan…</span> ' + FK.esc(command.slice(0, 80));
    exitEl.textContent = '';

    return fetch('api.php?action=terminal_run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': FK.csrf },
      body: JSON.stringify({
        command: command, run_id: runId,
        timeout: Number($('#termTimeout').value || 120)
      }),
      signal: controller.signal,
      credentials: 'same-origin'
    }).then(function (res) {
      if (!res.ok || !res.body) {
        return res.text().then(function (t) {
          var msg = t;
          try { msg = JSON.parse(t).error || t; } catch (e) { /* biarkan */ }
          printLine(msg, 'error-line');
          return { code: 1 };
        });
      }
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var result = { code: 0 };
      function handleLine(line) {
        if (!line.trim()) return;
        var row;
        try { row = JSON.parse(line); } catch (e) { print(line + '\n'); return; }
        if (row.type === 'out') print(row.data);
        else if (row.type === 'clear') output.innerHTML = '';
        else if (row.type === 'exit') {
          result.code = row.code;
          if (row.cwd) cwd = row.cwd;
        }
      }
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) {
            if (buffer) handleLine(buffer);
            return result;
          }
          buffer += decoder.decode(chunk.value, { stream: true });
          var lines = buffer.split('\n');
          buffer = lines.pop();
          lines.forEach(handleLine);
          return pump();
        });
      }
      return pump();
    }).catch(function (err) {
      if (err.name === 'AbortError') {
        printLine('^C — perintah dihentikan.', 'muted-line');
        return { code: 130 };
      }
      printLine('Gagal menghubungi server: ' + err.message, 'error-line');
      return { code: 1 };
    }).then(function (result) {
      running = null;
      input.disabled = false;
      $('#btnTermStop').disabled = true;
      statusEl.textContent = 'Siap.';
      exitEl.textContent = result.code ? 'exit code ' + result.code : '';
      renderPrompt();
      input.focus();
      scrollDown();
      return result;
    });
  }

  function stopRunning() {
    if (!running) return;
    var runId = running.runId;
    FK.api('terminal_kill', { run_id: runId }, 'POST').catch(function () {});
    running.controller.abort();
  }

  /* ---------- mode MySQL ---------- */
  function enterMysql(args) {
    mysqlArgs = args || '-u root';
    mysqlDb = '';
    mysqlBuffer = '';
    mode = 'mysql';
    printLine('Mode MySQL FileKuy — ketik query SQL, akhiri dengan ;  ·  exit untuk keluar, help untuk bantuan.', 'muted-line');
    renderPrompt();
    /* buktikan koneksinya langsung */
    return runShell('mysql ' + mysqlArgs + ' -t -e ' + shellQuote('SELECT VERSION() AS versi, DATABASE() AS db;'))
      .then(function (r) {
        if (r.code !== 0) {
          printLine('Koneksi MySQL gagal — periksa user/password dan pastikan MySQL jalan (devstack start). Keluar dari mode MySQL.', 'error-line');
          mode = 'shell';
          renderPrompt();
        }
      });
  }

  function runMysqlLine(line) {
    var trimmed = line.trim();
    var lower = trimmed.toLowerCase().replace(/;$/, '');
    if (!mysqlBuffer && ['exit', 'quit', '\\q'].indexOf(lower) >= 0) {
      printLine('Bye', 'muted-line');
      mode = 'shell'; mysqlDb = '';
      renderPrompt();
      return Promise.resolve();
    }
    if (!mysqlBuffer && lower === 'help') {
      printLine([
        'Contoh query:',
        '  SHOW DATABASES;',
        '  USE nama_db;',
        '  SHOW TABLES;',
        '  SELECT * FROM tabel LIMIT 10;',
        '  DESCRIBE tabel;',
        'Query boleh beberapa baris — dijalankan setelah tanda ;',
        'exit / quit untuk kembali ke shell.'
      ].join('\n'), 'muted-line');
      return Promise.resolve();
    }
    if (!mysqlBuffer && (lower === 'cls' || lower === 'clear')) {
      output.innerHTML = '';
      return Promise.resolve();
    }
    mysqlBuffer += (mysqlBuffer ? '\n' : '') + line;
    if (!/;\s*$/.test(trimmed) && !/\\G\s*$/.test(trimmed)) {
      renderPrompt(); // prompt lanjutan ->
      return Promise.resolve();
    }
    var sql = mysqlBuffer;
    mysqlBuffer = '';
    renderPrompt();
    var useMatch = sql.match(/^\s*USE\s+`?([\w$-]+)`?\s*;?\s*$/i);
    var fullSql = (mysqlDb && !useMatch ? 'USE `' + mysqlDb + '`; ' : '') + sql;
    return runShell('mysql ' + mysqlArgs + ' -t --default-character-set=utf8mb4 -e ' + shellQuote(fullSql))
      .then(function (r) {
        if (r.code === 0 && useMatch) {
          mysqlDb = useMatch[1];
          printLine('Database changed', 'ok-line');
          renderPrompt();
        }
      });
  }

  /* ---------- mode PHP ---------- */
  function enterPhp() {
    mode = 'php';
    printLine('Mode PHP FileKuy — ketik kode PHP per baris, exit untuk keluar. Variabel tidak bertahan antar baris.', 'muted-line');
    renderPrompt();
    return Promise.resolve();
  }
  function runPhpLine(line) {
    var code = line.trim().replace(/^<\?php\s*/, '');
    var lower = code.toLowerCase().replace(/;$/, '');
    if (['exit', 'quit'].indexOf(lower) >= 0) {
      mode = 'shell';
      renderPrompt();
      return Promise.resolve();
    }
    if (!code) return Promise.resolve();
    var toRun = code;
    if (!/;\s*$/.test(code) && !/^(echo|print|var_dump|print_r|if|for|foreach|while|function|class)\b/.test(code)) {
      toRun = 'var_dump(' + code + ');';
    } else if (!/;\s*$/.test(code)) {
      toRun = code + ';';
    }
    return runShell('php -r ' + shellQuote(toRun));
  }

  /* ---------- proses satu baris input ---------- */
  function submitLine(raw) {
    var cmd = raw.trim();
    echoCommand(raw);
    if (cmd) {
      if (history[history.length - 1] !== raw) history.push(raw);
      history = history.slice(-200);
      localStorage.setItem('fk_term_history', JSON.stringify(history));
    }
    histIndex = history.length;
    histDraft = '';
    if (!cmd) return Promise.resolve();

    if (mode === 'mysql') return runMysqlLine(raw);
    if (mode === 'php') return runPhpLine(raw);

    /* masuk mode interaktif? */
    var mysqlMatch = cmd.match(/^mysql(?:\.exe)?\s*(.*)$/i);
    if (mysqlMatch && !/\s(-e|--execute|--version|-V|--help)/i.test(cmd) && cmd.indexOf('<') < 0) {
      var args = (mysqlMatch[1] || '').trim();
      if (/(^|\s)(-p|--password)$/.test(args) || /(^|\s)-p$/.test(args)) {
        return askPassword().then(function (pass) {
          if (pass === null) { printLine('Dibatalkan.', 'muted-line'); return; }
          args = args.replace(/(-p|--password)$/, '').trim() + ' -p' + pass;
          return enterMysql(args || '-u root');
        });
      }
      return enterMysql(args || '-u root');
    }
    if (/^php(?:\.exe)?\s+-a\s*$/i.test(cmd)) return enterPhp();

    return runShell(cmd);
  }

  function askPassword() {
    return FK.modal({
      title: 'Password MySQL', icon: 'lock', iconBlue: true, enterValue: true,
      bodyHtml: '<label class="field">Password<input class="input" type="password" data-autofocus id="mysqlPass" autocomplete="off"></label>',
      buttons: [{ label: 'Batal', value: null }, { label: 'Masuk', value: true, className: 'btn-primary' }],
      onOpen: function (backdrop) { FK._lastPass = backdrop; }
    }).then(function (ok) {
      if (!ok) return null;
      return FK._lastPass.querySelector('#mysqlPass').value;
    });
  }

  /* ---------- keyboard ---------- */
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      var value = input.value;
      input.value = '';
      submitLine(value);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (histIndex === history.length) histDraft = input.value;
      if (histIndex > 0) { histIndex--; input.value = history[histIndex] || ''; }
      requestAnimationFrame(function () { input.setSelectionRange(input.value.length, input.value.length); });
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (histIndex < history.length) {
        histIndex++;
        input.value = histIndex === history.length ? histDraft : history[histIndex];
      }
    } else if (ev.key === 'Tab') {
      ev.preventDefault();
      completeInput();
    } else if (ev.ctrlKey && ev.key.toLowerCase() === 'c') {
      ev.preventDefault();
      if (running) stopRunning();
      else { echoCommand(input.value + '^C'); input.value = ''; }
    } else if (ev.ctrlKey && ev.key.toLowerCase() === 'l') {
      ev.preventDefault();
      output.innerHTML = '';
    } else if (ev.ctrlKey && ev.key.toLowerCase() === 'u') {
      ev.preventDefault();
      input.value = '';
    }
  });

  function completeInput() {
    var value = input.value;
    var cursor = input.selectionStart || value.length;
    var before = value.slice(0, cursor);
    var wordMatch = before.match(/[\w.\-\\\/:~]+$/);
    var word = wordMatch ? wordMatch[0] : '';
    var isFirstWord = before.slice(0, before.length - word.length).trim() === '';

    function apply(matches) {
      if (!matches.length) return;
      if (matches.length === 1) {
        input.value = before.slice(0, before.length - word.length) + matches[0] + value.slice(cursor);
        var pos = before.length - word.length + matches[0].length;
        input.setSelectionRange(pos, pos);
        return;
      }
      /* awalan bersama terpanjang */
      var common = matches[0];
      matches.forEach(function (m) {
        while (m.indexOf(common) !== 0) common = common.slice(0, -1);
      });
      if (common.length > word.length) {
        input.value = before.slice(0, before.length - word.length) + common + value.slice(cursor);
        var p2 = before.length - word.length + common.length;
        input.setSelectionRange(p2, p2);
      }
      echoCommand(value);
      printLine(matches.join('   '), 'muted-line');
    }

    if (isFirstWord && word.indexOf('/') < 0 && word.indexOf('\\') < 0) {
      apply(COMMANDS.filter(function (c) { return c.indexOf(word.toLowerCase()) === 0; })
        .map(function (c) { return c + ' '; }));
      return;
    }
    FK.api('terminal_complete', { prefix: word }).then(function (data) {
      apply(data.matches);
    }).catch(function () {});
  }

  screen.addEventListener('click', function () {
    if (!window.getSelection().toString()) input.focus();
  });
  $('#btnTermClear').addEventListener('click', function () { output.innerHTML = ''; input.focus(); });
  $('#btnTermStop').addEventListener('click', stopRunning);
  document.querySelectorAll('.quick-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (running) return;
      if (mode !== 'shell') { mode = 'shell'; mysqlBuffer = ''; renderPrompt(); }
      input.value = '';
      submitLine(btn.dataset.cmd);
    });
  });
  window.addEventListener('pagehide', function () {
    if (running) {
      fetch('api.php?action=terminal_kill', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': FK.csrf },
        body: JSON.stringify({ run_id: running.runId })
      }).catch(function () {});
    }
  });

  /* ---------- mulai ---------- */
  var infoParams = CFG.drive ? { drive: CFG.drive, path: CFG.path || '' } : {};
  FK.api('terminal_info', infoParams).then(function (data) {
    info = data;
    cwd = data.cwd || '';
    var timeoutSel = $('#termTimeout');
    var wanted = String(data.timeout || 120);
    if ([].some.call(timeoutSel.options, function (o) { return o.value === wanted; })) timeoutSel.value = wanted;

    var meta = [];
    meta.push(FK.esc(data.os) + ' · ' + FK.esc(data.shell));
    meta.push(data.php
      ? '<span class="ok">php</span> ' + FK.esc((data.php.version || '').replace(/^PHP\s+([\d.]+).*/, '$1'))
      : '<span class="missing">php tidak ditemukan</span>');
    meta.push(data.mysql
      ? '<span class="ok">mysql</span> ' + FK.esc((data.mysql.version || '').replace(/.*Ver\s+([\d.]+).*/, '$1'))
      : '<span class="missing">mysql tidak ditemukan</span>');
    $('#termInfoMeta').innerHTML = meta.join('<br>');

    printLine('FileKuy Terminal — ' + data.os + ' (' + data.shell + ')' +
      (data.user ? ' sebagai ' + data.user : ''), 'muted-line');
    printLine(data.php ? 'php    : ' + data.php.path : 'php    : tidak ditemukan di PATH', data.php ? 'muted-line' : 'error-line');
    printLine(data.mysql ? 'mysql  : ' + data.mysql.path : 'mysql  : tidak ditemukan di PATH', data.mysql ? 'muted-line' : 'error-line');
    if (!data.mysql) {
      printLine('         Folder bin MySQL bisa ditambah manual lewat TERMINAL_PATH_EXTRA di .env,', 'muted-line');
      printLine('         contoh: TERMINAL_PATH_EXTRA=E:\\laragon\\bin\\mysql\\mysql-8.0.30-winx64\\bin', 'muted-line');
    }
    printLine('Ketik help untuk contoh perintah. mysql -u root masuk mode MySQL interaktif.', 'muted-line');
    printLine('');
    renderPrompt();
    input.focus();
  }).catch(function (err) {
    printLine('Gagal memuat info terminal: ' + err.message, 'error-line');
    $('#termInfoMeta').textContent = 'Gagal dimuat.';
  });
})();
