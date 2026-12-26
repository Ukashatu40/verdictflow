// Runs before the first paint, so that the wrong theme never flashes. A theme chosen with the button wins over the system.
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  let chosen = null;
  try {
    chosen = localStorage.getItem('theme');
  } catch {
    // storage is blocked: the theme of the system is used
  }
  document.documentElement.dataset.theme = chosen === 'light' || chosen === 'dark' ? chosen : system.matches ? 'dark' : 'light';
})();
