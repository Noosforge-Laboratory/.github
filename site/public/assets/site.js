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

    // The pointer leaves light behind it: a glow on the page, a lit edge on cards, a ring that trails the cursor, buttons that lean in.
    const CARDS = '.pillars li, .steps li, .posts li, .news li, .chapters li, .team a, .people li, .project, .blocks > div, .person, .pager a, .faq details, .facts, figure.code';
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let pulled = null, x = -100, y = -100, rx = x, ry = y, gx = x, gy = y, raf = 0, seen = false;
      const glow = document.createElement('div'), ring = document.createElement('div');
      glow.className = 'glow'; ring.className = 'ring'; glow.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
      if (!reduce) document.body.append(glow, ring);
      const frame = () => {
        // The ring catches up quickly, the glow slowly, so they separate on fast moves.
        rx += (x - rx) * .22; ry += (y - ry) * .22; gx += (x - gx) * .07; gy += (y - gy) * .07;
        ring.style.translate = `${rx}px ${ry}px`; glow.style.translate = `${gx}px ${gy}px`;
        raf = Math.abs(x - gx) + Math.abs(y - gy) > .3 ? requestAnimationFrame(frame) : 0;
      };
      document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        x = e.clientX; y = e.clientY;
        if (!seen) { seen = true; rx = gx = x; ry = gy = y; root.classList.add('pointer'); }
        const t = e.target instanceof Element ? e.target : null, card = t ? t.closest(CARDS) : null;
        if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', `${x - r.left}px`); card.style.setProperty('--my', `${y - r.top}px`); }
        if (reduce) return;
        const hot = t ? t.closest('a, button, summary, label, input, textarea, select') : null;
        ring.classList.toggle('on', !!hot); ring.classList.toggle('text', !!hot && hot.matches('input:not([type=checkbox]):not([type=radio]), textarea'));
        const btn = t ? t.closest('.button, .theme, .totop') : null;
        if (pulled && pulled !== btn) { pulled.style.removeProperty('--tx'); pulled.style.removeProperty('--ty'); }
        if (btn) { const r = btn.getBoundingClientRect(); btn.style.setProperty('--tx', `${((x - r.left) / r.width - .5) * 10}px`); btn.style.setProperty('--ty', `${((y - r.top) / r.height - .5) * 8}px`); }
        pulled = btn;
        if (!raf) raf = requestAnimationFrame(frame);
      }, { passive: true });
      document.addEventListener('pointerdown', () => ring.classList.add('down'));
      document.addEventListener('pointerup', () => ring.classList.remove('down'));
      document.documentElement.addEventListener('pointerleave', () => root.classList.remove('pointer'));
      document.documentElement.addEventListener('pointerenter', () => { if (seen) root.classList.add('pointer'); });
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
