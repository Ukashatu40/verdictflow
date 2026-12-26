// Runs before the first paint, so that the wrong theme never flashes. Dark, unless somebody chose light with the button.
(() => {
  let chosen = null;
  try {
    chosen = localStorage.getItem('theme');
  } catch {
    // storage is blocked: the page stays dark
  }
  document.documentElement.dataset.theme = chosen === 'light' ? 'light' : 'dark';
})();
