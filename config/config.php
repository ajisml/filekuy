<?php
/**
 * Konfigurasi FileKuy.
 * Nilai di .env (folder utama) menang atas nilai bawaan di sini.
 * Kalau tidak suka .env, ubah saja nilai bawaan di bawah ini.
 */
return [
    'app_name'        => 'FileKuy',
    'username'        => 'admin',
    'password'        => 'admin123',   // ganti! atau pakai password_hash di .env
    'password_hash'   => '',
    'max_upload_mb'   => 100,
    'editor_max_kb'   => 2048,
    'show_hidden'     => true,
    'allow_auto_drives' => true,
    // Terminal web (menu Terminal): akses shell seperti CMD untuk yang login.
    // Matikan (false) bila FileKuy dipasang di server publik / hosting bersama.
    'terminal_enabled' => true,
    'terminal_timeout' => 120, // detik maksimal satu perintah
    // Folder tambahan untuk PATH terminal, pisahkan dengan |
    'terminal_path_extra' => '',
    // Sumber pembaruan (halaman Pembaruan). Kosong = ajisml/filekuy.
    'update_repo' => '',
    'update_api_base' => '',
    // Folder khusus: 'Label' => 'path' (relatif terhadap folder FileKuy boleh)
    'roots'           => [
        'Demo' => 'storage/demo',
    ],
];
