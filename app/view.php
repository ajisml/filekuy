<?php
declare(strict_types=1);

/** Ikon UI satu set: garis 1.8, currentColor, digambar sendiri. */
function ui_icon(string $name, int $size = 18): string
{
    static $paths = [
        'folder'   => '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
        'file'     => '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
        'code'     => '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
        'terminal' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12.5 15.5H17"/>',
        'harddrive'=> '<path d="M4 13 6 5h12l2 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h16"/><circle cx="17.5" cy="16.5" r=".6" fill="currentColor"/>',
        'upload'   => '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
        'download' => '<path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
        'search'   => '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
        'plus'     => '<path d="M12 5v14M5 12h14"/>',
        'trash'    => '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13"/><path d="M10 11v6M14 11v6"/>',
        'edit'     => '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z"/>',
        'logout'   => '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="m10 16-4-4 4-4M6 12h11"/>',
        'home'     => '<path d="m4 11 8-7 8 7"/><path d="M6 9.5V20h12V9.5"/>',
        'grid'     => '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
        'list'     => '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r=".8" fill="currentColor"/><circle cx="5" cy="12" r=".8" fill="currentColor"/><circle cx="5" cy="18" r=".8" fill="currentColor"/>',
        'refresh'  => '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4"/>',
        'eye'      => '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
        'lock'     => '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
        'x'        => '<path d="M6 6l12 12M18 6L6 18"/>',
        'check'    => '<path d="m4 12.5 5 5L20 6.5"/>',
        'chevron'  => '<path d="m9 6 6 6-6 6"/>',
        'back'     => '<path d="M15 5l-7 7 7 7"/>',
        'save'     => '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 3v5h8V3M8 21v-7h8v7"/>',
        'sun'      => '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
        'moon'     => '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
        'wrap'     => '<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6H8m0 0 3-3m-3 3 3 3"/>',
        'sidebar'  => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
        'archive'  => '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
        'copy'     => '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        'scissors' => '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.8 20 19M8.5 16.2 20 5"/>',
        'clipboard'=> '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 12h6M9 16h4"/>',
        'info'     => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".8" fill="currentColor"/>',
        'alert'    => '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
    ];
    $p = $paths[$name] ?? $paths['file'];
    return '<svg width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
}

function page_head(string $title, array $extraCss = []): void
{
    $cfg = app_config();
    echo '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">';
    echo '<meta name="viewport" content="width=device-width, initial-scale=1">';
    echo '<title>' . e($title) . ' — ' . e($cfg['app_name']) . '</title>';
    echo '<link rel="icon" href="data:image/svg+xml,' . rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#216ef9"/><path d="M6 7a1.5 1.5 0 0 1 1.5-1.5h3L12.5 8H18A1.5 1.5 0 0 1 19.5 9.5v7A1.5 1.5 0 0 1 18 18H7.5A1.5 1.5 0 0 1 6 16.5z" fill="#fff"/></svg>') . '">';
    echo '<link rel="stylesheet" href="assets/css/app.css">';
    foreach ($extraCss as $css) echo '<link rel="stylesheet" href="' . e($css) . '">';
    echo '<meta name="csrf" content="' . e(csrf_token()) . '">';
    echo '</head>';
}
