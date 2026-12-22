# FileKuy — File Manager, Text Editor, Terminal & Auto-Update PHP

File manager PHP satu proyek penuh (bukan single-file) dengan text editor
ala Sublime Text dan terminal seperti CMD. Desain flat putih + abu `#d1d1d1` + biru `#216ef9`,
tanpa gradient, ikon SVG untuk tiap tipe file (PHP ungu, JS kuning,
CSS biru, gambar hijau, ZIP cokelat, dan seterusnya).

![File manager](screenshot/02-file-manager.png)
![Text editor](screenshot/07-editor-workspace.png)
![Terminal mode MySQL](screenshot/11-terminal-mysql.png)
![Halaman Pembaruan](screenshot/14-pembaruan.png)

## Fitur

**File Manager**
- Login (username/password di `.env`, bisa pakai `password_hash`)
- Pindah drive lewat select di sidebar — di Windows drive `C:`, `D:`, `E:`, …
  terdeteksi otomatis; folder khusus bisa ditambah di `.env` (`ROOTS=`)
- CRUD lengkap: buat file/folder, unggah (drag & drop, banyak file, ada
  progress), rename, hapus, salin/potong/tempel (boleh lintas drive),
  pindah/salin ke folder tujuan lewat pemilih folder
- **Multiselect**: checkbox, `Ctrl+klik`, `Shift+klik` rentang, `Ctrl+A`,
  klik kanan menu konteks, aksi massal (unduh ZIP, salin, potong, hapus)
- **Alert hapus** dengan daftar item + peringatan permanen (tidak ke Recycle Bin)
- Kompres ke ZIP, ekstrak ZIP, unduh folder sebagai ZIP
- Pratinjau gambar, video, audio, PDF, dan teks
- Cari rekursif di folder saat ini, urutkan nama/tipe/ukuran/tanggal,
  tampilan daftar/grid, tampil/sembunyi file tersembunyi
- Properti file + ubah izin (chmod), info sisa penyimpanan drive
- Shortcut: `Del` hapus, `F2` rename, `Enter` buka, `Ctrl+C/X/V`

**Text Editor**
- Menu **Text Editor** → pilih drive + folder dulu → workspace seperti
  Sublime: pohon file di kiri, tab banyak file, status bar
- Edit file dari file manager (ikon pensil / klik kanan → Edit) membuka
  editor **hanya file itu saja**, tanpa pohon file
- Syntax highlight: PHP, HTML, CSS/SCSS, JS/TS/JSX, Vue, JSON, SQL,
  Python, Go, Markdown, YAML, Shell, Java, C/C++, C#, dan lainnya
- **Autocomplete** otomatis saat mengetik + `Ctrl+Space`
  (fungsi PHP/JS, properti CSS, tag HTML, SQL, kata dari dokumen)
- Keymap Sublime, `Ctrl+S` simpan, `Ctrl+F` cari, `Ctrl+H` ganti,
  `Ctrl+G` ke baris, `Ctrl+/` komentar, folding, auto-close bracket/tag
- Titik biru di tab = belum disimpan; peringatan bila file berubah di server
- Tema gelap/terang editor, word wrap, ukuran huruf — tersimpan otomatis
- Buat/rename/hapus file langsung dari pohon file (klik kanan)
- Editor dibundel lokal (CodeMirror 5, MIT) — jalan tanpa internet

**Terminal (Command Line)**
- Menu **Terminal** → prompt seperti CMD di komputer/server ini:
  `cd` nempel antar perintah, pindah drive `D:`, riwayat panah atas/bawah,
  `Tab` lengkapi nama file/perintah, `Ctrl+C`/tombol Stop hentikan perintah,
  output mengalir langsung (streaming), batas waktu bisa dipilih
- `php` dan `mysql` **ketemu otomatis** dari DevStack
  (`C:\DevStack\bin\php\php-<versi>`, `bin\mysql\mysql-<versi>\bin`,
  versi aktif dibaca dari `devstack.json`), Laragon, dan XAMPP di drive mana pun —
  walau belum masuk PATH proses web server
- `mysql -u root` masuk **mode MySQL interaktif** (prompt `mysql>`):
  query boleh beberapa baris sampai `;`, `USE db;` nempel,
  `exit` kembali ke shell. Password bisa diminta lewat dialog aman
- `php -a` masuk mode PHP interaktif per baris
- Klik kanan folder → **Buka terminal di sini**, atau menu Lainnya di
  file manager; terminal langsung mulai di folder itu
- Program layar-penuh (vim, top, ssh, REPL lain) ditolak dengan petunjuk
  penggantinya, bukan menggantung
- Matikan lewat `TERMINAL_ENABLED=false` di `.env` untuk server publik

**Pembaruan (auto-update dari GitHub)**
- Menu **Pembaruan** → halaman khusus: versi terpasang vs versi terbaru
  di release GitHub `ajisml/filekuy`, lengkap dengan catatan rilisnya
- Klik **Update Sekarang** → ZIP release diunduh, checksum SHA-256
  diverifikasi terhadap digest GitHub, versi sekarang di-backup otomatis
  ke `storage/updates/backups/`, lalu update dipasang langsung
- File `.env` dan folder `storage/` **tidak ditimpa** — password dan
  data lokal aman
- Ada juga **update manual**: upload `filekuy.zip` dari web, dipasang
  dengan cara yang sama
- Backup lama bisa dikembalikan (rollback) dari halaman yang sama
- Repo sumber bisa diganti lewat `UPDATE_REPO=` di `.env` bila fork

**Keamanan**
- Semua path divalidasi tetap di dalam drive yang dipilih
  (anti `../` dan symlink keluar), ekstrak ZIP anti zip-slip
- POST wajib token CSRF, login dibatasi percobaannya
- File inti FileKuy (`.env`, `app/`, `config/`, dll.) boleh diedit lewat
  editor tapi tidak bisa dihapus/dipindah/di-rename dari file manager
- `.htaccess` memblokir akses web ke `.env`, `app/`, dan `config/`
- Terminal adalah **akses shell penuh** untuk yang sudah login
  (setara membuka CMD di komputer itu) — perlakukan password FileKuy
  seperti password komputer, dan matikan terminal di hosting bersama

## Cara pasang

### Di DevStack (Windows)
1. Unduh ZIP dari [Releases](https://github.com/ajisml/filekuy/releases)
   (atau `git clone https://github.com/ajisml/filekuy.git` lalu salin
   `.env.example` menjadi `.env`)
2. Salin folder `filekuy` ke `C:\DevStack\www\filekuy`
3. `devstack start`, lalu buka <http://localhost/filekuy>
4. Login bawaan: `admin` / `admin123` — **langsung ganti** di `.env`

Drive `C:`, `D:`, `E:` (yang ada) langsung muncul di pilihan drive,
plus folder `Demo` berisi contoh proyek untuk mencoba.

### PHP built-in server
```bash
php -S localhost:8080 router.php
# buka http://localhost:8080
```

Catatan: PHP built-in server di Windows hanya satu thread, jadi tombol
Stop terminal baru terproses setelah perintah selesai di mode ini.
Di Apache (DevStack) tidak ada batasan itu. Di Linux/macOS bisa
`PHP_CLI_SERVER_WORKERS=4 php -S localhost:8080 router.php`.

### Hosting / Apache
Upload folder ini ke `public_html` (atau subfoldernya). Syarat: PHP 8.0+,
ekstensi `zip` untuk fitur kompres/ekstrak. Untuk unggah file besar,
naikkan `upload_max_filesize` dan `post_max_size` di `php.ini`.

## Konfigurasi (.env)

```ini
APP_NAME=FileKuy
APP_USERNAME=admin
APP_PASSWORD=admin123
# Lebih aman pakai hash (kosongkan APP_PASSWORD):
# php -r "echo password_hash('password-baru', PASSWORD_DEFAULT), PHP_EOL;"
APP_PASSWORD_HASH=
MAX_UPLOAD_MB=100
EDITOR_MAX_KB=2048
SHOW_HIDDEN=true
ALLOW_AUTO_DRIVES=true
# Folder khusus di pilihan drive: Label=path;Label Lain=path
ROOTS=Demo=storage/demo
# Terminal seperti CMD (akses php/mysql untuk yang login).
# PERINGATAN: akses shell penuh — matikan di server publik/hosting bersama.
TERMINAL_ENABLED=true
TERMINAL_TIMEOUT=120
# Folder tambahan untuk PATH terminal, pisahkan dengan |
TERMINAL_PATH_EXTRA=
```

Tidak suka `.env`? Nilai bawaannya ada di `config/config.php` — ubah di sana,
`.env` hanya menimpanya.

## Struktur proyek

```
filekuy/
├── index.php          File manager
├── editor.php         Text editor (pilih folder / workspace / satu file)
├── terminal.php       Terminal seperti CMD (+ mode MySQL/PHP interaktif)
├── update.php         Pembaruan dari GitHub + upload ZIP + rollback
├── login.php  logout.php  api.php  router.php
├── .env               Konfigurasi + login
├── app/
│   ├── bootstrap.php  .env, sesi, CSRF
│   ├── filesystem.php Drive, validasi path, CRUD, ZIP
│   ├── terminal.php   Shell streaming, deteksi php/mysql DevStack
│   ├── updater.php    Cek/unduh/verifikasi/pasang update, backup
│   ├── version.php    Versi terpasang + repo sumber update
│   └── view.php       Ikon UI + kerangka halaman
├── config/config.php  Nilai bawaan
├── assets/
│   ├── css/  js/      Tampilan + logika (ikon file per ekstensi di js/icons.js)
│   └── vendor/codemirror/   Editor (MIT, dibundel lokal)
└── storage/demo/      Contoh proyek untuk mencoba
```

## Catatan

- Hapus dari FileKuy itu **permanen** — alert konfirmasi selalu muncul,
  tapi tetap hati-hati di drive sistem.
- Jangan taruh FileKuy di server publik dengan password bawaan.
  Ini alat sekelas cPanel File Manager: siapa pun yang login bisa
  mengakses seluruh drive yang terdaftar.
- Batasi drive yang tampil dengan `ALLOW_AUTO_DRIVES=false` lalu daftarkan
  hanya folder tertentu di `ROOTS=` bila ingin lebih aman.
