/* ZOR Fitness: shared motion for the public pages (home, login, sign-up).
   - A custom cursor: a dot plus a ring that trails behind it, growing over links, buttons and photos
   - Magnetic elements: anything with data-magnetic leans toward the pointer
   - Page transitions: a brass curtain covers the page before moving to another ZOR page
   Needs GSAP. Everything switches off for touch screens and for people who prefer reduced motion. */
(function () {
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var g = window.gsap;
  var M = window.ZORMotion = { reduced: reduced, fine: fine };
  if (!g) return;

  // Cursor
  M.cursor = function () {
    if (!fine || reduced || document.querySelector('.cursor-ring')) return;
    var dot = document.createElement('div'), ring = document.createElement('div'), label = document.createElement('span');
    dot.className = 'cursor-dot'; ring.className = 'cursor-ring'; label.className = 'cursor-label';
    dot.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
    ring.appendChild(label); document.body.append(ring, dot);
    document.documentElement.classList.add('has-cursor');
    g.set([dot, ring], { xPercent: -50, yPercent: -50, x: innerWidth / 2, y: innerHeight / 2, autoAlpha: 0 });
    var dx = g.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' }), dy = g.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
    var rx = g.quickTo(ring, 'x', { duration: 0.55, ease: 'power3' }), ry = g.quickTo(ring, 'y', { duration: 0.55, ease: 'power3' });
    var shown = false, state = '';
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      if (!shown) { shown = true; g.to([dot, ring], { autoAlpha: 1, duration: 0.3 }); }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerleave', function () { shown = false; g.to([dot, ring], { autoAlpha: 0, duration: 0.3 }); });
    function set(next, text) {
      if (next === state && (!text || label.textContent === text)) return;
      state = next; ring.className = 'cursor-ring' + (next ? ' is-' + next : '');
      dot.className = 'cursor-dot' + (next ? ' is-' + next : '');
      label.textContent = text || '';
    }
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest ? e.target : e.target.parentElement;
      var c = t && t.closest('[data-cursor]');
      if (c) return set(c.dataset.cursor || 'view', c.dataset.cursorLabel);
      if (t && t.closest('input:not([type=checkbox]):not([type=radio]), textarea, select')) return set('text');
      if (t && t.closest('a, button, label, [role=tab], [role=radio], summary')) return set('link');
      set('');
    });
    addEventListener('pointerdown', function () { g.to(ring, { scale: 0.82, duration: 0.15 }); });
    addEventListener('pointerup', function () { g.to(ring, { scale: 1, duration: 0.4, ease: 'elastic.out(1, .5)' }); });
  };

  // Magnetic: the element and its label lean toward the pointer, then spring back
  M.magnetic = function (root) {
    if (!fine || reduced) return;
    (root || document).querySelectorAll('[data-magnetic]').forEach(function (el) {
      if (el._mag) return; el._mag = true;
      var strength = parseFloat(el.dataset.magnetic) || 0.35;
      var inner = el.querySelector('[data-magnetic-inner]');
      var xTo = g.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }), yTo = g.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      var ixTo = inner && g.quickTo(inner, 'x', { duration: 0.6, ease: 'power3' }), iyTo = inner && g.quickTo(inner, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        xTo(x * strength); yTo(y * strength);
        if (inner) { ixTo(x * strength * 0.5); iyTo(y * strength * 0.5); }
      });
      el.addEventListener('pointerleave', function () {
        g.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .4)' });
        if (inner) g.to(inner, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .4)' });
      });
    });
  };

  // Page transitions between ZOR pages. The incoming page drops the curtain with CSS alone.
  M.transitions = function () {
    if (reduced) return;
    var curtain = document.querySelector('.pt-curtain');
    if (!curtain) { curtain = document.createElement('div'); curtain.className = 'pt-curtain'; curtain.setAttribute('aria-hidden', 'true'); document.body.appendChild(curtain); }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self' || a.hasAttribute('download')) return;
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
      if (url.pathname === location.pathname && url.hash) return; // same-page anchor
      e.preventDefault();
      try { sessionStorage.setItem('zor-pt', '1'); } catch (x) {}
      document.documentElement.classList.remove('pt');
      g.fromTo(curtain, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.55, ease: 'power4.inOut', onComplete: function () { location.href = url.href; } });
    });
    // Coming back with the browser's back button: lift the curtain again
    addEventListener('pageshow', function (e) { if (e.persisted) g.set(curtain, { scaleY: 0 }); });
  };

  M.init = function () { M.cursor(); M.magnetic(); M.transitions(); };
})();
