/* The windows behind Perchance's "account" button, as proper app screens. Included by page-ui.js.
   "Your generators" gets its own list. The other windows keep Perchance's own boxes (so nothing
   typed there is read), with clearer titles and wording. */
var ACCOUNT = (function () {
  var ui = null, last = '', sort = 'name', find = '';
  var CSS = `
#pp-list{position:fixed;inset:0;z-index:2147483050;display:flex;flex-direction:column;background:#0C0C0E;color:#EDEDEF;font:16px/1.45 ${FONT};text-align:left}
#pp-list *{box-sizing:border-box}
#pp-list button{font:500 15px/1.3 ${FONT};color:#EDEDEF;background:none;border:0;margin:0;padding:0 12px;min-height:46px;border-radius:10px;text-align:left}
#pp-list button:active{background:#19181D}
#pp-list header{display:flex;align-items:center;justify-content:space-between;padding:8px 10px 0;flex:none}
#pp-list header button{color:#A8A8B0}
#pp-list h1{font:600 26px/1.2 ${FONT};margin:10px 22px 16px;color:#EDEDEF}
#pp-list .find{padding:0 22px;flex:none}
#pp-list input{width:100%;height:50px;margin:0;padding:0 16px;background:#151517;color:#EDEDEF;border:1px solid #3A393F;border-radius:12px;font:16px ${FONT};outline:0;box-shadow:none}
#pp-list input:focus{border-color:#5F62F1}#pp-list input::placeholder{color:#8C8C98;opacity:1}
#pp-list .sort{display:flex;gap:4px;margin:6px 10px 0;color:#8C8C98}
#pp-list .sort button{color:#8C8C98;font-size:14px}#pp-list .sort button[aria-pressed=true]{color:#A5B4FC}
#pp-list main{flex:1;min-height:0;overflow-y:auto;padding:0 22px 40px;margin:0;max-width:none;background:none}
#pp-list h2{font:500 14px ${FONT};color:#8C8C98;margin:20px 0 4px}
#pp-list .g{display:flex;align-items:center;border-bottom:1px solid #1C1B20;padding:6px 0}
#pp-list .g .n{flex:1;min-width:0;padding:8px 0;font-size:17px;font-weight:400;overflow-wrap:anywhere}
#pp-list .g .n span{display:block;font-size:14px;color:#8C8C98;margin-top:2px}
#pp-list .g .a{color:#A5B4FC;flex:none;font-size:15px;padding:0 10px}
#pp-list .none{color:#A8A8B0;padding:32px 0}`;
  function el(tag, words, cls) { var e = document.createElement(tag); if (words) e.textContent = words; if (cls) e.className = cls; return e; }
  function button(words, fn, cls) { var b = el('button', words, cls); b.type = 'button'; b.onclick = fn; return b; }
  function clickable(e) { return e.tagName === 'A' || e.tagName === 'BUTTON' || getComputedStyle(e).cursor === 'pointer'; }

  /* What kind of window this is, from what it says. */
  function kind(root) {
    var t = shownText(root).toLowerCase(), pw = 0, mail = 0, seek = 0;
    walk(root, function (e) {
      if (e.tagName === 'INPUT' && seen(e)) { var h = (e.placeholder || '').toLowerCase(); if (e.type === 'password' || /password/.test(h)) pw++; else if (/mail/.test(h) || e.type === 'email') mail++; else if (/search/.test(h)) seek++; }
      return false;
    });
    if (/logged in as/.test(t)) return ['menu', 'Account'];
    if (seek || /\(\s*[\d,.]+k?\s+views?\s*\)/.test(t)) return ['generators', 'Your generators'];
    if (/delete/.test(t) && /account/.test(t)) return ['delete', 'Delete account'];
    if (/e-?mail/.test(t) && !/password reset/.test(t) && (mail || !pw)) return ['email', 'Change email'];
    if (pw || /password/.test(t)) return ['password', 'Change password'];
    return ['other', 'Account'];
  }

  /* Reads the generator list: each name, what is written beside it, its folder and its buttons. */
  function read(root) {
    var out = [], folder = '', used = [];
    var names = [];
    walk(root, function (e) {
      if (e.tagName === 'A' || (getComputedStyle(e).cursor === 'pointer' && !/^(INPUT|BUTTON|SELECT)$/.test(e.tagName))) {
        var t = text(e).trim(), href = e.getAttribute('href') || '';
        if (/^[a-z0-9][a-z0-9_-]*$/i.test(t) && (e.tagName === 'A' ? /^(https:\/\/perchance\.org)?\/?[\w-]+(#.*)?$/.test(href) || !href || href === '#' : true) && !kids(e).some(clickable)) names.push(e);
      }
      return false;
    });
    names = names.filter(function (n) { for (var e = n; e && e !== root; e = up(e)) if (getComputedStyle(e).display === 'none') return false; return true; });
    names = names.filter(function (n) { /* folder headings can be tapped too */
      return ![n, up(n)].some(function (x) { return /\u{1F4C2}/u.test(own(x)); });
    }).filter(function (n) { /* a name has "views" written near it */
      for (var r = n, i = 0; r && r !== root && i < 4; r = up(r), i++) if (/views?\b/i.test(text(r))) return true;
      return false;
    });
    /* A row ends where another name, a folder heading or the search box begins. */
    function more(box, r) {
      var yes = names.some(function (o) { return has(box, o) && !has(r, o); });
      if (!yes) walk(box, function (x) { if (x === r) return false; return (yes = !has(r, x) && (/^(INPUT|BUTTON)$/.test(x.tagName) || /\u{1F4C2}/u.test(own(x)))); });
      return yes;
    }
    function rowOf(n) { var r = n; while (up(r) && up(r) !== root && !more(up(r), r)) r = up(r); return r; }
    names.forEach(function (n) { used.push([n, rowOf(n)]); });
    /* folder headings sit between the rows */
    (function go(e) {
      var hit = used.filter(function (u) { return u[1] === e; })[0];
      if (hit) {
        var n = hit[0], rest = text(e), v = /([\d,.]+k?)\s+views?/i.exec(rest), move = null;
        walk(e, function (x) { if (!kids(x).length && /\u{1F4C1}|\u{1F4C2}/u.test(own(x))) move = x; return false; });
        var name = text(n).trim(), extra = clean(rest.replace(name, '').replace(/\(?\s*[\d,.]+k?\s+views?\s*\)?/i, '')).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
        out.push({ name: name, el: n, views: v ? v[1] : '', extra: extra, move: move, folder: folder });
        return;
      }
      if (!used.some(function (u) { return has(e, u[1]); })) {
        var h = text(e);
        if (/\u{1F4C1}|\u{1F4C2}/u.test(h) && h.length < 90) folder = clean(h).replace(/\(\s*\d+\s*\)/, '').trim();
        return;
      }
      kids(e).forEach(go);
    })(root);
    return out;
  }
  function count(v) { return parseFloat(String(v).replace(/,/g, '')) * (/k$/i.test(v) ? 1000 : 1) || 0; }
  function draw(list, back) {
    ui.main.textContent = '';
    var folders = [], q = find.trim().toLowerCase();
    var hits = list.filter(function (g) { return !q || (g.name + ' ' + g.folder).toLowerCase().indexOf(q) >= 0; });
    hits.forEach(function (g) { if (folders.indexOf(g.folder) < 0) folders.push(g.folder); });
    folders.forEach(function (f) {
      var plain = !f || /^uncategori[sz]ed$/i.test(f);
      if (folders.length > 1 || !plain) ui.main.appendChild(el('h2', plain ? 'No folder' : f));
      hits.filter(function (g) { return g.folder === f; }).sort(function (a, b) { return sort === 'views' ? count(b.views) - count(a.views) : a.name.localeCompare(b.name); }).forEach(function (g) {
        var row = el('div', '', 'g'), b = button(g.name, function () { go(g, ''); }, 'n');
        var bits = [];
        if (g.views) bits.push(g.views + (g.views === '1' ? ' view' : ' views'));
        if (g.extra) bits.push(capital(g.extra));
        if (bits.length) b.appendChild(el('span', bits.join(', ')));
        row.appendChild(b);
        row.appendChild(button('Edit', function () { go(g, '#edit'); }, 'a'));
        if (g.move) row.appendChild(button('Move', function () {
          var before = new Set(all(seen));
          g.move.click();
          setTimeout(function () { var w = newWindow(before); if (w) style(w, { 'z-index': '2147483060' }); }, 300);
        }, 'a'));
        ui.main.appendChild(row);
      });
    });
    if (!hits.length) ui.main.appendChild(el('div', list.length ? 'Nothing matches \u201c' + find.trim() + '\u201d.' : 'Loading your generators\u2026', 'none'));
    ui.back.onclick = function () { if (back) back.click(); else closeSheet(); };
    ui.az.setAttribute('aria-pressed', sort === 'name'); ui.vw.setAttribute('aria-pressed', sort === 'views');
  }
  function go(g, hash) {
    if (P && P.open) P.open(T, 'https://perchance.org/' + g.name + hash); else g.el.click();
  }
  function show(root) {
    var busy = false;
    walk(root, function (e) { return (busy = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/search/i.test(e.placeholder || '') && e.type !== 'hidden' && box(e).width > 0); });
    if (busy) return false; /* Perchance is asking something in its list, such as a folder name */
    var list = read(root), back = null;
    if (!list.length && !ui && /views?\b/i.test(shownText(root))) return false; /* not understood, so leave Perchance's list in view */
    walk(root, function (e) { if (e.tagName === 'BUTTON' && /^(back|\u2190)/i.test(clean(text(e)) || text(e))) back = e; return false; });
    if (!ui) {
      if (!document.getElementById('pp-list-css')) { var st = el('style', CSS); st.id = 'pp-list-css'; document.documentElement.appendChild(st); }
      ui = { root: el('section') };
      ui.root.id = 'pp-list';
      var head = el('header'), finder = el('div', '', 'find'), so = el('div', '', 'sort');
      ui.back = button('Back');
      head.appendChild(ui.back); head.appendChild(button('Close', closeSheet));
      ui.input = el('input'); ui.input.placeholder = 'Search your generators'; ui.input.value = find;
      ui.input.oninput = function () { find = ui.input.value; last = ''; ACCOUNT.show(root); };
      finder.appendChild(ui.input);
      ui.az = button('By name', function () { sort = 'name'; last = ''; ACCOUNT.show(root); });
      ui.vw = button('By views', function () { sort = 'views'; last = ''; ACCOUNT.show(root); });
      so.appendChild(ui.az); so.appendChild(ui.vw);
      ui.main = el('main');
      [head, el('h1', 'Your generators'), finder, so, ui.main].forEach(function (e) { ui.root.appendChild(e); });
      ['keydown', 'keypress', 'keyup'].forEach(function (k) { ui.root.addEventListener(k, function (e) { e.stopPropagation(); }); });
      document.documentElement.appendChild(ui.root);
      last = '';
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); /* no keyboard until it's wanted */
    }
    var now = JSON.stringify(list.map(function (g) { return [g.name, g.views, g.extra, g.folder]; })) + sort + find;
    if (now !== last) { last = now; draw(list, back); }
    return true;
  }
  function hide() { if (ui) { ui.root.remove(); ui = null; last = ''; find = ''; } }
  var WORDS = [[/^view (all )?your generators$/i, 'Your generators'], [/^change your password$/i, 'Change password'], [/^change your e-?mail$/i, 'Change email'], [/^log ?out$/i, 'Log out'], [/^delete (your )?account$/i, 'Delete account']];
  function words(t) { var w = WORDS.filter(function (x) { return x[0].test(t); })[0]; return w ? w[1] : capital(t); }
  /* The phone's back key: out of the list or a sub-window first. */
  function back(root) {
    var b = null;
    walk(root, function (e) { if (e.tagName === 'BUTTON' && /^(back|\u2190)/i.test(clean(text(e)) || text(e)) && box(e).width) { b = e; return true; } return false; });
    if (b) b.click();
    return !!b;
  }
  return { back: back, kind: kind, show: show, hide: hide, words: words };
})();
