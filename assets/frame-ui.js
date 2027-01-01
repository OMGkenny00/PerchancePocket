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
  var P = { floats: J.floats.bind(J), used: J.used ? J.used.bind(J) : null, forum: J.forum ? J.forum.bind(J) : null, ready: J.ready ? J.ready.bind(J) : null };
  /* The app keeps its own screen in front until this page can be seen as it should be. */
  var from = Date.now();
  if (P.ready) (function wait() {
    var s = window.__ppSkin, done = s && s() ? s.dressed : document.readyState === 'complete' || (document.readyState === 'interactive' && Date.now() - from > 900);
    if (done || Date.now() - from > 8000) { var told = false, tell = function () { if (!told) { told = true; P.ready(T, 'frame'); } }; requestAnimationFrame(tell); setTimeout(tell, 150); } else setTimeout(wait, 60);
  })();
  /* ---- the forum ----
     Perchance's forum has a bar of its own at the bottom, with a Home that only goes to its first
     page. Here the two menus become one. The app's own bar is drawn exactly over the forum's, and a tap
     on it presses the forum's real button underneath. Nothing inside the forum is changed, so its
     code, which redraws that bar all the time, never trips over this. */
  if (/^\/forum\/?$/.test(location.pathname) && P.forum) (function () {
    var joined = null, ui = null, was = '', card = null;
    /* The same line icons as the app's Home screen (home.html). */
    var ICONS = { home: '<path d="M4 11l8-7 8 7M6 9.500V20h12V9.500"/>', posts: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>', messages: '<path d="M4 5.500h16v11H11l-4 3.500v-3.500H4z"/>',
      alerts: '<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500h4"/>', more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.6"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', add: '<path d="M12 6v12M6 12h12"/>' };
    function svg(n, size) { return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block">' + ICONS[n] + '</svg>'; }
    function seen(e) { var r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.opacity !== '0'; }
    function bar() { return Array.prototype.filter.call(document.querySelectorAll('nav[aria-label="Main"]'), function (n) { return seen(n) && n.querySelector('a[href="#/"]') && n.getBoundingClientRect().top > innerHeight / 2; })[0] || null; }
    function parts(nav) {
      var b = Array.prototype.filter.call(nav.querySelectorAll('button'), function (x) { return /^more$/i.test((x.getAttribute('aria-label') || x.textContent).trim()); })[0];
      return { posts: nav.querySelector('a[href="#/"]'), messages: nav.querySelector('a[href^="#/messages"]'), alerts: nav.querySelector('a[href^="#/notif"],a[href^="#/alerts"]'), more: b, add: nav.querySelector('a[href="#/new"],a[href^="#/new?"]') };
    }
    function solid(c) { return c && c !== 'transparent' && !/,\s*0\)$/.test(c); }
    function back(e) { for (; e; e = e.parentElement) { var c = getComputedStyle(e).backgroundColor; if (solid(c)) return c; } return '#fff'; }
    /* How many new messages or alerts the real button shows: a number, a dot, or nothing. */
    function news(e) {
      var n = /\d+\+?/.exec(e.textContent);
      if (n) return n[0];
      return Array.prototype.some.call(e.querySelectorAll('*'), function (x) { var r = x.getBoundingClientRect(); return !x.closest('svg') && !x.textContent.trim() && !x.firstElementChild && r.width > 3 && r.width < 16 && solid(getComputedStyle(x).backgroundColor); }) ? '\u2022' : '';
    }
    function press(n) { var nav = bar(), e = nav && parts(nav)[n]; if (e) e.click(); }
    var open = false;
    window.addEventListener('pointerdown', function (e) { open = !!card && e.target.closest && !!e.target.closest('#pp-forum'); }, true);
    function build() {
      ui = document.createElement('div'); ui.id = 'pp-forum'; ui.setAttribute('role', 'navigation'); ui.setAttribute('aria-label', 'Forum and app');
      [['home', 'Home'], ['posts', 'Posts'], ['messages', 'Messages'], ['alerts', 'Alerts'], ['more', 'More'], ['add', '']].forEach(function (x) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.n = x[0];
        b.setAttribute('aria-label', x[1] || 'New post');
        b.style.cssText = 'all:unset;box-sizing:border-box;position:relative;flex:1 1 0;min-width:0;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap';
        b.innerHTML = x[0] === 'add' ? '<i style="display:flex;align-items:center;justify-content:center;width:44px;height:36px;border-radius:11px;background:#5F62F1;color:#FFF">' + svg('add', 22) + '</i>' : svg(x[0], 22) + '<span>' + x[1] + '</span><em style="display:none;position:absolute;left:50%;top:7px;margin-left:5px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#5F62F1;color:#FFF;font:600 10px/16px sans-serif;text-align:center"></em>';
        b.onclick = function (e) { e.stopPropagation(); if (x[0] === 'home') P.forum(T, 'home'); else if (x[0] === 'more' && open) { if (popup()) press('more'); drop(); } /* a tap outside may have closed it already */ else { press(x[0]); if (x[0] === 'more') more(); } setTimeout(join, 60); };
        ui.appendChild(b);
      });
    }
    function join() {
      if (document.hidden || !document.body) return;
      var nav = bar(), p = nav && parts(nav);
      if (!nav || !p.posts || !p.more) { if (ui && ui.isConnected) ui.remove(); was = ''; drop(); }
      else {
        if (!ui) build();
        if (!ui.isConnected) { document.documentElement.appendChild(ui); was = ''; }
        var r = nav.getBoundingClientRect(), z = 0, q;
        for (q = nav; q && q !== document.documentElement; q = q.parentElement) z = Math.max(z, parseInt(getComputedStyle(q).zIndex, 10) || 0);
        /* The same size and look as the bar on the app's Home screen: 62 high and a line on top. */
        var look = ['position:fixed;box-sizing:border-box;margin:0;display:flex;align-items:stretch;left:0;right:0;bottom:0;padding:0 8px;height:' + Math.max(63, Math.round(innerHeight - r.top)) + 'px;z-index:' + z + ';background:#0C0C0E;border-top:1px solid #28272C;color:#A8A8B0;font:12px/1.4 Roboto,system-ui,sans-serif', p.add ? 1 : 0];
        ['posts', 'messages', 'alerts', 'more'].forEach(function (n) { var e = p[n]; look.push(e ? [e.getAttribute('aria-current') === 'page' ? 1 : 0, n === 'posts' || n === 'more' ? '' : news(e)].join('|') : ''); });
        var now = look.join('~');
        if (now !== was) {
          was = now;
          ui.style.cssText = look[0];
          var b = ui.children;
          for (var i = 1; i < 5; i++) {
            var v = look[i + 1].split('|'), m = b[i].querySelector('em');
            b[i].style.display = look[i + 1] ? 'flex' : 'none'; b[i].style.color = v[0] === '1' ? '#EDEDEF' : '#A8A8B0'; b[i].querySelector('svg').style.color = v[0] === '1' ? '#A5B4FC' : '';
            m.style.display = v[1] ? 'block' : 'none'; m.textContent = v[1] === '\u2022' ? '' : v[1] || '';
          }
          b[5].style.display = p.add ? 'flex' : 'none';
        }
      }
      var on = !!ui && ui.isConnected;
      if (on !== joined) { joined = on; P.forum(T, on ? 'joined' : 'apart'); }
    }
    /* The app's menu sits on top of what the forum's More opens, as one more row. */
    function popup() {
      var rows = Array.prototype.filter.call(document.querySelectorAll('a,button,[role=menuitem]'), function (x) { return !x.closest('#pp-forum,#pp-app-row,main') && /^Settings$/i.test(x.textContent.trim()) && seen(x); }), e = rows[rows.length - 1];
      if (!e) return null;
      var row = e;
      while (e.parentElement && e !== document.body && !(solid(getComputedStyle(e).backgroundColor) && e.getBoundingClientRect().height > 90)) e = e.parentElement;
      return e === document.body || !e.parentElement ? null : { box: e, row: row };
    }
    var round = 0;
    function drop() { round++; if (card) card.remove(); card = null; }
    /* The forum closes its pop-up, and may swallow the tap, when you touch anything outside it. This script
       runs before the forum's, so it takes touches on the card first, by place: even a layer on top of it
       doesn't matter. Nothing else is touched. */
    var held = false, quiet = 0, spot = null;
    function inCard(e) {
      var t = e.changedTouches ? e.changedTouches[0] : e, r = card ? card.getBoundingClientRect() : Date.now() < quiet ? spot : null;
      return !!r && !!t && t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top && t.clientY <= r.bottom;
    }
    function openApp() {
      held = false; quiet = Date.now() + 500; spot = card.getBoundingClientRect(); /* the rest of this tap is still to come */
      drop();
      P.forum(T, 'menu');
      setTimeout(function () { if (popup()) press('more'); }, 60);
    }
    ['touchstart', 'pointerdown', 'mousedown', 'touchend', 'pointerup', 'mouseup', 'click', 'pointercancel', 'touchcancel'].forEach(function (n) {
      window.addEventListener(n, function (e) {
        if (!e.isTrusted) return; /* press() */
        var mine = (n === 'click' && !e.detail ? !!card && card.contains(e.target) : inCard(e));
        if (!held && !mine) return;
        e.stopImmediatePropagation();
        if (n === 'click' && e.cancelable) e.preventDefault();
        if (/down|start/.test(n)) held = mine && !!card;
        else if (/cancel/.test(n)) { if (n === 'pointercancel') held = false; }
        else if (n === 'pointerup') { if (held && mine && card) openApp(); held = false; }
        else if (n === 'click' && mine && card) openApp(); /* a screen reader or keyboard */
      }, { capture: true, passive: n !== 'click' });
    });
    function more() {
      var tries = 0, mine = ++round;
      (function look() {
        if (mine !== round) return;
        var p = popup();
        if (!p) {
          if (card) { if (held) setTimeout(look, 120); else drop(); return; }
          if (++tries < 12) setTimeout(look, 40); else P.forum(T, 'menu'); /* nothing opened, so go straight to the app's menu */
          return;
        }
        var r = p.box.getBoundingClientRect(), c = getComputedStyle(p.box), t = getComputedStyle(p.row);
        if (!card) {
          card = document.createElement('button'); card.id = 'pp-app-row'; card.type = 'button';
          card.innerHTML = svg('menu', 18) + '<span>App menu</span>';
          document.documentElement.appendChild(card);
        }
        var z = 0; for (var q = p.box; q; q = q.parentElement) z = Math.max(z, parseInt(getComputedStyle(q).zIndex, 10) || 0);
        card.style.cssText = 'all:unset;position:fixed;box-sizing:border-box;display:flex;align-items:center;gap:10px;cursor:pointer;height:46px;padding:0 15px;left:' + r.left + 'px;width:' + r.width + 'px;top:' + Math.max(4, r.top - 52) + 'px;z-index:' + (z + 1) + ';background:' + back(p.box) + ';color:' + t.color + ';border:' + (parseFloat(c.borderTopWidth) ? c.borderTopWidth + ' solid ' + c.borderTopColor : '1px solid rgba(128,128,128,.3)') + ';border-radius:' + c.borderTopLeftRadius + ';font:500 ' + t.fontSize + '/1.3 ' + c.fontFamily + ';box-shadow:' + c.boxShadow;
        setTimeout(look, 120);
      })();
    }
    window.addEventListener('message', function (e) { if (e.source === window.top && e.origin === 'https://perchance.org' && e.data && e.data.ppForum) location.hash = '#/'; });
    var soon = 0;
    new MutationObserver(function (l) {
      if (!soon && l.some(function (r) { return !(r.target.closest && r.target.closest('#pp-forum,#pp-app-row')); })) soon = setTimeout(function () { soon = 0; join(); }, 90);
    }).observe(document, { childList: true, subtree: true });
    window.addEventListener('hashchange', function () { setTimeout(join, 30); });
    window.addEventListener('scroll', function () { if (!soon) soon = setTimeout(function () { soon = 0; join(); }, 60); }, { passive: true, capture: true });
    setInterval(join, 1000); window.addEventListener('resize', join);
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
