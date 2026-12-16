// Runs before the page is drawn, so the saved theme never flashes.
(() => {
  const root = document.documentElement, saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  addEventListener('DOMContentLoaded', () => document.getElementById('theme')?.addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ }
  }));
})();
