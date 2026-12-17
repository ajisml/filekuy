/* FileKuy — ikon UI satu set (garis 1.8) + ikon file berwarna per ekstensi. */
(function () {
  'use strict';
  var UI = {
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12.5 15.5H17"/>',
    harddrive: '<path d="M4 13 6 5h12l2 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h16"/><circle cx="17.5" cy="16.5" r=".6" fill="currentColor"/>',
    upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    download: '<path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 3v5h8V3M8 21v-7h8v7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    wrap: '<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6H8m0 0 3-3m-3 3 3 3"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.8 20 19M8.5 16.2 20 5"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 12h6M9 16h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".8" fill="currentColor"/>',
    alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r=".8" fill="currentColor"/><circle cx="5" cy="12" r=".8" fill="currentColor"/><circle cx="5" cy="18" r=".8" fill="currentColor"/>',
    home: '<path d="m4 11 8-7 8 7"/><path d="M6 9.5V20h12V9.5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    dots: '<circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    play: '<path d="m8 5 11 7-11 7z"/>',
    music: '<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="m4 18 5.5-5.5 3 3L17 11l3 3.5"/>'
  };

  function uiIcon(name, size) {
    size = size || 18;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (UI[name] || UI.file) + '</svg>';
  }

  /* Warna label per ekstensi — bahasa visual yang sudah dikenal dari editor kode. */
  var COLORS = {
    php: '#6c63b6', phtml: '#6c63b6',
    js: '#c9a227', mjs: '#c9a227', cjs: '#c9a227', ts: '#2f74c0', tsx: '#2f74c0', jsx: '#c9a227',
    html: '#e34f26', htm: '#e34f26', vue: '#41b883',
    css: '#2d6cdf', scss: '#c6538c', sass: '#c6538c', less: '#2d6cdf',
    json: '#8a8f98', xml: '#e8830c', svg: '#e8a10c', yml: '#cb3a3a', yaml: '#cb3a3a', toml: '#8a6d3b',
    md: '#3b6ea5', markdown: '#3b6ea5', txt: '#8a8f98', log: '#8a8f98', csv: '#1d8a4e',
    py: '#3776ab', go: '#00a7c4', rs: '#b7410e', java: '#c0392b', c: '#5a6b7c', cpp: '#5a6b7c',
    h: '#5a6b7c', hpp: '#5a6b7c', cs: '#68217a', rb: '#cc342d', sql: '#2e7d9b', sh: '#4e9a51',
    bat: '#4e9a51', cmd: '#4e9a51', ps1: '#2f74c0',
    pdf: '#d92d20', doc: '#2b579a', docx: '#2b579a', xls: '#1d8a4e', xlsx: '#1d8a4e',
    ppt: '#d24726', pptx: '#d24726',
    zip: '#8a6d3b', rar: '#8a6d3b', '7z': '#8a6d3b', tar: '#8a6d3b', gz: '#8a6d3b',
    jpg: '#1d9e75', jpeg: '#1d9e75', png: '#1d9e75', gif: '#1d9e75', webp: '#1d9e75',
    bmp: '#1d9e75', ico: '#1d9e75', avif: '#1d9e75',
    mp4: '#7c4dbd', webm: '#7c4dbd', mov: '#7c4dbd', mkv: '#7c4dbd', avi: '#7c4dbd',
    mp3: '#c2187a', wav: '#c2187a', ogg: '#c2187a', flac: '#c2187a', m4a: '#c2187a',
    exe: '#5a6b7c', msi: '#5a6b7c', apk: '#3ddc84', dmg: '#5a6b7c',
    env: '#b54708', ini: '#8a8f98', conf: '#8a8f98', htaccess: '#8a8f98', gitignore: '#e34f26'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function folderSvg() {
    return '<svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true">' +
      '<path d="M3 11a3 3 0 0 1 3-3h7l3.5 4H28a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f6c453"/>' +
      '<path d="M3 16h28v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f2b33d"/>' +
      '<path d="M3 16h28v3H3z" fill="#e8a41f"/></svg>';
  }

  function glyph(ext, color) {
    var code = ['php','js','mjs','cjs','ts','tsx','jsx','html','htm','css','scss','sass','less','vue','py','go','rs','java','c','cpp','h','hpp','cs','rb','sql','sh','bat','cmd','ps1','json','xml'];
    if (['jpg','jpeg','png','gif','webp','bmp','ico','avif','svg'].indexOf(ext) >= 0) {
      return '<circle cx="13" cy="13" r="2.2" fill="' + color + '"/><path d="M8 24l5.5-6 3.5 3.5L21 16l4 5z" fill="' + color + '"/>';
    }
    if (['mp4','webm','mov','mkv','avi'].indexOf(ext) >= 0) {
      return '<path d="M14 12.5v10l8.5-5z" fill="' + color + '"/>';
    }
    if (['mp3','wav','ogg','flac','m4a'].indexOf(ext) >= 0) {
      return '<path d="M15 23V11l9-2v11" fill="none" stroke="' + color + '" stroke-width="2"/><circle cx="12.5" cy="23" r="2.6" fill="' + color + '"/><circle cx="21.5" cy="20" r="2.6" fill="' + color + '"/>';
    }
    if (['zip','rar','7z','tar','gz'].indexOf(ext) >= 0) {
      return '<rect x="15.5" y="8" width="3" height="3" fill="' + color + '"/><rect x="15.5" y="13" width="3" height="3" fill="' + color + '"/><rect x="15.5" y="18" width="3" height="3" fill="' + color + '"/>';
    }
    if (code.indexOf(ext) >= 0) {
      return '<path d="M13.5 13 9 17.5l4.5 4.5M20.5 13 25 17.5l-4.5 4.5" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    if (['xls','xlsx','csv'].indexOf(ext) >= 0) {
      return '<rect x="9" y="12" width="16" height="11" fill="none" stroke="' + color + '" stroke-width="2"/><path d="M9 16h16M9 19.5h16M14.5 12v11M20 12v11" stroke="' + color + '" stroke-width="1.4"/>';
    }
    return '<path d="M10 13h14M10 17.5h14M10 22h9" stroke="#c3c8cf" stroke-width="2.2" stroke-linecap="round"/>';
  }

  /* Ikon file: lembar dokumen + label ekstensi berwarna. */
  function fileIcon(entry) {
    if (entry.type === 'dir') return '<span class="file-icon">' + folderSvg() + '</span>';
    var ext = (entry.ext || '').toLowerCase();
    var color = COLORS[ext] || '#8a8f98';
    var label = ext ? ext.toUpperCase().slice(0, 5) : 'FILE';
    var fontSize = label.length <= 3 ? 7.5 : (label.length === 4 ? 6.5 : 5.6);
    return '<span class="file-icon"><svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true">' +
      '<path d="M7 2h13l7 7v27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#ffffff" stroke="#d1d1d1" stroke-width="1.4"/>' +
      '<path d="M20 2l7 7h-7z" fill="#e9f1fe" stroke="#d1d1d1" stroke-width="1.2" stroke-linejoin="round"/>' +
      glyph(ext, color) +
      '<rect x="2.5" y="27" width="27" height="9.5" rx="2" fill="' + color + '"/>' +
      '<text x="16" y="34.2" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + fontSize + '" font-weight="700" fill="#ffffff" letter-spacing=".4">' + esc(label) + '</text>' +
      '</svg></span>';
  }

  window.FK = window.FK || {};
  window.FK.uiIcon = uiIcon;
  window.FK.fileIcon = fileIcon;
  window.FK.esc = esc;
})();
