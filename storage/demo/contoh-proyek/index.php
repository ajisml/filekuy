<?php
// Contoh file PHP — klik Edit untuk membukanya di text editor FileKuy.
$namaToko = 'Toko Berkah';
$produk = [
    ['nama' => 'Kopi Arabika 200g', 'harga' => 85000, 'stok' => 24],
    ['nama' => 'Teh Melati 100g',   'harga' => 32000, 'stok' => 0],
    ['nama' => 'Gula Aren 1kg',     'harga' => 45000, 'stok' => 57],
];

function rupiah(int $angka): string
{
    return 'Rp' . number_format($angka, 0, ',', '.');
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title><?= htmlspecialchars($namaToko) ?></title>
  <link rel="stylesheet" href="assets/style.css">
</head>
<body>
  <h1><?= htmlspecialchars($namaToko) ?></h1>
  <ul>
  <?php foreach ($produk as $p): ?>
    <li>
      <?= htmlspecialchars($p['nama']) ?> — <?= rupiah($p['harga']) ?>
      <?= $p['stok'] > 0 ? '(stok ' . $p['stok'] . ')' : '(habis)' ?>
    </li>
  <?php endforeach; ?>
  </ul>
  <script src="assets/app.js"></script>
</body>
</html>
