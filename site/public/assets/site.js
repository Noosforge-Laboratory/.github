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

    // Phones: the menu button opens the navigation as a full-screen dialog (focus trap and Escape come with it).
    const phone = matchMedia('(max-width: 56rem)'), mb = document.getElementById('menu'), mp = document.getElementById('menu-panel');
    if (mb && mp && mp.showModal) {
      mb.addEventListener('click', () => { mp.showModal(); mb.setAttribute('aria-expanded', 'true'); root.classList.add('menu-open'); });
      mp.addEventListener('close', () => { mb.setAttribute('aria-expanded', 'false'); root.classList.remove('menu-open'); mb.focus(); });
      mp.querySelector('.menu-close')?.addEventListener('click', () => mp.close());
      mp.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a')) mp.close(); });
      phone.addEventListener('change', (e) => { if (!e.matches && mp.open) mp.close(); });
    }
    // Phones: "on this page" starts folded and folds again after a jump.
    const fold = document.querySelector('.toc details');
    if (fold) {
      const sync = () => { fold.open = !phone.matches; }; sync(); phone.addEventListener('change', sync);
      fold.addEventListener('click', (e) => { if (phone.matches && e.target instanceof Element && e.target.closest('a')) fold.open = false; });
    }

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

    // Headings decode from noise when they come into view.
    const GLYPHS = '01<>/\\[]{}#$%&*+=_';
    const scramble = (el) => {
      const nodes = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) nodes.push([w.currentNode, w.currentNode.data]);
      const total = nodes.reduce((n, [, t]) => n + t.length, 0), t0 = performance.now(), dur = 650 + total * 12;
      const tick = (now) => {
        const done = Math.floor(((now - t0) / dur) * total); let seen = 0;
        for (const [node, text] of nodes) { let out = ''; for (const ch of text) { out += seen < done || ch === ' ' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]; seen++; } node.data = out; }
        if (done < total) requestAnimationFrame(tick); else nodes.forEach(([n, t]) => { n.data = t; });
      };
      requestAnimationFrame(tick);
    };
    if (!reduce && 'IntersectionObserver' in window) {
      const so = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { scramble(e.target); so.unobserve(e.target); } }), { threshold: .6 });
      document.querySelectorAll('.section-head h2, .statement, .cta h2, .head h1, .doc-head h1').forEach((el) => so.observe(el));
    }

    // The demo session types itself out, then loops.
    const term = document.getElementById('term');
    if (term && !reduce) {
      const lines = [...term.children].map((n) => [n.className, n.textContent.replace(/\n$/, '')]);
      const caret = document.createElement('span'); caret.className = 'caret';
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      (async () => {
        for (;;) {
          term.textContent = ''; term.append(caret);
          for (const [cls, text] of lines) {
            const span = document.createElement('span'); span.className = cls; caret.before(span);
            if (cls === 'cmd') { for (const ch of text) { span.textContent += ch; await sleep(18 + Math.random() * 40); } await sleep(260); }
            else { await sleep(180); span.textContent = text; }
            span.textContent += '\n'; await sleep(cls === 'cmd' ? 120 : 420);
          }
          await sleep(5200);
        }
      })();
    }

    // A quiet rain of characters behind the hero; paused when out of view.
    const cv = document.querySelector('.rain');
    if (cv && !reduce) {
      const ctx = cv.getContext('2d'), CELL = 18; let cols = 0, drops = [], on = true, last = 0;
      const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); cols = Math.ceil(r.width / CELL); drops = Array.from({ length: cols }, () => Math.random() * -60); };
      const draw = (now) => {
        if (on && now - last > 70) {
          last = now; const h = cv.height / (Math.min(devicePixelRatio || 1, 2)), cs = getComputedStyle(root);
          ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.09)'; ctx.fillRect(0, 0, cols * CELL, h);
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = cs.getPropertyValue('--accent'); ctx.font = '13px "NF Draw", "JetBrains Mono", ui-monospace, Menlo, monospace';
          for (let i = 0; i < cols; i++) {
            ctx.globalAlpha = .25 + Math.random() * .55; ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * CELL, drops[i] * CELL);
            drops[i] = drops[i] * CELL > h && Math.random() > .96 ? 0 : drops[i] + 1;
          }
          ctx.globalAlpha = 1;
        }
        requestAnimationFrame(draw);
      };
      size(); addEventListener('resize', size); requestAnimationFrame(draw);
      if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(cv);
      document.addEventListener('visibilitychange', () => { on = !document.hidden; });
    }

    // UTC clock in the tab strip.
    const clock = document.getElementById('clock');
    if (clock) { const tick = () => { clock.textContent = 'utc ' + new Date().toISOString().slice(11, 19); }; tick(); setInterval(tick, 1000); }

    // Documentation pages: mark the section being read in the table of contents.
    const tocLinks = [...document.querySelectorAll('.toc a')];
    if (tocLinks.length && 'IntersectionObserver' in window) {
      const byId = new Map(tocLinks.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
      const mark = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        tocLinks.forEach((a) => a.classList.remove('on'));
        byId.get(e.target.id)?.classList.add('on');
      }), { rootMargin: '-15% 0px -70% 0px' });
      byId.forEach((_, id) => { const h = document.getElementById(id); if (h) mark.observe(h); });
    }

    // Code blocks get a copy button.
    const vi = root.lang === 'vi';
    if (navigator.clipboard) document.querySelectorAll('.prose figure.code').forEach((fig) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = vi ? 'Chép' : 'Copy';
      b.addEventListener('click', () => navigator.clipboard.writeText(fig.querySelector('code').textContent).then(() => { b.textContent = vi ? 'Đã chép' : 'Copied'; setTimeout(() => { b.textContent = vi ? 'Chép' : 'Copy'; }, 1600); }, () => {}));
      fig.append(b);
    });

    // Screenshots open larger in place; without this script the link opens the image itself.
    const zooms = document.querySelectorAll('a.zoom');
    if (zooms.length && 'HTMLDialogElement' in window) {
      const dlg = document.createElement('dialog'); dlg.className = 'lightbox';
      const big = document.createElement('img'), shut = document.createElement('button'); shut.type = 'button'; shut.textContent = vi ? 'Đóng' : 'Close';
      dlg.append(big, shut); document.body.append(dlg);
      shut.addEventListener('click', () => dlg.close());
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      zooms.forEach((a) => a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); big.src = a.href; big.alt = a.querySelector('img')?.alt ?? ''; dlg.showModal(); }));
    }

    // An ASCII shadow under the page: characters appear where the pointer or a finger passes, densest at the centre, and fade out behind it.
    if (!reduce) {
      const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), RAMP = ' .·:-=+*#%@', CW = 12, CH = 18;
      cv.className = 'trail'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
      let cols = 0, rows = 0, heat = new Float32Array(0), raf = 0, ink = '#fff', dpr = 1, R = 13;
      const size = () => {
        // Only a change of width rebuilds the grid: on phones the height changes whenever the address bar slides.
        const c = Math.ceil(innerWidth / CW), r = Math.ceil(Math.max(innerHeight, screen.height || 0) / CH); if (c === cols && r === rows) return;
        dpr = Math.min(devicePixelRatio || 1, 2); cols = c; rows = r; heat = new Float32Array(cols * rows); R = innerWidth < 700 ? 8 : 13;
        cv.width = cols * CW * dpr; cv.height = rows * CH * dpr;
      };
      const frame = () => {
        let live = false;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cols * CW, rows * CH);
        ctx.font = '12px "NF Draw", "JetBrains Mono", ui-monospace, Menlo, monospace'; ctx.textBaseline = 'top'; ctx.fillStyle = ink;
        for (let i = 0; i < heat.length; i++) {
          const h = heat[i]; if (h < .03) { heat[i] = 0; continue; }
          live = true; heat[i] = h * .95;
          ctx.globalAlpha = Math.min(.7, h * .85); ctx.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(h * RAMP.length))], (i % cols) * CW, Math.floor(i / cols) * CH + 3);
        }
        raf = live ? requestAnimationFrame(frame) : 0;
      };
      const stamp = (px, py) => {
        const cx = px / CW, cy = py / CH;
        for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(rows - 1, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R * 1.5)); x <= Math.min(cols - 1, Math.ceil(cx + R * 1.5)); x++) {
          // Cells are taller than wide, so distances are measured in pixels to keep the shadow round.
          const d = Math.hypot((x + .5 - cx) * CW, (y + .5 - cy) * CH) / (R * CH); if (d >= 1) continue;
          const v = Math.pow(1 - d, 1.4), k = y * cols + x; if (v > heat[k]) heat[k] = v;
        }
        if (!raf) { ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#fff'; raf = requestAnimationFrame(frame); }
      };
      size(); addEventListener('resize', size);
      document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stamp(e.clientX, e.clientY); }, { passive: true });
      // Touch events keep arriving while the page scrolls under the finger; pointer events stop there.
      const touch = (e) => { const t = e.touches[0]; if (t) stamp(t.clientX, t.clientY); };
      document.addEventListener('touchstart', touch, { passive: true }); document.addEventListener('touchmove', touch, { passive: true });
    }

    // Long pages: a reading-progress line and a way back to the top.
    if (document.querySelector('.doc')) { const bar = document.createElement('div'); bar.className = 'progress'; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar); }
    const up = document.createElement('button'); up.type = 'button'; up.className = 'totop'; up.textContent = '↑'; up.setAttribute('aria-label', vi ? 'Lên đầu trang' : 'Back to top');
    up.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })); document.body.append(up);
    const onScroll = () => { const max = root.scrollHeight - innerHeight; root.style.setProperty('--read', max > 0 ? String(Math.min(1, scrollY / max)) : '0'); up.classList.toggle('on', scrollY > innerHeight * 1.2); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();

    // Header shrinks after a little scroll.
    const top = document.querySelector('.top');
    if (top) { const onScroll = () => top.classList.toggle('small', scrollY > 24); onScroll(); addEventListener('scroll', onScroll, { passive: true }); }
  });
})();
