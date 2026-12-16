// Runs before paint: set the theme (dark by default) and mark JS on so motion can be staged.
(() => {
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  root.dataset.theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
  root.classList.add('js');

  addEventListener('DOMContentLoaded', () => {
    document.getElementById('theme')?.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ }
    });

    // Scroll-reveal: stagger siblings within a group, reveal once.
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = [...document.querySelectorAll('.reveal')];
    if (reduce || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); }
    else {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target, sibs = [...el.parentElement.children].filter((n) => n.classList.contains('reveal'));
        el.style.setProperty('--d', Math.min(sibs.indexOf(el), 5) * 90 + 'ms');
        el.classList.add('in'); io.unobserve(el);
      }), { rootMargin: '0px 0px -8% 0px' });
      items.forEach((el) => io.observe(el));
    }

    // Header shrinks after a little scroll.
    const top = document.querySelector('.top');
    if (top) { const onScroll = () => top.classList.toggle('small', scrollY > 24); onScroll(); addEventListener('scroll', onScroll, { passive: true }); }
  });
})();
