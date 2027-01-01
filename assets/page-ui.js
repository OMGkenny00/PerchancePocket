/* Runs in Perchance's outer page only. Takes Perchance's top bar away, lists its buttons for the
   app's menu and presses them on request. Shows Perchance's own login, account and settings
   windows full screen in the app's style, and gives the AI helper the app's own chat screen
   (ai-ui.js, included below). account-ui.js does the same for the account windows. Perchance's code still does all the work: what is typed goes
   straight into Perchance's own boxes, and this script never reads it.
   It finds things by what they say and where they are, not by Perchance's internal names, and it
   looks inside shadow DOM, so it should survive most site updates. */
(function () {
  if (window !== window.top || window.__sparkUI || !/^(www\.)?perchance\.org$/.test(location.host)) return;
  var T = '%TOKEN%', P = window.SparkdeckPage, hide = %HIDE%;
  var bar = null, left = null, how = 'not found', tool = null, toolHow = '', toolTaps = 0, toolAt = 0, covered = null;
  var want = null, shown = null, wasEditing = null, queued = false;

  /* Perchance's page stays see-through until it has the app's look, so not even its first picture shows. */
  var curtain = null;
  function draw(on) {
    if (on && !curtain && P && P.ready) try {
      curtain = new CSSStyleSheet(); curtain.replaceSync('html{background:#0C0C0E!important}body{opacity:0!important}');
      document.adoptedStyleSheets = document.adoptedStyleSheets.concat(curtain);
      setTimeout(function () { draw(false); }, 7000);
    } catch (e) { curtain = null; }
    if (!on && curtain) { var c = curtain; curtain = null; document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function (x) { return x !== c; }); }
  }
  draw(true);

  /* ---- shadow DOM aware helpers ---- */
  var closed = new WeakMap(), watched = new WeakSet(), attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function () {
    var r = attach.apply(this, arguments);
    closed.set(this, r); queue();
    return r;
  };
  function shadow(e) { return e.shadowRoot || closed.get(e) || null; }
  function up(e) { var p = e.parentNode; return !p ? null : p.nodeType === 11 ? p.host || null : p.nodeType === 1 ? p : null; }
  function kids(e) { var s = shadow(e); return (s ? Array.from(s.children) : []).concat(Array.from(e.children)); }
  function has(a, b) { for (; b; b = up(b)) if (a === b) return true; return false; }
  function walk(e, fn) {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) return false;
    if (fn(e)) return true;
    if (e.id === 'aiAgentMsgsEl' || (e.classList && e.classList.contains('cm-scroller'))) return false; /* the chat and the code: thousands of pieces, and nothing to find */
    var s = shadow(e);
    if (s && !watched.has(s)) { watched.add(s); observer.observe(s, { childList: true, subtree: true }); }
    return kids(e).some(function (k) { return walk(k, fn); });
  }
  /* Everything on the page, listed once per round of work instead of once per question. */
  var listed = null;
  function all(test) {
    var l = listed;
    if (!l) { l = []; if (document.body) walk(document.body, function (e) { l.push(e); }); if (listing) listed = l; }
    return l.filter(function (e) { return e.isConnected && test(e); });
  }
  var listing = false;
  function common(a, b) { while (a && !has(a, b)) a = up(a); return a; }
  function box(e) { return e.getBoundingClientRect(); }

  function own(e, pseudo) {
    var s = '';
    e.childNodes.forEach(function (n) { if (n.nodeType === 3) s += n.data; });
    s = s.replace(/\s+/g, ' ').trim();
    if (!s && pseudo && !kids(e).length) {
      s = ['::before', '::after'].map(function (w) {
        var c = getComputedStyle(e, w).content;
        return /^["']/.test(c) ? c.slice(1, -1) : '';
      }).join('').trim();
    }
    return s;
  }
  function text(e) { return [own(e, true)].concat(kids(e).map(text)).filter(Boolean).join(' ').trim(); }
  function clean(s) { return s.replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim(); }
  /* Only what can be seen: Perchance keeps earlier windows on the page, hidden. */
  function shownText(e) { return getComputedStyle(e).display === 'none' ? '' : [own(e, true)].concat(kids(e).map(shownText)).filter(Boolean).join(' ').trim(); }
  function wordy(s) { return /[\p{L}\p{N}]/u.test(s); }
  function holdsPage(e) {
    var found = false;
    walk(e, function (x) { return (found = /^(IFRAME|TEXTAREA|CANVAS)$/.test(x.tagName) || x.isContentEditable); });
    return found;
  }

  /* ---- changing styles in a way that can be undone ---- */
  var saved = new Map();
  function style(e, props) {
    if (!saved.has(e)) saved.set(e, {});
    var was = saved.get(e);
    Object.keys(props).forEach(function (k) {
      if (!(k in was)) was[k] = [e.style.getPropertyValue(k), e.style.getPropertyPriority(k)];
      e.style.setProperty(k, props[k], 'important');
    });
  }
  function restore(e) {
    var was = saved.get(e);
    if (!was) return;
    Object.keys(was).forEach(function (k) { if (was[k][0]) e.style.setProperty(k, was[k][0], was[k][1]); else e.style.removeProperty(k); });
    saved.delete(e);
  }

  /* ---- the app's look ---- */
  var ICON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='32 29 46 50' fill='none' stroke-linecap='round' stroke-linejoin='round' stroke-width='3'%3E%3Cpath d='M42.500 34.500 37 36.300a5 5 0 0 0-3.200 6.300l9.200 28.200a5 5 0 0 0 1.500 2.200' stroke='%238C8C98'/%3E%3Crect x='45' y='32' width='31' height='44' rx='5.500' stroke='%23EDEDEF'/%3E%3Cpath d='M60.500 43.500c1 7 3 9.200 9 10.500-6 1.300-8 3.500-9 10.500-1-7-3-9.200-9-10.500 6-1.300 8-3.500 9-10.500z' stroke='%23A5B4FC' stroke-width='2.600'/%3E%3C/svg%3E\")";
  var FONT = 'Roboto,system-ui,sans-serif';
  var THEME = `
[data-pp=sheet]{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:76px 24px 40px!important;box-sizing:border-box!important;background:#0C0C0E!important;opacity:1!important;transform:none!important;overflow:auto!important;border:0!important;border-radius:0!important;box-shadow:none!important;z-index:2147483000!important;flex-direction:column!important;justify-content:flex-start!important;align-items:stretch!important;color:#EDEDEF!important;text-align:left!important}
[data-pp=wrap],[data-pp=content]{position:static!important;width:auto!important;height:auto!important;max-width:440px!important;max-height:none!important;min-height:0!important;margin:0 auto!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;transform:none!important;overflow:visible!important}
[data-pp=content]{display:flex!important;flex-direction:column!important;align-items:stretch!important}
[data-pp-body] [data-pp-btn][data-pp-label]{font-size:0!important}
[data-pp-body] [data-pp-btn]::after{font-size:16px!important}
[data-pp-body] p::first-letter{text-transform:uppercase}
[data-pp=tuck]{display:none!important}
[data-pp-body],[data-pp-body] *{font-family:${FONT}!important;letter-spacing:0!important}
[data-pp-body]::before{content:attr(data-pp-title);order:-1;display:block;padding-top:76px;margin:0 0 20px;font:600 26px/1.2 ${FONT};color:#EDEDEF;background:${ICON} no-repeat 0 0/58px 60px}
[data-pp-body]>*{background:none!important;border:0!important;padding:0!important;margin:0 0 14px!important;width:auto!important;height:auto!important;font-size:15px!important;line-height:1.5!important;color:#A8A8B0!important}
[data-pp-body] p{margin:0 0 10px!important}
[data-pp-body] b,[data-pp-body] strong{color:#EDEDEF!important;font-weight:500!important}
[data-pp-body] [data-pp-field]{display:block!important;width:100%!important;min-height:52px!important;box-sizing:border-box!important;margin:0 0 12px!important;padding:0 16px!important;background:#151517!important;border:1px solid #3A393F!important;border-radius:12px!important;color:#EDEDEF!important;font-size:16px!important;outline:0!important;box-shadow:none!important}
[data-pp-body] textarea[data-pp-field]{padding:14px 16px!important}
[data-pp-body] input:focus,[data-pp-body] textarea:focus{border-color:#5F62F1!important}
[data-pp-body] ::placeholder{color:#8C8C98!important;opacity:1!important}
[data-pp-body] [data-pp-btn]{display:block!important;float:none!important;width:100%!important;min-height:52px!important;height:auto!important;box-sizing:border-box!important;margin:0 0 12px!important;padding:12px 16px!important;border:1px solid #3A393F!important;border-radius:12px!important;background:none!important;color:#EDEDEF!important;font-size:16px!important;line-height:1.5!important;text-align:center!important;box-shadow:none!important}
[data-pp-body] [data-pp-main]{background:#5F62F1!important;border-color:#5F62F1!important;color:#FFF!important;font-weight:500!important}
[data-pp-body] [data-pp-stack]{display:flex!important;flex-direction:column-reverse!important}
[data-pp-body] a{color:#A5B4FC!important;text-decoration:underline!important;text-underline-offset:3px!important}
[data-pp-body] ul,[data-pp-body] ol{list-style:none!important;margin:0!important;padding:0!important}
[data-pp-body] li{margin:0!important;padding:0!important;list-style:none!important}
[data-pp-body] li::marker{content:''}
[data-pp-body] [data-pp-row]{display:block!important;width:100%!important;box-sizing:border-box!important;margin:0!important;padding:16px 0!important;border:0!important;border-top:1px solid #28272C!important;border-radius:0!important;background:none!important;color:#EDEDEF!important;font-size:17px!important;text-align:left!important;text-decoration:none!important}
[data-pp-body] [data-pp-row]::first-letter{text-transform:uppercase}
[data-pp-body] [data-pp-row=danger]{color:#FF9B8F!important}
[data-pp=sheet][data-pp-win]{padding-top:14px!important}
[data-pp-win] [data-pp-body]::before,[data-pp-win][data-pp-body]::before{padding:0 80px 0 44px;min-height:44px;line-height:44px;margin:0 0 22px;font-size:22px;background-size:auto 32px;background-position:0 6px}
[data-pp-win] [data-pp-row]{padding:17px 26px 17px 0!important;border-top:0!important;border-bottom:1px solid #1C1B20!important;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 16' fill='none' stroke='%235C5B63' stroke-width='1.800' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 2l6 6-6 6'/%3E%3C/svg%3E") no-repeat right 6px center/8px 13px!important}
[data-pp-win] [data-pp-row][data-pp-label]{font-size:0!important}
[data-pp-win] [data-pp-row][data-pp-label]::after{font:400 17px/1.4 ${FONT}!important;color:inherit!important}
[data-pp-win] [data-pp-note]{font-size:0!important;margin:0 0 14px!important}
[data-pp-win] [data-pp-note]>*{display:none!important}
[data-pp-win] [data-pp-note]::after{content:attr(data-pp-note);font:15px/1.5 ${FONT};color:#A8A8B0;overflow-wrap:anywhere}
[data-pp=helper]{background:#0C0C0E!important;color:#EDEDEF!important}
[data-pp=helper],[data-pp=helper] :not(code):not(pre){font-family:${FONT}!important}
[data-pp-tool]{display:none!important}
[data-pp=helper] :is(input:not([type=checkbox],[type=file]),select){min-height:38px!important;box-sizing:border-box!important;padding:0 12px!important;background:#151517!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:10px!important;font-size:15px!important;box-shadow:none!important;outline:0!important}
[data-pp=helper] input:focus{border-color:#5F62F1!important}
[data-pp=helper] ::placeholder{color:#8C8C98!important;opacity:1!important}
[data-pp-tone=flat]{background:#0C0C0E!important;border-color:#1C1B20!important}
[data-pp-tone=line]{background:#1C1B20!important;border-color:#1C1B20!important}
[data-pp-tone=card]{background:#151517!important;border:1px solid #28272C!important;border-radius:18px!important;box-shadow:none!important;color:#EDEDEF!important}
[data-pp-tone=card],[data-pp-tone=card] *{font-family:${FONT}!important}
[data-pp-tone=item]{background:#19181D!important;border:1px solid #3A393F!important;border-radius:12px!important;box-shadow:none!important;color:#EDEDEF!important}
[data-pp-tone=item]:active{background:#24233A!important}
[data-pp-tone=in]{background:none!important}
[data-pp-inks=soft]{color:#A8A8B0!important}
[data-pp-inks=main]{color:#EDEDEF!important}
[data-pp=helper] textarea{padding:12px 14px!important;background:#151517!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:12px!important;font-size:16px!important;box-shadow:none!important;outline:0!important}
[data-pp=helper] textarea:focus{border-color:#5F62F1!important}
[data-pp=helper] button{background:#151517!important;color:#EDEDEF!important;border:1px solid #28272C!important;border-radius:10px!important;box-shadow:none!important;min-height:38px!important;text-shadow:none!important}
[data-pp=helper] button:disabled{color:#5C5B63!important;opacity:1!important}
[data-pp=helper] [data-pp-main]{background:#5F62F1!important;border-color:#5F62F1!important;color:#FFF!important;font-size:15px!important;font-weight:500!important}
[data-pp-label]{font-size:0!important}
[data-pp-label]>*{display:none!important}
[data-pp-label]::after{content:attr(data-pp-label)!important;font:500 14px/1.3 ${FONT}!important;white-space:nowrap}
[data-pp-label]::before{content:none!important}
[role=menu]{background:#19181D!important;border:1px solid #28272C!important;border-radius:14px!important;color:#EDEDEF!important;font-family:${FONT}!important;z-index:2147482000!important}
[role=menu] [role=menuitem]{color:#EDEDEF!important;background:none!important;min-height:46px!important;padding:10px 18px!important}
#pp-head{position:fixed;left:0;right:0;top:0;height:50px;box-sizing:border-box;display:flex;align-items:center;gap:4px;padding:0 6px 0 18px;background:#0C0C0E;border:1px solid #28272C;border-width:0 0 1px;color:#EDEDEF;font:500 16px ${FONT};z-index:7}
#pp-head b{flex:1;font-weight:500}
#pp-head button,#pp-close{height:44px;padding:0 12px;border:0;background:none;color:#A8A8B0;font:15px ${FONT}}
#pp-load{position:fixed;inset:0;z-index:2147480500;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:32px;box-sizing:border-box;background:#0C0C0E;color:#A8A8B0;font:16px/1.5 ${FONT};text-align:center}
#pp-load button{width:100%;max-width:320px;min-height:50px;border:1px solid #3A393F;border-radius:12px;background:none;color:#EDEDEF;font:16px ${FONT}}
#pp-wait{position:fixed;inset:0;z-index:2147482500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px;box-sizing:border-box;background:#0C0C0E;color:#A8A8B0;font:16px/1.5 ${FONT};text-align:center}
#pp-wait::before{content:'';width:62px;height:66px;background:${ICON} no-repeat center/contain}
#pp-wait button{min-height:48px;padding:0 24px;border:1px solid #3A393F;border-radius:12px;background:none;color:#EDEDEF;font:16px ${FONT}}
#pp-close{position:fixed;top:12px;right:12px;color:#EDEDEF;z-index:2147483001}`;
  function dress(root) {
    if (root.nodeType === 9) root = root.head || root.documentElement;
    if (!root || root.querySelector('style[data-pp-theme]')) return;
    var st = document.createElement('style');
    st.setAttribute('data-pp-theme', '');
    st.textContent = THEME;
    root.appendChild(st);
  }
  function set(e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  var marks = ['data-pp', 'data-pp-body', 'data-pp-title', 'data-pp-btn', 'data-pp-main', 'data-pp-row', 'data-pp-field', 'data-pp-stack', 'data-pp-label', 'data-pp-win', 'data-pp-note', 'data-pp-tone', 'data-pp-inks'];
  function undress(e) { walk(e, function (x) { marks.forEach(function (m) { x.removeAttribute(m); }); return false; }); }
  function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* ---- Perchance's own windows (login, account, settings...), shown as app screens ---- */
  var TITLES = { login: 'Log in', account: 'Account', settings: 'Generator settings', backups: 'Backups', save: 'Save generator', listed: 'Listing' };
  var sheet = null, sheetWatch = null, looking = 0, tucked = null;
  function seen(e) {
    var r = box(e);
    if (r.width < 60 || r.height < 20) return false;
    var c = getComputedStyle(e);
    return c.visibility !== 'hidden' && c.display !== 'none' && c.opacity !== '0';
  }
  function hasControls(e) {
    var yes = false;
    walk(e, function (x) { return (yes = /^(INPUT|BUTTON|A|TEXTAREA|SELECT)$/.test(x.tagName) || getComputedStyle(x).cursor === 'pointer'); });
    return yes;
  }
  function heavy(e) { return all(function (x) { return (x.tagName === 'IFRAME' || x.matches('.cm-editor,.CodeMirror')) && has(e, x); }).length > 0; }
  /* The biggest window that wasn't there before. */
  function newWindow(before, skip, floating) {
    var fresh = all(function (e) { return !before.has(e) && seen(e); });
    var tops = fresh.filter(function (e) {
      return fresh.indexOf(up(e)) < 0 && !(bar && has(bar, e)) && !(skip && has(skip, e)) && e.getAttribute('role') !== 'menu' && !/^pp-/.test(e.id) &&
        (!floating || /fixed|absolute/.test(getComputedStyle(e).position)) && hasControls(e) && !heavy(e) && !isCheck(e);
    });
    tops.sort(function (a, b) { return box(b).width * box(b).height - box(a).width * box(a).height; });
    return tops[0] && box(tops[0]).height > 60 ? tops[0] : null;
  }
  /* Runs fn as soon as the page changes, before the change is drawn, so a window of Perchance's
     never shows in its own look first. Returns a function that ends it. */
  function eager(fn) {
    var rest = 0, mo = new MutationObserver(function (list) {
      if (performance.now() < rest) return;
      if (!list.some(function (r) { var t = r.target; return t.closest && !t.closest('[id^=pp-],.cm-editor,.aa-md') && (r.type === 'attributes' || r.addedNodes.length); })) return;
      var at = performance.now();
      fn();
      rest = performance.now() + (performance.now() - at) * 2;
    });
    mo.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    return function () { mo.disconnect(); };
  }
  /* Presses a bar button, then takes over whatever window Perchance opens in answer. */
  var unlook = null;
  function calm() { clearInterval(looking); clearInterval(following); if (unlook) unlook(); unlook = null; }
  function present(kind, press, skip) {
    calm();
    if (tucked) { restore(tucked); tucked = null; }
    var before = new Set(all(seen));
    var tries = 0, over = false, early = null;
    function look() {
      if (over) return;
      var top = newWindow(before, skip);
      if (!top) return;
      over = true; early(); clearInterval(looking);
      open(kind, top, before);
    }
    early = unlook = eager(look);
    if (!press()) { early(); return false; }
    looking = setInterval(function () {
      look();
      if (!over && ++tries > 18) { over = true; early(); clearInterval(looking); if (P) P.sheet(T, 'none'); }
    }, 90);
    return true;
  }
  /* ---- Perchance's small windows in the editor (drafts, confirmations): the app's colours ---- */
  function shade(c) { var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c); return m ? { a: m[4] === undefined ? 1 : +m[4], l: (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255 } : { a: 0, l: 0 }; }
  function unsign(e) { /* the symbol in front of the words */
    e.childNodes.forEach(function (n) {
      if (n.nodeType !== 3 || !/^\s*[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/u.test(n.data)) return;
      var t = n.data.replace(/^\s*[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\s]+/u, '');
      if (wordy(t) || !wordy(clean(text(e)))) n.data = t || n.data;
      else n.data = '';
    });
  }
  function soften(win) {
    dress(document); dress(win.getRootNode());
    var card = null;
    walk(win, function (e) {
      if (isCheck(e)) return true;
      var c = getComputedStyle(e), bg = shade(c.backgroundColor), r = box(e), whole = r.width > innerWidth * 0.95 && r.height > innerHeight * 0.95;
      var tap = e.tagName === 'BUTTON' || (c.cursor === 'pointer' && !(up(e) && e !== win && getComputedStyle(up(e)).cursor === 'pointer'));
      if (!card && !tap && bg.a > 0.7 && !(whole && bg.a < 1)) { card = e; set(e, 'data-pp-tone', 'card'); }
      else if (card && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/checkbox|radio/.test(e.type)) set(e, 'data-pp-tone', 'item');
      else if (card && tap && r.height > 26 && (bg.a > 0.05 || parseFloat(c.borderTopWidth))) set(e, 'data-pp-tone', 'item');
      else if (card && bg.a > 0.05) set(e, 'data-pp-tone', 'in');
      if (card && own(e)) { unsign(e); var i = shade(c.color).l * (+c.opacity || 1); set(e, 'data-pp-inks', i > 0.3 && i < 0.76 ? 'soft' : 'main'); }
      return false;
    });
    return !!card;
  }
  /* Does something that may open a menu or a small window, and dresses what appears. A menu with a
     single choice is skipped: that choice is what was asked for. */
  var following = 0;
  function follow(act) {
    calm();
    var before = new Set(all(seen)), tries = 0, chose = false;
    var early = unlook = eager(function () { look(); });
    act();
    following = setInterval(function () {
      if (++tries > 20) { stop(); return; }
      look();
    }, 90);
    function stop() { clearInterval(following); early(); }
    function look() {
      var menu = !chose && all(function (e) { return e.getAttribute('role') === 'menu' && !before.has(e) && seen(e); })[0];
      if (menu) {
        var items = all(function (e) { return has(menu, e) && /^(menuitem|menuitemradio)$/.test(e.getAttribute('role') || '') || (has(menu, e) && e.tagName === 'BUTTON' && !e.closest('[role=menuitem]')); });
        if (items.length === 1) { chose = true; items[0].click(); return; }
        dress(document); dress(menu.getRootNode());
        walk(menu, function (e) { if (own(e)) unsign(e); return false; });
        stop();
        items.forEach(function (i) { i.addEventListener('click', function () { follow(function () { }); }, { once: true }); });
        return;
      }
      var w = newWindow(before);
      if (!w || !soften(w)) return;
      stop();
      w.addEventListener('click', function () { follow(function () { }); }, { once: true }); /* its buttons can open another */
    }
  }
  function open(kind, el, before) {
    /* Saving while logged out opens the login form. */
    if (kind !== 'login' && kind !== 'account' && /sign ?up|log ?in/i.test(text(el))) walk(el, function (e) { if (e.tagName === 'INPUT' && e.type === 'password') { kind = 'login'; return true; } return false; });
    sheet = { kind: kind, el: el, before: before };
    backdrop();
    if (sheetWatch) sheetWatch.disconnect();
    sheetWatch = new MutationObserver(function () { /* a change of page inside the window */
      if (!sheet || sheet.el !== el || document.getElementById('pp-list') && !el.contains(document.activeElement) && ACCOUNT.kind(el)[0] === 'generators') return;
      if (seen(el) && !paint() && !sheet.leaving) return;
      if (sheetWatch) sheetWatch.takeRecords();
    });
    sheetWatch.observe(shadow(el) || el, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    if (!paint()) { sheet = null; if (P) P.sheet(T, 'none'); return; }
    var x = document.createElement('button');
    x.id = 'pp-close'; x.textContent = 'Close';
    x.onclick = closeSheet;
    document.documentElement.appendChild(x);
    if (P) P.sheet(T, 'open');
  }

/*%ACCOUNT%*/
  /* ---- while Perchance finishes a login or an account change ----
     Pressing "log in" makes Perchance swap its form for a "verify you are human" check in a
     corner of the page. The page has to stay open, with that check in reach, until it is done. */
  var only = false, hold = null;
  function cover(words, buttons) {
    dress(document);
    var w = document.getElementById('pp-wait') || document.createElement('div');
    if (w.words !== words) {
      w.id = 'pp-wait'; w.words = words; w.textContent = '';
      var p = document.createElement('div');
      p.textContent = words;
      w.appendChild(p);
      (buttons || []).forEach(function (b) {
        var k = document.createElement('button');
        k.textContent = b[0]; k.onclick = b[1];
        w.appendChild(k);
      });
    }
    if (!w.isConnected) document.documentElement.appendChild(w);
  }
  /* A solid layer between Perchance's page and its login and account windows, so the page can't show
     through while one window makes way for the next. A page opened only for them keeps it all along,
     also after Perchance reloads it. */
  var layer = null, idle = 0;
  function backdrop() {
    var busy = !!hold || (!!sheet && /^(login|account)$/.test(sheet.kind));
    if (busy || !only) idle = 0; else if (!idle) idle = Date.now();
    var on = busy || (only && Date.now() - idle < 25000);
    if (on && !(layer && layer.isConnected)) {
      layer = document.createElement('div'); layer.id = 'pp-back';
      layer.style.cssText = 'position:fixed;inset:0;z-index:2147482400;background:#0C0C0E';
      document.documentElement.appendChild(layer);
    } else if (!on && layer) { layer.remove(); layer = null; }
    if (on && document.body) showCheck(); /* the "are you a person" box always stays in reach */
  }
  function early() {
    if (memory('ppOnly') !== '1') return;
    if (/^\/welcome\/?$/.test(location.pathname)) {
      only = true;
      if (document.documentElement) backdrop();
      else new MutationObserver(function (l, me) { if (document.documentElement) { me.disconnect(); backdrop(); } }).observe(document, { childList: true });
    } else memory('ppOnly', null);
  }
  function bare() { var w = document.getElementById('pp-wait'); if (w) w.remove(); }
  function isCheck(e) {
    if (/turnstile|cf-chl/i.test(e.id + ' ' + (typeof e.className === 'string' ? e.className : ''))) return true;
    var yes = false;
    walk(e, function (x) { return (yes = (x.tagName === 'INPUT' && /^cf-turnstile/.test(x.name)) || (x.tagName === 'IFRAME' && /challenges\.cloudflare\.com/.test(x.src))); });
    return yes || (box(e).height < 220 && box(e).width < 480 && /verif/i.test(text(e)) && !/^(BODY|HTML|MAIN)$/.test(e.tagName));
  }
  /* Finds the check and only moves it to where it can be seen and tapped. Nothing in it is touched. */
  function showCheck() {
    var hit = null;
    (function seek(e, d) {
      if (/^(SCRIPT|STYLE|IFRAME)$/.test(e.tagName) || d > 7) return false;
      if (e === document.body || heavyPage(e) || (sheet && has(e, sheet.el)) || (bar && has(e, bar))) return kids(e).some(function (k) { return seek(k, d + 1); });
      if (!isCheck(e)) return false;
      hit = e;
      return true;
    })(document.body, 0);
    if (!hit) return null;
    var c = getComputedStyle(hit);
    if (c.display === 'none' || !box(hit).height) return null;
    if (+c.zIndex !== 2147483100) {
      style(hit, { 'z-index': '2147483100', visibility: 'visible', position: 'fixed', top: '70%', left: '50%', right: 'auto', bottom: 'auto', transform: 'translateX(-50%)', margin: '0' });
    }
    return hit;
  }
  function heavyPage(e) { var f = mainFrame(); return !!f && has(e, f); }
  function loginState() {
    if (!bar) findBar();
    var names = items().map(function (i) { return i.label.toLowerCase(); });
    return names.indexOf('account') >= 0 ? true : names.indexOf('login') >= 0 ? false : null;
  }
  function stay(s) {
    hold = { kind: s.kind, el: s.el, before: s.before || new Set(), at: Date.now() };
    backdrop();
    waitWords();
    if (P) P.sheet(T, 'busy');
    hold.timer = setInterval(step, 250);
  }
  function usable(e) {
    var yes = false;
    walk(e, function (x) { return (yes = /^(INPUT|BUTTON|A|LI)$/.test(x.tagName) && x.type !== 'hidden' && box(x).width > 0); });
    return yes;
  }
  function waitWords(check) {
    cover(hold.kind !== 'login' ? 'One moment\u2026' : check ? 'Perchance is checking that you\u2019re a person. If it asks you to tap a box, tap it.' : 'Logging you in\u2026',
      [['Cancel', function () { finish('closed'); }]]);
  }
  function step() {
    var h = hold;
    if (!h) return;
    var check = showCheck(), gone = Date.now() - h.at;
    waitWords(!!check);
    var state = loginState(), next = h.el.isConnected && seen(h.el) && usable(h.el) ? h.el : newWindow(h.before, null, true);
    if (h.kind === 'login' && state === true) return finish('in');
    if (h.kind === 'account' && state === false) return finish('out');
    if (next && gone > 200) {
      clearInterval(h.timer); hold = null;
      if (!only) bare();
      open(h.kind, next, h.before);
      return;
    }
    if (h.kind === 'account' && !check && gone > 5000) return finish('closed');
    if (h.kind === 'login' && gone > (check ? 120000 : 25000)) finish(check ? 'closed' : 'unsure');
  }
  function finish(what) {
    if (hold) clearInterval(hold.timer);
    hold = null;
    if (!only) bare();
    if (P) P.sheet(T, what);
  }
  /* Repaints from Perchance's own state each time, so anything it hides or shows is followed.
     Returns false once Perchance has closed the window. */
  function paint() {
    var el = sheet.el, inner = el, account = sheet.kind === 'account', at = el.scrollTop;
    dress(document); dress(el.getRootNode());
    undress(el);
    if (!el.isConnected || !seen(el)) return false;
    var alive = new Set(), live = false;
    walk(el, function (e) {
      if (!seen(e) && !/^(A|B|I|SPAN|LI|STRONG|EM|INPUT|LABEL|BUTTON|SELECT|TEXTAREA)$/.test(e.tagName)) return false;
      var r = box(e);
      if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') {
        alive.add(e);
        if (/^(INPUT|BUTTON|A|TEXTAREA|SELECT)$/.test(e.tagName) || getComputedStyle(e).cursor === 'pointer') live = true;
      }
      return false;
    });
    if (!live) return false;
    var win = account ? ACCOUNT.kind(el) : null;
    if (win && win[0] === 'generators') {
      set(el, 'data-pp', 'sheet');
      if (ACCOUNT.show(el)) return true;
    }
    ACCOUNT.hide();
    var rows = new Set();
    if (account) alive.forEach(function (e) {
      if (/^(INPUT|LABEL|OPTION|SELECT|BUTTON)$/.test(e.tagName)) return;
      if (wordy(clean(own(e))) && (e.tagName === 'A' || (getComputedStyle(e).cursor === 'pointer' && !(up(e) && e !== el && getComputedStyle(up(e)).cursor === 'pointer')))) rows.add(e);
    });
    var single = new Map();
    alive.forEach(function (e) { single.set(e, kids(e).filter(function (k) { return alive.has(k) && (seen(k) || /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(k.tagName)); })); });
    set(el, 'data-pp', 'sheet');
    for (;;) {
      var k = single.get(inner) || [];
      if (k.length !== 1 || own(inner) || !kids(k[0]).length) break;
      inner = k[0];
      set(inner, 'data-pp', 'wrap');
    }
    if (inner !== el) set(inner, 'data-pp', 'content');
    set(inner, 'data-pp-body', '');
    set(inner, 'data-pp-title', win ? win[1] : TITLES[sheet.kind] || capital(sheet.kind));
    if (win) set(el, 'data-pp-win', win[0]);
    kids(inner).forEach(function (c) {
      var field = false, btn = false;
      walk(c, function (x) { field = field || /^(INPUT|SELECT|TEXTAREA)$/.test(x.tagName); btn = btn || x.tagName === 'BUTTON'; return field; });
      if (inner !== el) c.style.setProperty('order', account ? '0' : field ? '1' : btn ? '2' : '3', 'important');
    });
    walk(inner, function (e) {
      if (!alive.has(e)) return false;
      var words = clean(own(e, false) || (e.tagName === 'BUTTON' ? text(e) : ''));
      if (e.tagName === 'BUTTON') {
        set(e, 'data-pp-btn', '');
        if (/^(sign ?up \/ log ?in|log ?in|sign ?up|save|ok|change|update|confirm|submit|send|reset|create|yes)/i.test(words)) set(e, 'data-pp-main', '');
        if (up(e) !== inner && kids(up(e)).filter(function (b) { return b.tagName === 'BUTTON'; }).length > 1) set(up(e), 'data-pp-stack', '');
        if (words) set(e, 'data-pp-label', /^sign ?up \/ log ?in$/i.test(words) ? 'Log in or sign up' : capital(words));
      } else if (rows.has(e)) {
        set(e, 'data-pp-row', /delete/i.test(words) ? 'danger' : '');
        if (win && win[0] === 'menu') set(e, 'data-pp-label', ACCOUNT.words(clean(text(e))));
      } else if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/^(checkbox|radio|hidden|file)$/.test(e.type)) {
        set(e, 'data-pp-field', '');
        if (e.placeholder && capital(e.placeholder) !== e.placeholder) e.placeholder = capital(e.placeholder);
      }
      return false;
    });
    if (win && win[0] === 'menu') walk(inner, function (e) { /* "you're logged in as X - you can:" */
      var as = /logged in as\s+(\S+@\S+)/i.exec(e.textContent);
      if (!as || kids(e).some(function (k) { return /logged in as/i.test(text(k)); }) || Array.from(rows).some(function (r) { return has(e, r); })) return false;
      set(e, 'data-pp-note', 'Logged in as ' + as[1]);
      return true;
    });
    el.scrollTop = at;
    return true;
  }
  function shut(byUser) {
    var s = sheet;
    sheet = null;
    if (sheetWatch) { sheetWatch.disconnect(); sheetWatch = null; }
    ACCOUNT.hide();
    var x = document.getElementById('pp-close');
    if (x) x.remove();
    if (s) undress(s.el);
    if (s && !byUser && /^(login|account)$/.test(s.kind)) stay(s);
    else if (P) P.sheet(T, 'closed');
  }
  function closeSheet() {
    if (hold) { finish('closed'); return true; }
    if (!sheet) return false;
    var el = sheet.el, no = null;
    sheet.leaving = true;
    walk(el, function (e) {
      if (seen(e) && /^(cancel|close|done|\u00d7|\u2715|\u2716|x)$/i.test(text(e).trim())) no = e;
      return false;
    });
    if (no) no.click();
    else {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      el.click();
    }
    if (only) { shut(true); return true; } /* the app goes straight back to Home */
    setTimeout(function () {
      if (!sheet || sheet.el !== el) return;
      var still = el.isConnected && seen(el);
      shut(true);
      if (still && seen(el)) { style(el, { display: 'none' }); tucked = el; }
    }, 250);
    return true;
  }
  /* justAccount: this page was only opened for its login or account window. */
  function account(justAccount) {
    only = !!justAccount;
    memory('ppOnly', only ? '1' : null);
    backdrop();
    if (only) cover('One moment\u2026');
    if (Element.prototype.attachShadow !== attach) Element.prototype.attachShadow = attach; /* leave the page's human check a plain browser */
    var names = items().map(function (i) { return i.label.toLowerCase(); });
    var name = names.indexOf('account') >= 0 ? 'account' : names.indexOf('login') >= 0 ? 'login' : null;
    return !!name && tap(name) && name;
  }
  function tellPage(message) {
    var f = mainFrame(), to = f && /^https:\/\/[\w-]+\.perchance\.org(?=\/)/.exec(f.src);
    if (!to) return false;
    f.contentWindow.postMessage(message, to[0]);
    return true;
  }
  var knownLogin = null, outSince = 0;
  function tellLogin() {
    if (!bar || !P) return;
    var now = loginState();
    /* Perchance can show "login" for a moment before it knows who you are. */
    if (now === false && !outSince) outSince = Date.now();
    if (now !== false) outSince = 0;
    if (now === null || now === knownLogin || (now === false && Date.now() - outSince < 2500)) return;
    knownLogin = now;
    P.login(T, now);
  }

  /* ---- the advert strip: never hidden, covered or resized, only blended in ---- */
  var strip = null;
  function blend() {
    if (wasEditing || (strip && strip.isConnected)) return;
    strip = null;
    var f = mainFrame();
    if (!f) return;
    var gap = innerHeight - box(f).bottom;
    if (gap < 20 || gap > 320) return;
    var e = document.elementFromPoint(innerWidth / 2, innerHeight - 4);
    while (e && up(e) && !has(up(e), f)) e = up(e);
    if (!e || has(e, f) || e === document.body || e === document.documentElement) return;
    strip = e;
    style(e, { 'background-color': '#0C0C0E', 'border-color': '#1C1F23', 'box-shadow': 'none' });
    style(document.body, { 'background-color': '#0C0C0E' });
    /* Drop spare padding around an advert that has loaded, and only if the page above grows into it. */
    var ad = 0;
    walk(e, function (x) { if (x.tagName === 'IFRAME' || x.tagName === 'IMG') ad = Math.max(ad, box(x).height); return false; });
    if (ad >= 30 && box(e).height > ad + 8) {
      var was = box(f).bottom;
      style(e, { height: ad + 'px', 'min-height': '0', padding: '0' });
      if (box(f).bottom <= was) ['height', 'min-height', 'padding'].forEach(function (p) {
        var o = saved.get(e)[p]; e.style.removeProperty(p); if (o[0]) e.style.setProperty(p, o[0], o[1]);
      });
    }
  }

  /* ---- the bar ---- */
  /* The editor also has a small frame that shows the "type some text here" box's result. */
  function isTestBox(f) {
    var p = up(f);
    return !!p && kids(p).some(function (k) { return k.tagName === 'INPUT' && /type some text/i.test(k.placeholder || ''); });
  }
  function mainFrame() {
    var best = null, size = -1, list = all(function (e) { return e.tagName === 'IFRAME' && !isTestBox(e); });
    /* Generators run at an address of their own. In the editor a small test box can too, so the bigger one wins. */
    var gens = list.filter(function (f) { return /^https:\/\/[0-9a-f]{12,}\.perchance\.org\//.test(f.src); });
    (gens.length ? gens : list).forEach(function (f) {
      var r = box(f), a = r.width * r.height;
      if (a > size) { size = a; best = f; }
    });
    return best;
  }
  function label(root, word, pseudo) {
    var hit = null;
    walk(root, function (e) {
      if (e.isContentEditable || /^(TEXTAREA|OPTION|IFRAME)$/.test(e.tagName)) return false;
      if (own(e, pseudo).toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '') === word) { hit = e; return true; }
      return false;
    });
    return hit;
  }
  function findBar() {
    if (!document.body || (bar && bar.isConnected)) return;
    bar = left = null;
    var frame = mainFrame();
    if (!frame) return; /* too early: the page isn't there yet */
    [false, true].some(function (pseudo) {
      var a = label(document.body, 'forum', pseudo), b = label(document.body, 'generators', pseudo);
      if (!a || !b) return false;
      var l = common(a, b);
      if (!l || l === document.body || holdsPage(l)) return false;
      var n = up(l) && label(up(l), 'new', pseudo);
      if (n && !holdsPage(common(l, n))) l = common(l, n);
      var t = l;
      while (up(t) && up(t) !== document.body && up(t) !== document.documentElement && !holdsPage(up(t))) t = up(t);
      bar = t; left = l; how = pseudo ? 'by drawn labels' : 'by labels';
      return true;
    });
    if (bar) return;
    /* No labels matched: take the thin full-width strip above the page, if there is one. */
    var top = box(frame).top;
    if (top < 8 || top > 90 || /^#edit/.test(location.hash)) return;
    var e = document.elementFromPoint(14, top / 2);
    for (var s; e && (s = shadow(e)); ) { var d = s.elementFromPoint(14, top / 2); if (!d || d === e) break; e = d; }
    while (e && up(e) && box(up(e)).height <= top + 8 && !holdsPage(up(e))) e = up(e);
    if (e && e !== document.body && e !== frame && !has(e, frame) && box(e).width > innerWidth * 0.8) { bar = e; how = 'by position'; }
  }
  /* Full-screen pages fold Perchance's bar into a tiny tools button in the top right corner. */
  function corner() {
    var hit = null;
    [[10, 8], [12, 14], [18, 12], [26, 18]].some(function (at) {
      var e = document.elementFromPoint(innerWidth - at[0], at[1]);
      for (var s, d; e && (s = shadow(e)); e = d) { d = s.elementFromPoint(innerWidth - at[0], at[1]); if (!d || d === e) break; }
      while (e && up(e) && up(e) !== document.body && box(up(e)).width < 64 && box(up(e)).height < 64) e = up(e);
      if (!e || /^(IFRAME|BODY|HTML)$/.test(e.tagName) || /^pp-/.test(e.id) || e.closest('[id^=pp-],[data-pp]') || (bar && has(bar, e)) || (sheet && has(sheet.el, e))) return false;
      var r = box(e);
      if (r.width >= 64 || r.height >= 64 || wordy(clean(text(e))) || holdsPage(e) || isCheck(e)) return false;
      hit = e;
      return true;
    });
    return hit;
  }
  function findTool() {
    if (tool && tool.isConnected && !(bar && has(bar, tool))) { var other = !hide ? null : corner(); if (!other || has(tool, other)) return; tool = other; toolHow = 'by place'; return; }
    toolHow = 'by symbol';
    tool = all(function (e) {
      if (!/\u{1F6E0}/u.test(own(e, true)) || wordy(clean(own(e, true))) || (bar && has(bar, e))) return false;
      var p = up(e); /* the same symbol beside a word is part of an ordinary button, not this one */
      if (p && box(p).width < 160 && box(p).height < 60 && wordy(clean(text(p)))) return false;
      var r = box(e);
      return r.width > 0 && r.width < 80 && r.height < 80;
    })[0] || corner();
    if (tool && !/\u{1F6E0}/u.test(text(tool))) toolHow = 'by place';
  }
  function uncover() { if (covered) { restore(covered); covered = null; } }
  function apply() {
    if (!hide) return;
    /* A tap on it opens the full bar, which the app's menu needs. Perchance may not be listening yet, so
       it is asked a few times. The button itself is out of sight from the start. */
    if (tool && tool.isConnected && !(bar && has(bar, tool)) && getComputedStyle(tool).display !== 'none') { style(tool, { display: 'none' }); set(tool, 'data-pp-tool', ''); dress(tool.getRootNode()); }
    if (!bar && tool && toolTaps < 6 && Date.now() - toolAt > 900) { toolTaps++; toolAt = Date.now(); tool.click(); setTimeout(queue, 950); queue(); return; }
    if (bar && getComputedStyle(bar).display !== 'none') style(bar, { display: 'none' });
    if (wasEditing) { uncover(); return; }
    if (covered && covered.isConnected) return;
    covered = null;
    var f = mainFrame();
    if (!f) return;
    var r = box(f);
    /* If a strip is still left at the top, stretch the page over it. The space Perchance keeps below stays. */
    if (r.top > 3 && r.top < 90 && r.width > innerWidth * 0.8) {
      style(f, { position: 'fixed', top: '0', left: '0', width: '100%', height: 'calc(100vh - ' + Math.max(0, Math.round(innerHeight - r.bottom)) + 'px)', 'max-height': 'none', margin: '0' });
      covered = f;
      var at = document.elementFromPoint(innerWidth / 2, Math.min(12, r.top / 2));
      if (at !== f && !has(f, at) && !(at && shadow(at))) style(f, { 'z-index': '1' });
    }
  }
  function showBar(on) {
    hide = !on;
    if (on) { uncover(); [bar, tool].forEach(function (e) { if (e) { restore(e); e.removeAttribute('data-pp-tool'); } }); } else apply();
    return true;
  }

  /* ---- the bar's buttons ---- */
  function shownItem(e) {
    for (; e && e !== bar; e = up(e)) if (getComputedStyle(e).display === 'none') return false;
    return true;
  }
  function split(n) {
    var k = kids(n).filter(function (c) { return text(c); });
    if (!k.length || /^(BUTTON|A)$/.test(n.tagName)) return [n];
    if (own(n)) return [n];
    if (k.length === 1) return split(k[0]);
    if (k.every(function (c) { return !kids(c).length; }) && k.some(function (c) { return !wordy(clean(text(c))); })) return [n];
    return [].concat.apply([], k.map(split));
  }
  function items() {
    findBar();
    if (!bar) return [];
    return split(bar).filter(shownItem).map(function (el) {
      return { el: el, label: clean(text(el)) || el.title || el.getAttribute('aria-label') || (/\u2699/.test(text(el)) ? 'settings' : '') };
    }).filter(function (i) { return wordy(i.label); });
  }
  function tap(name) {
    var hit = items().find(function (i) { return i.label.toLowerCase() === name.toLowerCase(); });
    if (!hit) return false;
    var t = hit.el;
    for (;;) {
      var k = kids(t).filter(function (c) { return wordy(clean(text(c))); });
      if (!k.length) break;
      t = k[0];
    }
    var press = function () { t.click(); setTimeout(queue, 300); return true; };
    var kind = name.toLowerCase();
    return /^(edit|new|forum|generators|hub|learn)/.test(kind) ? press() : present(kind, press);
  }

  /* ---- saving ----
     Perchance only shows how a save is going on its own bar, which is hidden here. */
  var saving = 0;
  function saveItem() { return items().filter(function (i) { return /^sav(e|ing|ed)\b/i.test(i.label); })[0] || null; }
  function save() {
    CODE.flush();
    var b = saveItem();
    if (!b) return 'none';
    if (saving || /^saving/i.test(b.label)) { follows(); return 'saving'; }
    if (/^saved/i.test(b.label)) return 'saved';
    if (!tap(b.label)) return 'none';
    follows();
    return 'started';
  }
  function follows() {
    if (saving) return;
    var at = Date.now(), began = false, slow = false;
    function say(what) { if (P && P.saving) P.saving(T, what); }
    function end(what) { clearInterval(saving); saving = 0; say(what); }
    saving = setInterval(function () {
      var b = saveItem(), t = b ? b.label : '', gone = Date.now() - at;
      if (/^saving/i.test(t)) {
        if (!began) { began = true; say('saving'); }
        if (gone > 25000 && !slow) { slow = true; say('slow'); }
        if (gone > 240000) end('stuck');
        return;
      }
      if (began) return end(/^saved/i.test(t) ? 'saved' : 'done');
      if (/^saved/i.test(t)) return end('saved');
      if (sheet) return end('asked'); /* a login or a question came up instead */
      if (gone > 8000) end('unsure'); /* nothing says it saved, so don't claim it */
    }, 250);
  }

  /* Perchance's own windows that open by themselves, such as "You have unsaved drafts here". */
  function strays() {
    if (sheet || hold) return;
    kids(document.body).concat(kids(document.documentElement)).forEach(function (e) {
      if (/^(HEAD|BODY|SCRIPT|STYLE)$/.test(e.tagName) || /^pp-/.test(e.id) || e.hasAttribute('data-pp') || e.getAttribute('role') === 'menu') return;
      var c = getComputedStyle(e);
      if (c.position !== 'fixed' || !seen(e) || (bar && has(bar, e)) || box(e).height < 120 || heavy(e) || isCheck(e) || !hasControls(e)) return;
      if (!(+c.zIndex > 2147481000)) style(e, { 'z-index': '2147481500' });
      if (!all(function (x) { return has(e, x) && x.getAttribute('data-pp-tone') === 'card'; }).length) soften(e);
    });
  }

  /* ---- editor panels ---- */
  function helperBox() {
    return document.getElementById('aiAgentInputEl') || all(function (e) {
      return (/^(TEXTAREA|INPUT)$/.test(e.tagName) || e.getAttribute('contenteditable') === 'true') &&
        /AI helper/i.test((e.getAttribute('placeholder') || '') + (e.getAttribute('aria-label') || '') + (e.getAttribute('data-placeholder') || ''));
    })[0] || null;
  }
  function parts() {
    var ai = helperBox();
    var ed = all(function (e) { return e.matches('.cm-editor,.CodeMirror,.ace_editor,.monaco-editor'); });
    if (!ed.length) ed = all(function (e) { return e !== ai && !(ai && has(e, ai)) && e.matches('[role=textbox][contenteditable=true]'); });
    if (!ed.length && ai) ed = all(function (e) { return e !== ai && e.tagName === 'TEXTAREA' && box(e).height > 60; });
    return { ai: ai, code: ed[0] || null, html: ed.length > 1 ? ed[ed.length - 1] : null, preview: mainFrame() };
  }
/*%AI%*/
/*%CODE%*/
/*%AGENT%*/
  var panelled = [];
  function clear() {
    panelled.forEach(restore); panelled = [];
    if (shown) { shown.els.forEach(undress); shown = null; }
    var h = document.getElementById('pp-head');
    if (h) h.remove();
  }
  /* A box can only fill the screen if nothing around it traps or hides it. */
  function free(el) {
    for (var n = up(el); n && n !== document.documentElement; n = up(n)) {
      var c = getComputedStyle(n), fix = {};
      ['transform', 'filter', 'perspective', 'backdrop-filter', 'contain'].forEach(function (k) { var v = c.getPropertyValue(k); if (v && v !== 'none') fix[k] = 'none'; });
      if (/size|scroll/.test(c.getPropertyValue('container-type'))) fix['container-type'] = 'normal';
      if (/auto|hidden/.test(c.getPropertyValue('content-visibility'))) fix['content-visibility'] = 'visible';
      if (/transform|filter|perspective|contain/.test(c.willChange)) fix['will-change'] = 'auto';
      if (c.display === 'none') fix.display = 'block';
      if (Object.keys(fix).length) { style(n, fix); panelled.push(n); }
    }
  }
  /* Perchance's file list is shown as it is, with a way back to the chat. */
  function header() {
    var h = document.createElement('div'), b = document.createElement('b'), k = document.createElement('button');
    h.id = 'pp-head';
    b.textContent = 'Files';
    k.textContent = 'Back to chat';
    k.onclick = function () {
      var back = shown && shown.helper && all(function (e) { return e.tagName === 'BUTTON' && has(shown.helper, e) && /^helper$/i.test(clean(text(e))); })[0];
      if (back) back.click();
      want = 'ai'; applyPanel();
      if (P) P.panel(T, 'ai');
    };
    h.appendChild(b); h.appendChild(k);
    document.documentElement.appendChild(h);
  }
  /* Plain words instead of symbols on the helper's buttons. */
  function relabel() {
    if (!shown || !shown.helper) return;
    var area = innerWidth * innerHeight;
    var names = { 'connect your agent': 'Connect agent', 'draft options': 'Drafts', attach: 'Attach', files: 'Files' };
    [shown.helper].concat(all(function (e) { return e.getAttribute('role') === 'menuitem'; })).forEach(function (root) {
      walk(root, function (e) {
        if (root === shown.helper && !e.closest('.cm-editor')) {
          if (e.tagName === 'SELECT') Array.prototype.forEach.call(e.options, function (o) { if (!o.hasAttribute('label') && clean(o.textContent) !== o.textContent.trim()) o.label = clean(o.textContent); });
          else if (!e.hasAttribute('data-pp-tone') && /^(DIV|SECTION|ASIDE|MAIN|HEADER|FOOTER)$/.test(e.tagName)) {
            var bg = shade(getComputedStyle(e).backgroundColor), r = box(e);
            if (bg.a > 0.05 && r.width && r.width < 16 && r.height > 100) set(e, 'data-pp-tone', 'line');
            else if (bg.a > 0.05 && (r.width * r.height > area * 0.1 || r.width > innerWidth * 0.95)) set(e, 'data-pp-tone', 'flat');
          }
        }
        if (e.tagName !== 'BUTTON' && e.getAttribute('role') !== 'menuitem') return false;
        var raw = own(e) || kids(e).map(text).join(' '), t = clean(raw).replace(/^[^\p{L}\p{N}]+/u, '');
        if (root === shown.helper && /^helper$/i.test(t)) { set(e, 'data-pp', 'tuck'); return false; } /* the header above has this one */
        if (!wordy(t)) t = /\u2328/.test(raw) ? 'Test text' : clean(e.getAttribute('aria-label') || e.title || '');
        if (!wordy(t)) return false;
        if (/^send$/i.test(t)) set(e, 'data-pp-main', '');
        if (raw !== t || names[t.toLowerCase()]) set(e, 'data-pp-label', names[t.toLowerCase()] || capital(t));
        else e.removeAttribute('data-pp-label');
        return false;
      });
    });
  }
  /* Perchance's editor builds itself in steps. Nothing on the page is touched until its code panes
     exist. If they never come, the page is loaded once more, and then once with the app's own
     changes switched off. */
  var ready = false, began = 0, helped = 0, note = null;
  function memory(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { } return null; }
  var plain = memory('ppPlain') === '1', stalled = 0;
  function check() {
    if (ready) return true;
    var p = parts();
    /* A working helper without code panes still counts, so its chat is never interrupted. */
    if (p.ai && !helped) helped = Date.now();
    if (p.preview && (p.code || (p.ai && Date.now() - helped > 6000))) { ready = true; stalled = +memory('ppTries') || 0; memory('ppTries', null); wait(''); return true; }
    if (document.readyState !== 'complete') { began = Date.now(); return false; }
    if (!began) began = Date.now();
    if (p.ai || Date.now() - began < 16000) return false;
    var n = +memory('ppTries') || 0;
    if (n === 0) { memory('ppTries', '1'); location.reload(); }
    else if (n === 1) { memory('ppTries', '2'); memory('ppPlain', '1'); location.reload(); }
    began = Date.now();
    return false;
  }
  function wait(words, buttons) {
    if (!words) { if (note) { note.remove(); note = null; } return; }
    if (note && note.words === words) return;
    if (note) note.remove();
    dress(document);
    note = document.createElement('div');
    note.id = 'pp-load';
    var b = document.createElement('div');
    b.textContent = note.words = words;
    note.appendChild(b);
    (buttons || []).forEach(function (x) {
      var k = document.createElement('button');
      k.textContent = x[0]; k.onclick = x[1];
      note.appendChild(k);
    });
    document.documentElement.appendChild(note);
  }
  function applyPanel() {
    if (!check()) {
      if (want === 'ai') { wait(''); AI.open(0); }
      else { AI.close(); wait(+memory('ppTries') ? 'Trying again to open the editor\u2026' : 'Opening the editor\u2026'); }
      return;
    }
    /* The chat screen lies over the page, which stays live underneath while the helper tests it. */
    var mine = (want === 'code' || want === 'html') && CODE.can(want), part = want === 'ai' || mine ? 'preview' : want;
    if (want === 'ai') AI.open(shown ? shown.space : 0); else AI.close();
    if (!mine) CODE.close();
    if (want !== 'ai') AGENT.close();
    if (part) lay(part);
    if (mine) { CODE.open(want, shown ? shown.space : 0); wait(''); AI.strip(); return; }
    if (part && part !== 'files' && want !== 'ai' && (!shown || shown.name !== part)) {
      wait(part === 'preview' ? 'Your page isn\u2019t showing in Perchance\u2019s editor yet.' : 'Perchance hasn\u2019t loaded its code panes on this phone.', [
        ['Reload the editor', function () { location.reload(); }],
        ['Show Perchance\u2019s own editor', function () { memory('ppPlain', '1'); location.reload(); }],
        ['Copy a problem report', function () { if (P && P.report) P.report(T); }]]);
    } else wait('');
    if (want === 'ai' && shown) AI.open(shown.space);
    if (want) AI.strip();
  }
  function lay(name) {
    if (shown && shown.name === name && shown.els.every(function (e) { return e.isConnected && saved.has(e); })) { relabel(); return; }
    clear();
    var p = parts(), files = name === 'files';
    p.files = null;
    if (files) p.files = p.ai;
    if (!p[name] || !p.preview || !(p.ai || p.code)) return;
    var want = files ? 'ai' : name;
    delete p.files;
    var all4 = Object.keys(p).map(function (k) { return p[k]; }).filter(Boolean);
    var root = p[want];
    all4.forEach(function (o) { root = common(root, o); });
    function panelOf(el) {
      while (up(el) && up(el) !== root && !all4.some(function (o) { return o !== el && has(up(el), o) && !(p.ai && has(el, p.ai) && o === p.ai); })) el = up(el);
      return el;
    }
    /* Whatever Perchance keeps below the editor, such as an advert, stays in view. */
    var space = Math.max(0, Math.round(innerHeight - box(root).bottom));
    if (space > 320) space = 0;
    var ai = files, els = want === 'preview' ? [p.preview] : [panelOf(p[want])];
    els.forEach(function (el) {
      for (var n = el; n && n !== root; n = up(n)) {
        kids(up(n)).forEach(function (s) {
          if (panelled.indexOf(s) < 0 && !els.some(function (x) { return has(s, x) || has(x, s); }) && !(bar && (has(s, bar) || has(bar, s)))) { style(s, { visibility: 'hidden' }); panelled.push(s); }
        });
      }
    });
    var full = { position: 'fixed', top: '0', left: '0', right: '0', bottom: space + 'px', width: '100%', height: 'calc(100% - ' + space + 'px)', 'max-width': 'none', 'max-height': 'none', 'min-height': '0', margin: '0', 'z-index': '5', visibility: 'visible' };
    els.forEach(function (e) { free(e); style(e, full); panelled.push(e); });
    shown = { name: name, els: els, helper: ai ? els[0] : null, space: space };
    if (ai) {
      style(els[0], { top: '50px', height: 'calc(100% - ' + (space + 50) + 'px)' });
      dress(document); dress(els[0].getRootNode());
      set(els[0], 'data-pp', 'helper');
      header();
      relabel();
    }
    window.dispatchEvent(new Event('resize'));
    /* The code panes only draw the lines they think are on screen, so have them look again. */
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 300);
  }

  function tick() {
    queued = false;
    if (!document.body) return;
    listing = true; listed = null;
    try { round(); } finally { listing = false; listed = null; }
  }
  function round() {
    var editing = /^#edit/.test(location.hash) || !!helperBox();
    if (editing !== wasEditing) {
      wasEditing = editing;
      if (!editing) { want = null; ready = false; began = helped = 0; wait(''); clear(); AI.close(); CODE.close(); AGENT.close(); memory('ppPlain', null); memory('ppTries', null); }
      else if (plain) { want = null; if (P) P.panel(T, 'all'); }
      else if (!want) want = 'ai';
      if (P) P.editing(T, editing);
    }
    if (editing && plain) return;
    findBar();
    if (!editing) findTool();
    if (!editing || ready) apply();
    if (editing) { if (want) applyPanel(); if (ready && want) { strays(); AGENT.resume(); } } else blend();
    if (sheet && !paint()) shut(sheet && sheet.leaving);
    settled(editing);
  }
  /* Tells the app when this page can be seen as it should be. Until then the app's own screen is in front. */
  var saidReady = '', bornAt = Date.now();
  function settled(editing) {
    if (!P || !P.ready) return;
    var gen = all(function (e) { return e.tagName === 'IFRAME' && /^https:\/\/[0-9a-f]{12,}\.perchance\.org\//.test(e.src); }).length > 0;
    var is = editing ? (plain || document.getElementById('pp-ai') || ready ? 'all' : '') :
      gen ? (!hide || (bar && getComputedStyle(bar).display === 'none') || (tool && toolTaps > 1) || Date.now() - bornAt > 3000 ? 'page' : '') : document.readyState === 'complete' && Date.now() - bornAt > 500 ? 'all' : '';
    if (!is || is === saidReady) return;
    saidReady = is;
    draw(false);
    requestAnimationFrame(function () { P.ready(T, is); });
  }
  /* What the page inside says about its look, for the problem report. */
  var says = '';
  window.addEventListener('message', function (e) {
    if (e.data && typeof e.data.ppSays === 'string' && /^https:\/\/[0-9a-f]{12,}\.perchance\.org$/.test(e.origin)) says = e.data.ppSays.slice(0, 120);
  });
  var changed = true, turn = 0;
  function queue() { changed = true; if (!queued) { queued = true; setTimeout(tick, wasEditing ? 220 : 60); } }
  var observer = new MutationObserver(function (list) {
    /* changes to the app's own screens don't count */
    if (list.some(function (r) { var t = r.target; return !(t.closest && t.closest('[id^=pp-],.cm-editor,#aiAgentMsgsEl')); })) queue();
  });
  observer.observe(document, { childList: true, subtree: true });
  window.addEventListener('hashchange', queue);
  window.addEventListener('load', queue);
  window.addEventListener('resize', function (e) { if (!e.isTrusted) return; uncover(); queue(); });
  setInterval(function () {
    if (document.hidden && !wasEditing) { tellLogin(); return; } /* another page is in front */
    /* Once a page has settled, a full look every time isn't needed unless something changed. */
    if (changed || Date.now() - bornAt < 15000 || ++turn % 3 === 0) { changed = false; tick(); }
    tellLogin();
    if (wasEditing && !plain) { AI.sync(); if (!hold) showCheck(); }
    if (P && wasEditing !== null) P.editing(T, wasEditing); /* said again, in case the app missed it while the page was loading */
  }, 1500); /* in case Perchance redraws its bar */
  setInterval(function () { if (sheet && !paint()) shut(sheet && sheet.leaving); if (sheet) showCheck(); backdrop(); }, 350);
  early();
  queue();

  /* A plain outline of the outer page, for working out why something isn't recognised. */
  function report() {
    var lines = [], n = 0;
    (function go(e, d) {
      if (n > 140 || d > 9 || /^(SCRIPT|STYLE|SVG|PATH)$/i.test(e.tagName)) return;
      n++;
      var r = box(e), c = getComputedStyle(e);
      lines.push('  '.repeat(d) + e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') +
        ' [' + [r.left, r.top, r.width, r.height].map(Math.round) + '] ' + c.display + '/' + c.position + (shadow(e) ? ' SHADOW' : '') + (own(e, true) ? ' "' + own(e, true).slice(0, 18) + '"' : ''));
      kids(e).forEach(function (k) { go(k, d + 1); });
    })(document.body, 0);
    return 'bar: ' + how + (bar ? ' ' + bar.tagName + ' ' + getComputedStyle(bar).display : '') + ', stretched: ' + !!covered + ', tool button: ' + (tool ? toolHow + (tool.isConnected ? ' ' + getComputedStyle(tool).display : ' gone') : 'none') + ', taps: ' + toolTaps + ', look: ' + (says || 'own') + ', hide: ' + hide + ', editor: ' + wasEditing + ', panel: ' + want + '/' + (shown ? shown.name : 'none') + ', AI helper: ' + AI.status() + ', ' + CODE.status() + ', agent tools: ' + (AGENT.can() ? 'yes' : 'no') + ', connect button: ' + (AI.agentButton() ? 'yes' : 'no') + ', folder picker: ' + (typeof window.showDirectoryPicker === 'function' ? 'yes' : 'no') + ', folder sync: ' + AGENT.folder() + ', save button: ' + (saveItem() || { label: 'none' }).label + ', ready: ' + ready + ', plain: ' + plain + ', tries: ' + (memory('ppTries') || stalled) + ', loaded: ' + document.readyState +
      '\npanes: ' + all(function (e) { return e.matches('.cm-editor,.CodeMirror,.ace_editor,.monaco-editor') || (e.tagName === 'TEXTAREA') || e.tagName === 'IFRAME'; }).map(function (e) {
        var r = box(e);
        return e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0] + ' [' + [r.left, r.top, r.width, r.height].map(Math.round) + '] ' + getComputedStyle(e).visibility + (e.tagName === 'IFRAME' ? ' ' + e.src.slice(0, 60) + (isTestBox(e) ? ' (test box)' : '') : ' lines ' + e.querySelectorAll('.cm-line,.CodeMirror-line').length);
      }).join('; ') +
      '\nscreen ' + innerWidth + 'x' + innerHeight + '\n' + lines.join('\n').replace(/[^\s"\[\]]+@[^\s"\[\]]+/g, '(email)');
  }

  window.__sparkUI = {
    items: function () { return items().map(function (i) { return i.label; }); },
    tap: tap,
    account: account,
    closeSheet: closeSheet,
    sheetBack: function () { return (!!sheet && sheet.kind === 'account' && ACCOUNT.back(sheet.el)) || closeSheet(); },
    float: function (i) { return tellPage({ ppFloat: i }); },
    floats: function (on) { return tellPage({ ppFloats: on }); },
    forumTop: function () { return tellPage({ ppForum: true }); },
    bar: showBar,
    report: report,
    loggedIn: loginState,
    edit: function () { memory('ppPlain', null); memory('ppTries', null); draw(true); location.replace(location.pathname + location.search + '#edit'); location.reload(); return true; },
    skin: function (on) { return tellPage({ ppSkin: on }); },
    saveBlob: function (url) { return tellPage({ ppSave: url }); },
    save: save,
    refresh: function () { var b = all(function (e) { return e.tagName === 'BUTTON' && /^reload$/i.test(clean(text(e)).replace(/^[^a-z]+/i, '')); })[0]; if (b) b.click(); return !!b; },
    helperBack: AI.back,
    pasted: AGENT.pasted,
    linked: AGENT.linked,
    foldered: AGENT.foldered,
    serve: AGENT.serve,
    panel: function (name) { AGENT.close(); if (plain && name !== 'all') { plain = false; memory('ppPlain', null); ready = false; began = 0; } if (plain) return true; want = name === 'all' ? null : name; if (!want) { wait(''); clear(); AI.close(); CODE.close(); AGENT.close(); } else applyPanel(); return !want || want === 'ai' || !!shown; },
    showing: function () { return !want || want === 'ai' || !!shown || !ready; }
  };
})();
