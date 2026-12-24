/* ZOR Fitness home page.
   Works without this file (all content is in the HTML); with it you get live opening status,
   the timetable, live prices, smooth scrolling, the 3D dumbbell and the motion layer.
   Motion only runs when the visitor has not asked for reduced motion. */
(function () {
  'use strict';
  var g = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  var M = window.ZORMotion || { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, fine: matchMedia('(hover: hover) and (pointer: fine)').matches };
  var reduced = M.reduced, fine = M.fine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SUPABASE_URL = 'https://toeioecpbxgyhklochry.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_uoGGgzhqGYQxm4rS934phA_gyCn0avi'; // publishable key, safe in the browser

  /* ---------- Islamabad time (UTC+5, no daylight saving) ---------- */
  function pkNow() { var n = new Date(); return new Date(n.getTime() + n.getTimezoneOffset() * 60000 + 5 * 3600000); }
  // Monday = 0 … Sunday = 6
  function pkDay(d) { return (d.getDay() + 6) % 7; }
  function fmt(h) { var ap = h >= 12 ? 'PM' : 'AM', hh = h % 12 || 12; return hh + ' ' + ap; }

  /* ---------- Open or closed ---------- */
  function status() {
    var el = $('#status'); if (!el) return;
    var d = pkNow(), day = pkDay(d), h = d.getHours() + d.getMinutes() / 60;
    var open = day === 6 ? 8 : 6, close = day === 6 ? 14 : 23;
    var isOpen = h >= open && h < close, text;
    if (isOpen) {
      text = 'Open now, closes at ' + fmt(close);
      if (h >= 11 && h < 14) text = 'Open now, ladies-only until 2 PM';
    } else if (h < open) {
      text = 'Closed right now, opens at ' + fmt(open) + ' today';
    } else {
      text = 'Closed right now, opens at ' + (day === 5 ? '8 AM Sunday' : '6 AM tomorrow');
    }
    el.classList.toggle('open', isOpen); el.classList.toggle('closed', !isOpen);
    $('.status-text', el).textContent = text;
    $$('#hours [data-days]').forEach(function (row) {
      var r = row.dataset.days.split('-').map(Number);
      var on = r.length === 2 ? day >= r[0] && day <= r[1] : day === r[0];
      row.classList.toggle('now', on);
    });
  }

  /* ---------- Timetable ---------- */
  var KIND = { s: '#D9473C', c: '#E6B93B', b: '#4A86CF', y: '#45A866' };
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var TT = [
    [['6:30 AM', 45, 'Strength Foundations', 'Salsa Mirza', 'Ground floor', 6, 's'], ['11:00 AM', 60, 'Ladies Strength', 'Hira Javed', 'Studio 2', 3, 's'], ['6:00 PM', 45, 'HIIT', 'Usman Raza', 'Studio 1', 4, 'c'], ['8:00 PM', 60, 'Boxing Conditioning', 'Arsham Ali', 'Ring', 0, 'b']],
    [['7:00 AM', 60, 'Yoga', 'Alsih Khan', 'Studio 2', 8, 'y'], ['12:30 PM', 30, 'Lunchtime Circuit', 'Usman Raza', 'Studio 1', 10, 'c'], ['6:00 PM', 45, 'HIIT', 'Usman Raza', 'Studio 1', 4, 'c'], ['7:30 PM', 75, 'Hypertrophy', 'Matin Ahmed', 'Ground floor', 2, 's']],
    [['6:30 AM', 45, 'Strength Foundations', 'Salsa Mirza', 'Ground floor', 5, 's'], ['11:00 AM', 45, 'Mobility and Core', 'Alsih Khan', 'Studio 2', 9, 'y'], ['7:00 PM', 60, 'Spin', 'Usman Raza', 'Spin room', 1, 'c']],
    [['7:00 AM', 60, 'Yoga', 'Alsih Khan', 'Studio 2', 7, 'y'], ['11:00 AM', 60, 'Ladies Strength', 'Hira Javed', 'Studio 2', 2, 's'], ['8:00 PM', 60, 'Boxing Conditioning', 'Arsham Ali', 'Ring', 5, 'b']],
    [['6:30 AM', 45, 'Strength Foundations', 'Salsa Mirza', 'Ground floor', 6, 's'], ['6:00 PM', 45, 'HIIT', 'Usman Raza', 'Studio 1', 0, 'c'], ['7:30 PM', 75, 'Hypertrophy', 'Matin Ahmed', 'Ground floor', 4, 's']],
    [['9:00 AM', 60, 'Saturday Bootcamp', 'Salsa Mirza', 'Car park', 12, 'c'], ['11:00 AM', 60, 'Ladies Strength', 'Hira Javed', 'Studio 2', 6, 's'], ['5:00 PM', 90, 'Open Sparring', 'Arsham Ali', 'Ring', 3, 'b']],
    [['9:00 AM', 60, 'Recovery Yoga', 'Alsih Khan', 'Studio 2', 10, 'y'], ['11:00 AM', 45, 'Family Session', 'Hira Javed', 'Studio 1', 8, 'c']]
  ];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function timetable() {
    var days = $('#days'), panel = $('#classes'); if (!days || !panel) return;
    var today = pkDay(pkNow());
    days.innerHTML = DAYS.map(function (d, i) {
      return '<button class="day' + (i === today ? ' today' : '') + '" role="tab" type="button" id="day-' + i + '" aria-controls="classes" aria-selected="false" tabindex="-1" aria-label="' + DAY_NAMES[i] + (i === today ? ', today' : '') + '">' +
        (i === today ? '<small>Today</small>' : '') + d + '</button>';
    }).join('');
    var tabs = $$('.day', days);
    function show(i, focus, animate) {
      tabs.forEach(function (t, j) { var on = j === i; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      if (focus) tabs[i].focus();
      panel.setAttribute('aria-labelledby', 'day-' + i);
      panel.innerHTML = TT[i].map(function (c) {
        var t = c[0].split(' '), spots = c[5];
        var label = spots === 0 ? 'Full, join the waitlist' : spots === 1 ? '1 place left' : spots + ' places left';
        var cls = spots === 0 ? ' full' : spots <= 4 ? ' low' : '';
        return '<div class="cls" style="--c:' + KIND[c[6]] + '"><time>' + esc(t[0]) + '<span class="ap">' + t[1] + '</span><small>' + c[1] + ' min</small></time>' +
          '<span class="bar" aria-hidden="true"></span><div><h3>' + esc(c[2]) + '</h3><p>' + esc(c[3]) + ', ' + esc(c[4]) + '</p></div>' +
          '<span class="spots' + cls + '">' + label + '</span></div>';
      }).join('');
      if (animate && g && !reduced) g.from($$('.cls', panel), { y: 18, autoAlpha: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out' });
    }
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { show(i, false, true); }); });
    days.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement); if (i < 0) return;
      var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? 6 : null;
      if (n === null) return; e.preventDefault(); show((n + 7) % 7, true, true);
    });
    show(today, false, false);
  }

  /* ---------- Live prices from the admin's settings ---------- */
  function money(n) { return Number(n).toLocaleString('en-PK', { maximumFractionDigits: 0 }); }
  function prices() {
    if (!window.fetch) return;
    fetch(SUPABASE_URL + '/rest/v1/settings?id=eq.1&select=monthly_fee,quarterly_fee,yearly_fee,pt_fee', { headers: { apikey: SUPABASE_KEY, Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        var s = rows && rows[0]; if (!s) return;
        $$('[data-fee]').forEach(function (el) { var v = s[el.dataset.fee]; if (v != null) el.textContent = money(v); });
        $$('[data-per]').forEach(function (el) {
          var k = el.dataset.per, v = s[k]; if (v == null) return;
          el.textContent = 'Rs ' + money(Math.round(v / (k === 'yearly_fee' ? 12 : 3)));
        });
      })
      .catch(function () { /* keep the prices printed in the page */ });
  }

  /* ---------- Mobile menu ---------- */
  var lenis = null;
  function menu() {
    var btn = $('.menu-btn'), m = $('#menu'), close = $('.menu-close'); if (!btn || !m) return;
    function open() {
      m.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; if (lenis) lenis.stop();
      if (g && !reduced) g.fromTo($$('nav a, .menu-foot', m), { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, stagger: 0.04, ease: 'power4.out' });
      close.focus();
    }
    function shut(focusBtn) {
      m.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; if (lenis) lenis.start();
      if (focusBtn) btn.focus();
    }
    btn.addEventListener('click', open);
    close.addEventListener('click', function () { shut(true); });
    $$('a', m).forEach(function (a) { a.addEventListener('click', function () { shut(false); }); });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') shut(true);
      if (e.key !== 'Tab') return;
      var f = $$('a, button', m), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    addEventListener('resize', function () { if (!m.hidden && innerWidth > 1060) shut(false); });
  }

  /* ---------- Header: solid after the hero starts scrolling, hides going down, returns going up ---------- */
  function header() {
    var nav = $('#nav'); if (!nav) return;
    var last = 0;
    function onScroll(y) {
      nav.classList.toggle('is-solid', y > 40);
      var menuOpen = $('#menu') && !$('#menu').hidden;
      if (!menuOpen && !reduced) nav.classList.toggle('is-hidden', y > last && y > innerHeight * 0.6);
      if (y < last) nav.classList.remove('is-hidden');
      last = y;
    }
    if (lenis) lenis.on('scroll', function (l) { onScroll(l.scroll); });
    else addEventListener('scroll', function () { onScroll(scrollY); }, { passive: true });
    nav.addEventListener('focusin', function () { nav.classList.remove('is-hidden'); });
    onScroll(scrollY);
    // Highlight the section in view
    if (!('IntersectionObserver' in window)) return;
    var links = $$('.nav-links a');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) io.observe(s); });
  }

  /* ---------- Smooth scrolling ---------- */
  function smooth() {
    if (reduced || !window.Lenis) return;
    lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    if (g && ST) {
      lenis.on('scroll', ST.update);
      g.ticker.add(function (t) { lenis.raf(t * 1000); });
      g.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
    }
  }
  function anchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      var id = a.getAttribute('href'); if (id.length < 2) return;
      var t = $(id); if (!t) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(t, { offset: id === '#top' ? 0 : -10, duration: 1.4 });
      else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      if (id !== '#top') { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      history.replaceState(null, '', id);
    });
  }

  /* ---------- 3D dumbbell ---------- */
  var bell = null;
  function dumbbell() {
    var box = $('#dumbbell'); if (!box) return Promise.resolve(null);
    var gl = (function () { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
    if (!gl) { document.documentElement.classList.add('no-3d'); return Promise.resolve(null); }
    return import(new URL('js/dumbbell.js', document.baseURI).href).then(function (mod) {
      bell = mod.mountDumbbell(box, { reducedMotion: reduced });
      if (!bell) { document.documentElement.classList.add('no-3d'); return null; }
      document.documentElement.classList.add('has-3d');
      return bell;
    }).catch(function () { document.documentElement.classList.add('no-3d'); return null; });
  }

  /* ---------- Hero ---------- */
  function heroPointer() {
    var hero = $('.hero'), glow = $('.hero-glow'); if (!hero || !glow || !fine || reduced) return;
    var gx = g.quickTo(glow, '--gx', { duration: 0.9, ease: 'power3' }), gy = g.quickTo(glow, '--gy', { duration: 0.9, ease: 'power3' });
    g.set(glow, { '--gx': '62%', '--gy': '46%' });
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      gx(((e.clientX - r.left) / r.width * 100) + '%'); gy(((e.clientY - r.top) / r.height * 100) + '%');
    });
  }
  function intro(ready) {
    var loader = $('.loader'), bar = $('.loader-bar i');
    var title = $('.hero-title');
    var tl = g.timeline({ paused: true, defaults: { ease: 'power4.out' } });
    tl.from('.ht-word', { yPercent: 110, duration: 1.3, stagger: 0.12 }, 0)
      .from('.ht-sub', { autoAlpha: 0, y: 16, duration: 0.9 }, 0.5)
      .from('.status', { autoAlpha: 0, y: -12, duration: 0.8 }, 0.35)
      .from('.hero-lead, .hero-ctas > *', { autoAlpha: 0, y: 24, duration: 1, stagger: 0.08 }, 0.6)
      .from('.nav-in > *', { autoAlpha: 0, y: -16, duration: 0.9, stagger: 0.06 }, 0.4)
      .from('.hero-grid', { autoAlpha: 0, duration: 1.6, ease: 'power2.out' }, 0)
      .from('.scroll-cue', { autoAlpha: 0, duration: 0.8 }, 1.1)
      .add(function () { if (bell) bell.reveal(); }, 0.15);
    if (title) title.setAttribute('aria-label', 'Lift heavy in F-8 Markaz, Islamabad');
    var skipLoader = document.documentElement.classList.contains('pt') || !loader;
    function go() { tl.play(); }
    if (skipLoader) { if (loader) loader.remove(); ready.then(go); return; }
    // Loader: the bar fills as fonts and the 3D scene arrive, then lifts away
    var fill = g.to(bar, { scaleX: 0.7, duration: 1.4, ease: 'power2.out' });
    var timeout = new Promise(function (r) { setTimeout(r, 3000); });
    Promise.race([ready, timeout]).then(function () {
      fill.kill();
      g.timeline()
        .to(bar, { scaleX: 1, duration: 0.35, ease: 'power2.inOut' })
        .to(loader, { yPercent: -100, duration: 0.85, ease: 'power4.inOut', onComplete: function () { loader.remove(); } })
        .add(go, '-=0.45');
    });
  }
  function heroScroll() {
    // The title drifts up slower than the page and the dumbbell sinks back as you leave the hero
    g.to('.hero-title', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    g.to('.hero-3d', { yPercent: 22, scale: 0.86, autoAlpha: 0.35, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    g.to('.hero-grid', { yPercent: 30, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------- Loops: ticker and quotes, sped up by scrolling ---------- */
  function loop(track, row, seconds, dir) {
    if (!track || !row) return null;
    track.appendChild(row.cloneNode(true)).setAttribute('aria-hidden', 'true');
    var tw = g.fromTo(track, { xPercent: dir < 0 ? -50 : 0 }, { xPercent: dir < 0 ? 0 : -50, duration: seconds, ease: 'none', repeat: -1 });
    return tw;
  }
  function loops() {
    var ticker = loop($('.ticker-track'), $('.ticker-row'), 38, 1);
    var voices = loop($('[data-voices]'), $('.voices-row'), 60, -1);
    var vt = $('[data-voices]');
    if (vt && voices) { vt.addEventListener('pointerenter', function () { g.to(voices, { timeScale: 0.15, duration: 0.6 }); }); vt.addEventListener('pointerleave', function () { g.to(voices, { timeScale: 1, duration: 0.6 }); }); }
    var boost = { v: 1 };
    ST.create({
      onUpdate: function (self) {
        var v = self.getVelocity();
        if (bell) bell.kick(v / 600);
        if (!ticker) return;
        var target = 1 + Math.min(Math.abs(v) / 400, 5);
        g.to(boost, { v: target * (v < 0 ? -1 : 1), duration: 0.2, overwrite: true, onUpdate: function () { ticker.timeScale(boost.v); } });
        g.to(boost, { v: v < 0 ? -1 : 1, duration: 1.2, delay: 0.25, ease: 'power2.out', onUpdate: function () { ticker.timeScale(boost.v); } });
      }
    });
  }

  /* ---------- Reveals ---------- */
  function splitHeads() {
    if (!Split) return;
    $$('[data-split]').forEach(function (el) {
      var s = new Split(el, { type: 'lines,words', linesClass: 'split-line', mask: 'lines' });
      g.from(s.words, { yPercent: 115, duration: 1.1, stagger: 0.06, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
  }
  function reveals() {
    $$('[data-reveal]').forEach(function (el) {
      g.from(el, { autoAlpha: 0, y: 28, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    $$('[data-stagger]').forEach(function (el) {
      g.from(el.children, { autoAlpha: 0, y: 40, duration: 1, stagger: 0.09, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    });
    // Photos open like a shutter, then drift inside their frame
    $$('[data-reveal-img]').forEach(function (fig) {
      var img = $('img', fig) || $('svg', fig);
      g.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: fig, start: 'top 85%', once: true } });
      if (img && img.tagName === 'IMG') {
        g.fromTo(img, { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: fig, start: 'top 85%', once: true } });
        g.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
      }
    });
  }
  function manifesto() {
    var el = $('[data-manifesto]'); if (!el || !Split) return;
    var s = new Split(el, { type: 'words' });
    g.fromTo(s.words, { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  }
  function counters() {
    $$('[data-count]').forEach(function (el) {
      var end = +el.dataset.count, o = { v: 0 };
      g.to(o, { v: end, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onStart: function () { el.textContent = '0'; },
        onUpdate: function () { el.textContent = Math.round(o.v).toLocaleString('en-US'); } });
    });
  }

  /* ---------- Training: the cards slide sideways while the section is pinned (wide screens) ---------- */
  function training() {
    g.matchMedia().add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', function () {
      var track = $('[data-track]'), sec = $('.training'); if (!track) return;
      function dist() { return Math.max(0, track.scrollWidth - innerWidth); }
      var tw = g.to(track, { x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 } });
      // Each photo shifts inside its card for depth
      $$('.tcard-img img', track).forEach(function (img) {
        g.fromTo(img, { xPercent: -8 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: img.closest('.tcard'), containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
      });
      return function () { g.set(track, { clearProps: 'transform' }); };
    });
  }

  /* ---------- Prices: a soft light follows the pointer on each plan ---------- */
  function spotlight() {
    $$('[data-spot]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Coaches: a portrait follows the pointer over the list ---------- */
  function coaches() {
    var list = $('#coach-list'), prev = $('.coach-preview'); if (!list || !prev || !fine || reduced) return;
    var img = $('img', prev);
    var xTo = g.quickTo(prev, 'x', { duration: 0.6, ease: 'power3' }), yTo = g.quickTo(prev, 'y', { duration: 0.6, ease: 'power3' });
    var rTo = g.quickTo(prev, 'rotation', { duration: 0.8, ease: 'power3' });
    var lastX = 0;
    g.set(prev, { xPercent: -50, yPercent: -50 });
    list.addEventListener('pointermove', function (e) {
      xTo(e.clientX + 170); yTo(e.clientY); rTo(Math.max(-10, Math.min(10, (e.clientX - lastX) * 0.6))); lastX = e.clientX;
    });
    $$('.coach', list).forEach(function (li) {
      li.addEventListener('pointerenter', function () {
        if (!li.dataset.photo) { g.to(prev, { autoAlpha: 0, scale: 0.8, duration: 0.25, ease: 'power2.in' }); return; }
        g.to(prev, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power3.out' });
        if (img.getAttribute('src') !== li.dataset.photo) {
          img.src = li.dataset.photo;
          g.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 0.8, ease: 'power3.out' });
        }
      });
    });
    list.addEventListener('pointerenter', function (e) { g.set(prev, { x: e.clientX + 170, y: e.clientY }); });
    list.addEventListener('pointerleave', function () { g.to(prev, { autoAlpha: 0, scale: 0.8, duration: 0.35, ease: 'power2.in' }); });
  }

  /* ---------- Footer wordmark and call to action ---------- */
  function footer() {
    var w = $('[data-wordmark]');
    if (w && Split) {
      var s = new Split(w, { type: 'chars' });
      g.from(s.chars, { yPercent: 100, duration: 1.2, stagger: 0.04, ease: 'power4.out', scrollTrigger: { trigger: w, start: 'top 98%', once: true } });
    }
    g.from('.cta-ball', { scale: 0, rotation: -40, duration: 1.3, ease: 'elastic.out(1, .6)', scrollTrigger: { trigger: '.cta-row', start: 'top 85%', once: true } });
    // Gallery photos move at slightly different speeds
    g.to('.g-b', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
    g.to('.g-c', { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* ---------- Start ---------- */
  function start() {
    status(); setInterval(status, 60000);
    timetable();
    prices();

    var loader = $('.loader');
    if (!g || !ST) { if (loader) loader.remove(); dumbbell().then(function (b) { if (b) b.reveal(); }); menu(); header(); return; }
    g.registerPlugin(ST); if (Split) g.registerPlugin(Split);

    smooth(); menu(); header(); anchors(); spotlight();
    if (M.init) M.init();

    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var ready = Promise.all([fonts, dumbbell()]);

    var mm = g.matchMedia();
    mm.add('(prefers-reduced-motion: reduce)', function () {
      if (loader) loader.remove();
      ready.then(function () { if (bell) bell.reveal(); });
    });
    mm.add('(prefers-reduced-motion: no-preference)', function () {
      fonts.then(function () {
        intro(ready);
        heroScroll(); heroPointer(); loops();
        splitHeads(); reveals(); manifesto(); counters();
        coaches(); footer();
        training();
        ST.refresh();
      });
    });
    addEventListener('load', function () { ST.refresh(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
