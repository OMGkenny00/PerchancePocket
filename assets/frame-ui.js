/* Runs inside generators, but only changes Perchance's own tools (the list in skin.js). Pages made
   by the community are always left exactly as their makers built them.
   Moves Perchance's usual floating buttons (comments, feedback, full
   screen and so on) into the app's menu. Only these known ones: a game's touch controls or a
   chat's send button also float, and hiding those would break the page. */
(function () {
  if (window === window.top || window.parent !== window.top || window.__ppFloats) return;
  Object.defineProperty(window, '__ppFloats', { value: true });
  var T = '%TOKEN%', J = window.SparkdeckPage, on = %FLOATS%, found = [], last = '';
  if (!J) return;
  var ours = !!window.__ppSkin; /* set by skin.js, just before this runs */
  if (!ours) on = false;
  /* Kept from the start, so a page can't swap these for its own versions. */
  var P = { floats: J.floats.bind(J), used: J.used ? J.used.bind(J) : null, ready: J.ready ? J.ready.bind(J) : null };
  /* The app keeps its own screen in front until this page can be seen as it should be. */
  var from = Date.now();
  if (P.ready) (function wait() {
    var s = window.__ppSkin, done = s && s() ? s.dressed : document.readyState === 'complete' || (document.readyState === 'interactive' && Date.now() - from > 900);
    if (done || Date.now() - from > 8000) { var told = false, tell = function () { if (!told) { told = true; P.ready(T, 'frame'); } }; requestAnimationFrame(tell); setTimeout(tell, 150); } else setTimeout(wait, 60);
  })();
  var NAMES = [[/comment|\u{1F4AC}/iu, 'Comments'], [/feedback|\u{1F5E8}/iu, 'Feedback'], [/full ?screen|^\u21F1/iu, 'Full screen'],
    [/scroll to top|^\u{1F51D}/iu, 'Back to top'], [/gallery/i, 'Gallery']];
  function name(e) {
    var t = ((e.textContent || '').trim() || e.title || e.getAttribute('aria-label') || '').slice(0, 40);
    if (!t || t.length > 32) return null;
    var n = NAMES.find(function (x) { return x[0].test(t); });
    return n && n[1];
  }
  function floating(e) {
    for (; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return e;
    return null;
  }
  function small(e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height <= 70; }
  function hide(f) { f.was = [f.box.style.getPropertyValue('display'), f.box.style.getPropertyPriority('display')]; f.box.style.setProperty('display', 'none', 'important'); f.hidden = true; }
  function show(f) { if (!f.hidden) return; if (f.was[0]) f.box.style.setProperty('display', f.was[0], f.was[1]); else f.box.style.removeProperty('display'); f.hidden = false; }
  function scan() {
    if (!document.body || document.hidden) return;
    found = found.filter(function (f) { return f.box.isConnected && f.el.isConnected; });
    if (on) {
      Array.prototype.slice.call(document.body.querySelectorAll('button,a,[onclick],[role=button]'), 0, 600).forEach(function (e) {
        if (found.some(function (f) { return f.el === e || f.box.contains(e); })) return;
        /* Light and dark are the app's own setting, so Perchance's button for it goes. */
        if (/^\s*[\u{1F303}-\u{1F307}\u{1F311}-\u{1F31E}\u2600]\uFE0F?\s*$/u.test(e.textContent)) { e.style.setProperty('display', 'none', 'important'); return; }
        var n = name(e), b = n && floating(e);
        if (!b || !small(b) || b.querySelector('input:not([type=hidden]),textarea,select,canvas')) return;
        /* A floating row may hold another button too. Then hide just this one. With more than that it's
           the page's own menu bar, so leave it whole. */
        var others = Array.prototype.filter.call(b.querySelectorAll('button,a,[onclick],[role=button]'), function (o) { return o !== e && !o.contains(e) && !e.contains(o) && !name(o); }).length;
        if (others > 1) return;
        found.push({ el: e, box: others ? e : b, name: n });
      });
      found.forEach(function (f) { if (!f.hidden && !f.busy && small(f.box)) hide(f); });
    }
    var list = JSON.stringify(on ? found.map(function (f) { return f.name; }) : []);
    if (list !== last) { last = list; P.floats(T, list); }
  }
  /* Tells the app you've typed here, so it won't close this page to make room for another. */
  window.addEventListener('input', function (e) { if (e.isTrusted && P.used) P.used(T); }, { capture: true, once: true });
  window.addEventListener('message', function (e) {
    if (e.source !== window.top || e.origin !== 'https://perchance.org' || !e.data) return;
    if (ours && typeof e.data.ppFloats === 'boolean') { on = e.data.ppFloats; if (!on) { found.forEach(show); found = []; } scan(); }
    if (typeof e.data.ppFloat === 'number') {
      var f = found[e.data.ppFloat];
      if (!f) return;
      show(f);
      f.busy = true;
      f.el.click();
      /* If it opened something of its own, leave that alone until it is closed again. */
      setTimeout(function () { f.busy = false; scan(); }, 1200);
    }
  });
  setInterval(scan, 1500);
  window.addEventListener('load', scan);
})();
