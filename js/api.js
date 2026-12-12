/* ZOR Fitness: Supabase connection and helpers shared by every page.
   The publishable key is meant to be public: Row Level Security in the database
   decides what each signed-in person can read or change. */
(function () {
  var SUPABASE_URL = 'https://toeioecpbxgyhklochry.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_uoGGgzhqGYQxm4rS934phA_gyCn0avi';
  var TZ = 'Asia/Karachi';
  var DAY = 86400000;
  var client = null;

  // "Keep me signed in" picks where the session is stored
  function store() { return localStorage.getItem('zor.remember') === 'no' ? sessionStorage : localStorage; }
  function sb() {
    if (!client) client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storage: store(), persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }

  // Dates are handled as YYYY-MM-DD strings in gym time (Pakistan, UTC+5)
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); }
  function toT(s) { var a = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); }
  function toS(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return toS(toT(s) + n * DAY); }
  function addMonths(s, n) { var d = new Date(toT(s)); return toS(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate())); }
  function diffDays(a, b) { return Math.round((toT(a) - toT(b)) / DAY); }
  function weekday(s) { return (new Date(toT(s)).getUTCDay() + 6) % 7; } // 0 = Monday
  function fmt(s, o) { return s ? new Date(toT(s)).toLocaleDateString('en-GB', Object.assign({ day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }, o || {})) : 'Never'; }
  function longToday() { return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }); }
  function hourNow() { return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hour12: false }).format(new Date())); }
  function time12(t) { if (!t) return ''; var p = String(t).split(':'), h = +p[0], m = p[1]; return (h % 12 || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function greet(name) { var h = hourNow(), w = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; return w + ', ' + String(name || '').split(' ')[0]; }

  function rs(n) { return 'Rs ' + Math.round(n || 0).toLocaleString('en-US'); }
  function ini(n) { return String(n || '?').split(/\s+/).filter(Boolean).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function wa(phone, text) {
    var d = String(phone || '').replace(/\D/g, '');
    if (d.indexOf('0') === 0) d = '92' + d.slice(1);
    return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  // Plans and fee status
  var MONTHS = { Monthly: 1, Quarterly: 3, Yearly: 12 };
  function planFee(set, plan) { return plan === 'Yearly' ? set.yearly_fee : plan === 'Quarterly' ? set.quarterly_fee : set.monthly_fee; }
  function periodAmount(set, plan, withTrainer) { return planFee(set, plan) + (withTrainer ? set.pt_fee * MONTHS[plan] : 0); }
  // paid: covered; due: ends within 7 days or just ended; def: unpaid for longer than the grace period
  function feeStatus(set, m) {
    var t = today(), grace = set.defaulter_days || 30;
    var start = m.last_payment || m.join_date;
    var due = m.last_payment ? addMonths(m.last_payment, MONTHS[m.plan] || 1) : m.join_date;
    var left = diffDays(due, t);
    var s = left < -grace ? 'def' : left <= 7 ? 'due' : 'paid';
    var periods = s === 'def' ? Math.floor(-left / (30 * (MONTHS[m.plan] || 1))) + 1 : 0;
    var period = periodAmount(set, m.plan, !!m.trainer_id);
    return {
      s: s, due: due, left: left, overdue: Math.max(0, -left), start: start, period: period, owed: period * Math.max(periods, s === 'def' ? 1 : 0),
      label: s === 'def' ? 'Defaulter' : s === 'due' ? (left < 0 ? 'Overdue' : 'Due soon') : 'Paid', cls: 'b-' + s
    };
  }

  // Feedback
  var toastTimer;
  function toast(msg, bad) {
    var el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.className = 'toast' + (bad ? ' bad' : ''); el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 3600);
  }
  function errText(e) {
    var m = (e && (e.message || e.error_description || e.error)) || String(e);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Can't reach the server. Check your internet connection and try again.";
    if (/JWT|session/i.test(m)) return 'Your session has expired. Log in again.';
    return m;
  }

  // Defaulter alert: two beeps and the screen flashes red twice
  var actx;
  function alarm(sound) {
    var el = document.createElement('div'); el.className = 'alarm'; el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, 1300);
    if (sound === false) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t0 = actx.currentTime + 0.02;
      [0, 0.6].forEach(function (off) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t0 + off);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + off + 0.02);
        g.gain.setValueAtTime(0.22, t0 + off + 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.38);
        o.connect(g); g.connect(actx.destination); o.start(t0 + off); o.stop(t0 + off + 0.4);
      });
    } catch (e) { /* no audio available */ }
  }

  // Custom fee-defaulter sound (admin dashboard). One preloaded <audio> element is reused:
  // a new click restarts it from the start, so clicks never layer on top of each other.
  // Ogg Opus where the browser plays it, AAC (.m4a) for older Safari on iPhone and Mac.
  var defAudio = null;
  function defaulterAudio() {
    if (defAudio || typeof Audio === 'undefined') return defAudio;
    var a = new Audio();
    a.preload = 'auto';
    a.src = a.canPlayType('audio/ogg; codecs="opus"') ? 'assets/sounds/fee-defaulters.ogg' : 'assets/sounds/fee-defaulters.m4a';
    a.addEventListener('error', function () { defAudio = null; }); // missing or unplayable file: try again on the next click
    defAudio = a;
    return a;
  }
  function defaulterSound(on) {
    if (on === false) return;
    var a = defaulterAudio(); if (!a) return;
    try { a.pause(); a.currentTime = 0; } catch (e) { /* not loaded yet */ }
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* blocked by the browser or no audio output: stay silent */ });
  }
  // Release the audio when the page goes away (it is recreated if the page comes back from the cache)
  addEventListener('pagehide', function () {
    if (!defAudio) return;
    defAudio.pause(); defAudio.removeAttribute('src'); defAudio.load(); defAudio = null;
  });

  // Auth
  function dash(role) { return role === 'admin' ? 'admin.html' : role === 'staff' ? 'staff.html' : 'member.html'; }
  async function profile() {
    var r = await sb().auth.getUser();
    if (r.error || !r.data.user) return null;
    var p = await sb().from('profiles').select('id, role, full_name').eq('id', r.data.user.id).maybeSingle();
    return p.data ? Object.assign({ email: r.data.user.email }, p.data) : null;
  }
  // Call at the top of a dashboard: sends anyone without the right role to the right place
  async function guard(role) {
    var p = await profile();
    if (!p) { location.replace('login.html'); throw new Error('signed out'); }
    if (p.role !== role) { location.replace(dash(p.role)); throw new Error('wrong role'); }
    return p;
  }
  async function signOut() { try { await sb().auth.signOut(); } catch (e) {} location.href = 'login.html'; }
  async function settings() {
    var r = await sb().from('settings').select('*').eq('id', 1).maybeSingle();
    return r.data || { gym_name: 'ZOR Fitness', whatsapp: '0312 2191760', monthly_fee: 5000, quarterly_fee: 13500, yearly_fee: 48000, pt_fee: 8000, defaulter_days: 30, sound_on: true };
  }
  // Edge functions return { error } with a readable message on failure
  async function fn(name, body) {
    var r = await sb().functions.invoke(name, { body: body });
    if (r.error) {
      var msg = r.error.message;
      try { var j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    return r.data;
  }

  // Modal helpers: one modal at a time, Escape or the backdrop closes it
  function openModal(html, opts) {
    closeModal();
    var ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'modal';
    ov.innerHTML = '<div class="modal' + (opts && opts.danger ? ' danger' : '') + '" role="dialog" aria-modal="true" aria-labelledby="mt">' + html + '</div>';
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) closeModal(); });
    document.body.appendChild(ov);
    var f = ov.querySelector('[autofocus], input, select, button'); if (f) f.focus();
    return ov;
  }
  function closeModal() { var m = document.getElementById('modal'); if (m) m.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = label || 'Saving…'; }
    else { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
  }

  window.ZOR = {
    sb: sb, reset: function () { client = null; }, today: today, addDays: addDays, addMonths: addMonths, diffDays: diffDays, weekday: weekday, toT: toT, toS: toS,
    fmt: fmt, longToday: longToday, time12: time12, greet: greet, rs: rs, ini: ini, esc: esc, wa: wa,
    MONTHS: MONTHS, planFee: planFee, periodAmount: periodAmount, feeStatus: feeStatus,
    toast: toast, errText: errText, alarm: alarm, defaulterSound: defaulterSound, preloadDefaulterSound: defaulterAudio, dash: dash, profile: profile, guard: guard, signOut: signOut,
    settings: settings, fn: fn, openModal: openModal, closeModal: closeModal, busy: busy
  };
})();
