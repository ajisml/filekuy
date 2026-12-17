// Contoh JavaScript — coba Ctrl+Space di editor untuk autocomplete.
const daftar = document.querySelectorAll('li');

daftar.forEach((item) => {
  item.addEventListener('click', () => {
    console.log('Dipilih:', item.textContent.trim());
  });
});
