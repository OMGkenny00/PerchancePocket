/* The AI helper as the app's own chat screen. page-ui.js includes this file, so it shares that
   file's small helpers (up, kids, text, clean, style...).
   Perchance's real helper stays on the page underneath and does all the work. This screen copies
   its messages as they change, passes on what you type, and passes on taps. Because of that it
   doesn't matter how Perchance arranges its editor on a phone. */
var AI = (function () {
  var ui = null, link = new WeakMap(), rows = new Map(), dirty = new Set(), src = null, watch = null;
  var timer = 0, since = 0, busy = null, told = null, ending = 0, cuts = new WeakSet(), sending = 0, history = null, small = false, opened = 0;
  var began = 0, clock = 0, built = false, unfolded = new WeakSet(), checking = false, stoppedByYou = false, broke = false, took = 0, ends = 0, cost = 0, moved = true, last = 0, said = '';

  var CSS = `
#pp-ai{position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147481000;display:flex;flex-direction:column;background:#0C0C0E;color:#EDEDEF;font:16px/1.5 ${FONT};text-align:left;-webkit-text-size-adjust:none}
#pp-ai.small{top:42%;border-top:1px solid #28272C;border-radius:18px 18px 0 0}
#pp-ai *{box-sizing:border-box}
#pp-ai button{font:500 15px/1.3 ${FONT};color:#EDEDEF;background:none;border:0;margin:0;min-height:44px;padding:0 12px;border-radius:10px}
#pp-ai button:active{background:#19181D}
#pp-ai button:disabled{color:#5C5B63}
#pp-ai header{display:flex;align-items:center;padding:4px 6px 4px 18px;border-bottom:1px solid #1C1B20;flex:none}
#pp-ai header b{flex:1;font-weight:500;font-size:17px}
#pp-ai header button{color:#A8A8B0}
#pp-ai main{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 16px 8px;margin:0;max-width:none;width:auto;background:none}
#pp-ai .r{margin:0 0 14px;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
#pp-ai .r p{margin:0 0 10px}#pp-ai .r p:last-child{margin:0}
#pp-ai .r ul,#pp-ai .r ol{margin:0 0 10px;padding-left:22px}
#pp-ai .r h1,#pp-ai .r h2,#pp-ai .r h3,#pp-ai .r h4{font-size:17px;font-weight:600;margin:14px 0 6px;line-height:1.35}
#pp-ai .r img{max-width:100%;height:auto;border-radius:10px;display:block;margin:6px 0}
#pp-ai .r svg{width:16px;height:16px;vertical-align:-3px;margin-right:6px}
#pp-ai .r table{border-collapse:collapse;display:block;overflow-x:auto}#pp-ai .r td,#pp-ai .r th{border:1px solid #28272C;padding:6px 10px}
#pp-ai .r a{color:#A5B4FC}
#pp-ai code,#pp-ai .m{font-family:'Roboto Mono',monospace;font-size:13.5px}
#pp-ai code{background:#19181D;border-radius:5px;padding:1px 5px}
#pp-ai pre{background:#151517;border:1px solid #1C1B20;border-radius:10px;padding:12px;margin:0 0 10px;overflow-x:auto;white-space:pre;font-size:13.5px;line-height:1.5}
#pp-ai pre code{background:none;padding:0}
#pp-ai .user{margin-left:48px;width:fit-content;max-width:calc(100% - 48px);margin-left:auto;background:#24233A;border-radius:16px 16px 4px 16px;padding:10px 14px}
#pp-ai .note{color:#A8A8B0;font-size:14px}
#pp-ai .note button{min-height:32px;padding:0 6px;color:#A5B4FC;font-size:14px}
#pp-ai .step{margin:0 0 4px;font-size:14px;color:#A8A8B0}
#pp-ai .step>button{display:flex;width:100%;min-height:36px;padding:0;gap:8px;align-items:center;text-align:left;font-size:14px;font-weight:400;color:#A8A8B0}
#pp-ai .step>button b{font-weight:500;color:#C9C9D0;flex:none}
#pp-ai .step>button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
#pp-ai .step>button::before{content:'';flex:none;width:7px;height:7px;margin:0 3px 0 1px;border:solid #5F62F1;border-width:0 1.6px 1.6px 0;transform:rotate(-45deg)}
#pp-ai .step.on>button::before{transform:rotate(45deg)}
#pp-ai .step+.r:not(.step){margin-top:14px}
#pp-ai .in{border-left:2px solid #28272C;margin:2px 0 12px 5px;padding:2px 0 2px 14px;font-size:14px;color:#C9C9D0;max-height:50vh;overflow:auto}
#pp-ai .step .more{color:#A5B4FC;font-weight:500}#pp-ai .step .more::before{border-color:#A5B4FC}
#pp-ai .step.fold>button:not(.more),#pp-ai .step.fold>.in,#pp-ai .gone{display:none!important}
#pp-ai .pre{position:relative}#pp-ai .pre pre{padding-top:38px}
#pp-ai .pre .cp{position:absolute;right:4px;top:2px;min-height:34px;padding:0 10px;font-size:13px;color:#A5B4FC;z-index:1}
#pp-ai .ideas{display:flex;flex-direction:column;align-items:flex-start;gap:8px;margin:18px 0 8px}
#pp-ai .ideas button{border:1px solid #3A393F;text-align:left;padding:10px 14px;min-height:42px;font-size:14.5px;color:#C9C9D0}
#pp-ai .now{flex:none;display:flex;gap:10px;align-items:center;padding:7px 18px 0;font-size:14px;color:#A8A8B0}
#pp-ai .now span:first-child{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pp-ai .now span:last-child{font-variant-numeric:tabular-nums}
#pp-ai .next{flex:none;display:flex;gap:8px;padding:8px 12px 0;overflow-x:auto;scrollbar-width:none}
#pp-ai .next button{flex:1 0 auto;border:1px solid #3A393F;min-height:42px;font-size:14.5px}
#pp-ai .latest{position:absolute;right:14px;bottom:10px;background:#24233A;border:1px solid #3A393F;min-height:40px;font-size:14px;z-index:2}
#pp-ai .mid{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
#pp-ai .wait{display:flex;gap:5px;padding:4px 0 10px}
#pp-ai .wait i{width:7px;height:7px;border-radius:50%;background:#5F62F1;animation:ppdot 1.2s infinite}
#pp-ai .wait i:nth-child(2){animation-delay:.2s}#pp-ai .wait i:nth-child(3){animation-delay:.4s}
@keyframes ppdot{0%,70%,100%{opacity:.25}35%{opacity:1}}
#pp-ai .hist .f{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
#pp-ai .hist button{border:1px solid #3A393F;min-height:40px;margin:4px 0}
#pp-ai .empty{padding:20vh 12px 0;text-align:center;color:#A8A8B0}
#pp-ai .empty button{display:block;width:100%;max-width:320px;margin:12px auto 0;border:1px solid #3A393F;min-height:50px}
#pp-ai .state{flex:none;padding:0 16px;font-size:14px;color:#A8A8B0}
#pp-ai .state>*{padding:6px 0}
#pp-ai .state button{border:1px solid #3A393F;min-height:38px;margin:2px 6px 2px 0}
#pp-ai .say{display:flex;align-items:flex-end;gap:8px;padding:8px 12px 0;flex:none}
#pp-ai textarea{flex:1;min-width:0;height:50px;max-height:34vh;margin:0;padding:12px 14px;resize:none;background:#151517;color:#EDEDEF;border:1px solid #3A393F;border-radius:14px;font:16px/1.5 ${FONT};outline:0;box-shadow:none}
#pp-ai textarea:focus{border-color:#5F62F1}#pp-ai textarea::placeholder{color:#8C8C98;opacity:1}
#pp-ai .say button{height:50px;padding:0 18px;border-radius:14px;flex:none}
#pp-ai .send{background:#5F62F1;color:#FFF}#pp-ai .send:active{background:#4F52D8}#pp-ai .send:disabled{background:#19181D;color:#8C8C98}
#pp-ai .stop{border:1px solid #6B4744;color:#FF9B8F}
#pp-ai nav{display:flex;justify-content:space-between;overflow-x:auto;padding:4px 4px 6px;flex:none;scrollbar-width:none}
#pp-ai nav button{flex:none;color:#A8A8B0;font-size:14px}#pp-ai nav button:disabled{color:#5C5B63}
#pp-ai [hidden]{display:none!important}
html[data-pp-ai] [role=menu]{position:fixed!important;left:12px!important;right:12px!important;bottom:12px!important;top:auto!important;width:auto!important;max-width:none!important;transform:none!important}
#pp-strip{position:fixed;left:0;right:0;top:0;z-index:2147480000;background:#19181D;color:#EDEDEF;font:14px/1.4 ${FONT};padding:10px 14px}
#pp-strip button{font:500 14px ${FONT};color:#EDEDEF;background:none;border:1px solid #3A393F;border-radius:10px;min-height:40px;padding:0 12px;margin:8px 8px 0 0}`;

  function id(n) { return document.getElementById(n); }
  function el(tag, cls, words) { var e = document.createElement(tag); if (cls) e.className = cls; if (words) e.textContent = words; return e; }
  function button(words, cls, fn) { var b = el('button', cls, words); b.type = 'button'; b.onclick = fn; return b; }
  /* Shown as far as Perchance is concerned, whether or not something further out is hidden. */
  function live(e, top) {
    if (!e || !e.isConnected || e.hidden) return false;
    for (; e && e !== top && e !== document.body; e = up(e)) if (getComputedStyle(e).display === 'none') return false;
    return true;
  }
  function find() {
    if (src && src.input.isConnected && src.list.isConnected) return src;
    var input = id('aiAgentInputEl') || helperBox();
    if (!input) return null;
    var list = id('aiAgentMsgsEl');
    for (var c = input; !list && up(c) && up(c) !== document.body; c = up(c)) {
      list = kids(up(c)).filter(function (k) { return k !== c && k.tagName === 'DIV' && !(bar && has(k, bar)) && (input.compareDocumentPosition(k) & 2) && !holdsPage(k); }).map(function (k) {
        while (kids(k).length === 1) k = kids(k)[0];
        return k;
      }).filter(function (k) { return kids(k).length > 1; })[0] || null;
    }
    if (!list) return null;
    var panel = common(list, input);
    src = { input: input, list: list, panel: panel };
    if (watch) watch.disconnect();
    watch = new MutationObserver(function (m) {
      moved = true;
      m.forEach(function (r) {
        for (var t = r.target; t && t !== list; t = t.parentNode) if (t.parentNode === list) { dirty.add(t); break; }
      });
      later();
    });
    watch.observe(up(panel) || panel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'disabled', 'hidden', 'placeholder', 'open'] });
    rows.clear();
    if (ui) ui.list.textContent = '';
    return src;
  }
  function named(re, inside) {
    return Array.prototype.find.call((inside || up(src.panel) || src.panel).querySelectorAll('button'), function (e) {
      var t = clean(text(e)).replace(/^\+\s*/, ''), alt = clean((e.getAttribute('aria-label') || '') + ' ' + (e.title || ''));
      return re.test(t) || (!wordy(t) && re.test(alt));
    }) || null;
  }
  function tools() {
    return {
      send: id('aiAgentSendBtn') || named(/^send$/i), stop: id('aiAgentStopBtn') || named(/^stop$/i),
      fresh: id('aiAgentNewChatBtn') || named(/^new chat/i), files: named(/^files/i), history: named(/^history/i),
      attach: named(/^attach/i), drafts: named(/^draft/i), agent: named(/^connect/i)
    };
  }

  /* ---- copying what Perchance shows ---- */
  var KEEP = ['href', 'src', 'alt', 'colspan', 'rowspan', 'start', 'placeholder', 'controls'];
  function copy(o) {
    if (o.nodeType === 3) return document.createTextNode(o.data.replace(/[\u202A-\u202E\u2066-\u2069]/g, ''));
    if (o.nodeType !== 1 || /^(script|style|iframe|object|embed|template|link|textarea|input|select)$/i.test(o.tagName)) return null;
    var c = getComputedStyle(o);
    if (c.display === 'none' || o.hidden) return null;
    if (o.namespaceURI !== 'http://www.w3.org/1999/xhtml') return o.cloneNode(true);
    var n = document.createElement(o.tagName);
    KEEP.forEach(function (a) { if (o.hasAttribute(a) && !/^\s*javascript:/i.test(o.getAttribute(a))) n.setAttribute(a, o.getAttribute(a)); });
    if (o.tagName === 'BUTTON') { n.type = 'button'; n.disabled = o.disabled; }
    if (o.tagName === 'A') { n.target = '_blank'; n.rel = 'noopener'; }
    if (/flex|grid/.test(c.display)) n.className = 'f';
    else if (o.tagName === 'SPAN' && c.display === 'block') n.style.display = 'block';
    if (o.tagName !== 'PRE' && o.tagName !== 'CODE') {
      if (/^pre/.test(c.whiteSpace)) n.style.whiteSpace = 'pre-wrap';
      if (/mono|consol|courier/i.test(c.fontFamily)) n.classList.add('m');
      if (+c.fontWeight >= 600 && !/^(B|STRONG|H\d|BUTTON|TH)$/.test(o.tagName)) n.style.fontWeight = '600';
    }
    link.set(n, o);
    o.childNodes.forEach(function (k) { var x = copy(k); if (x) n.appendChild(x); });
    return n;
  }
  /* A tap on a copy is a tap on the real thing. */
  function pass(e) {
    var n = e.target.closest ? e.target.closest('a[href]') : null;
    if (n) return; /* opens in a new page, so the work here stays open */
    for (n = e.target; n && n !== e.currentTarget && !link.has(n); n = n.parentNode);
    var o = n && link.get(n);
    if (!o || !o.isConnected) return;
    var btn = o.closest('button,summary,[role=button]');
    if (!btn && getComputedStyle(o).cursor !== 'pointer') return;
    if (btn && btn.disabled) return;
    var words = clean(text(btn || o));
    if (btn) present('info', function () { btn.click(); return true; }, up(src.panel) || src.panel);
    else o.click();
    if (history && /^preview$/i.test(words)) setTimeout(function () { go('preview'); }, 250);
    later();
  }

  var STEPS = { read: 'Read', edit: 'Edited', write: 'Wrote', page_eval: 'Tested the page', thinking: 'Thinking', reload: 'Reloaded the page', screenshot: 'Took a screenshot', search: 'Searched', delete: 'Deleted', move: 'Moved' };
  function step(o) {
    var k = kids(o), head = k[0], bits = head ? kids(head).map(function (x) { return text(x).replace(/[\u202A-\u202E\u2066-\u2069]/g, '').trim(); }) : [];
    bits = bits.filter(function (t) { return wordy(t); });
    if (!bits.length) bits = [text(head || o)];
    var name = clean(bits[0]).replace(/^[^\p{L}\p{N}]+/u, ''), more = bits.slice(1).join(' '), path = /"path"\s*:\s*"([^"]+)"/.exec(more);
    var row = el('div', 'r step'), b = el('button');
    b.type = 'button';
    b.appendChild(el('b', '', STEPS[name.toLowerCase()] || capital(name.replace(/_/g, ' '))));
    b.appendChild(el('span', '', path ? path[1] : more.slice(0, 200)));
    b.onclick = function () { (head || o).click(); later(); };
    row.appendChild(b);
    var body = k.slice(1).filter(function (x) { return getComputedStyle(x).display !== 'none' && wordy(text(x)); });
    if (body.length) {
      row.className += ' on';
      var box = el('div', 'in');
      body.forEach(function (x) { var c = copy(x); if (c) box.appendChild(c); });
      row.appendChild(box);
    }
    return row;
  }
  function make(o) {
    if (getComputedStyle(o).display === 'none') return null;
    if (o.matches('.aa-fold') || o.querySelector('.aa-lab') || /^[\u25B6\u25BC\u25B8\u25BE]/.test(text(o))) return step(o);
    var words = text(o);
    if (!wordy(words) && !o.querySelector('img,video,button')) return null; /* Perchance's own waiting dots */
    var c = getComputedStyle(o), bg = /rgba?\([^,]+,[^,]+,[^,)]+(?:,\s*([\d.]+))?/.exec(c.backgroundColor), cls = 'note';
    if (o.matches('.aa-md') || o.querySelector('.aa-md')) cls = 'ai';
    else if (bg && (bg[1] === undefined || +bg[1] > 0.05)) {
      var r = box(o), p = box(src.list), right = r.width ? (r.left - p.left) > (p.right - r.right) + 8 : c.marginLeft === 'auto';
      cls = right || c.alignSelf === 'flex-end' || c.alignSelf === 'end' ? 'user' : 'ai';
    }
    var n = el('div', 'r ' + cls), x = copy(o);
    if (!x) return null;
    if (cls !== 'user' && /^\s*\u{1F44B}/u.test(words)) walk(x, function (e) { e.childNodes.forEach(function (t) { if (t.nodeType === 3) t.data = t.data.replace(/^\s*\u{1F44B}\uFE0F?\s*/u, ''); }); return false; });
    n.appendChild(x);
    n.querySelectorAll('pre').forEach(function (p) {
      if (!wordy(p.textContent)) return;
      var w = el('div', 'pre'), b = button('Copy', 'cp', function (e) { e.stopPropagation(); P.copy(T, p.textContent); b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); });
      p.replaceWith(w); w.appendChild(b); w.appendChild(p);
    });
    return n;
  }
  /* A long run of steps shows only its last two, until you ask for the rest. */
  function fold(now) {
    var run = [];
    function end() {
      var long = run.length > 4 && !unfolded.has(run[0]);
      run.forEach(function (o, i) {
        var n = rows.get(o), head = long && i === 0, m = n.querySelector('.more');
        n.classList.toggle('fold', head); n.classList.toggle('gone', long && i > 0 && i < run.length - 2);
        if (!head) { if (m) m.remove(); return; }
        if (!m) { m = button('', 'more', function () { unfolded.add(o); fold(); }); n.insertBefore(m, n.firstChild); }
        var t = (run.length - 2) + ' earlier steps';
        if (m.textContent !== t) m.textContent = t;
      });
      run = [];
    }
    kids(src.list).forEach(function (o) { var n = rows.get(o); if (!n) return; if (n.classList.contains('step')) run.push(o); else end(); });
    end();
  }
  /* What it is doing right now, and for how long. */
  function tell() {
    if (!ui || ui.now.hidden) return;
    var s = Math.round((Date.now() - began) / 1000), l = ui.list.querySelectorAll('.r:not([hidden])'), last = l[l.length - 1], what = 'Thinking';
    if (last && last.classList.contains('step')) {
      var b = last.querySelector('b'), p = last.querySelector('button:not(.more) span'), doing = { Edited: 'Editing', Wrote: 'Writing', Read: 'Reading', 'Tested the page': 'Testing the page', Searched: 'Searching', 'Reloaded the page': 'Reloading the page', 'Took a screenshot': 'Looking at the page' };
      what = (doing[b.textContent] || b.textContent) + (p && /^(Edited|Wrote|Read)$/.test(b.textContent) ? ' ' + p.textContent : '');
    } else if (last && last.classList.contains('ai')) what = 'Writing its answer';
    if (ui.what.textContent !== what || said !== what) { ui.what.textContent = said = what; if (P && P.doing) P.doing(T, what); }
    ui.time.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  var IDEAS = ['Explain how this page works', 'Make it look better on a phone', 'Find and fix anything broken', 'Suggest five things to add'];
  function ideas(now) {
    var fresh = !now && !history && !ui.list.querySelector('.user,.step') && kids(src.list).length < 4;
    if (!fresh) { if (ui.ideas) { ui.ideas.remove(); ui.ideas = null; } return; }
    if (ui.ideas) return;
    ui.ideas = el('div', 'ideas');
    IDEAS.forEach(function (w) { ui.ideas.appendChild(button(w, '', function (e) { e.stopPropagation(); ui.box.value = w; grow(); keep(); ui.box.focus(); })); });
    ui.list.insertBefore(ui.ideas, ui.dots);
  }
  function keep() { memory('ppDraft', ui.box.value || null); }
  function look() { ui.latest.hidden = ui.list.scrollHeight - ui.list.scrollTop - ui.list.clientHeight < 240; }
  /* Reloads the page and hands what is wrong to the helper's message box. */
  function inspect() {
    if (checking || busy) return;
    checking = true; note('Checking the page\u2026'); ui.check.disabled = true;
    AGENT.faults().then(function (e) {
      checking = false; ui.check.disabled = false;
      if (e === null) return note('Perchance couldn\u2019t check the page just now.');
      if (!e) return note('No errors on the page.');
      note('The page shows errors. Send the message below to have them fixed.');
      if (!ui.box.value.trim()) { ui.box.value = 'The page shows these errors. Please fix them:\n' + e.slice(0, 2500); grow(); keep(); }
    });
  }
  function sync() {
    clearTimeout(timer); timer = 0;
    if (!ui) return;
    var t0 = performance.now();
    moved = false; last = Date.now();
    round();
    cost = performance.now() - t0;
  }
  function round() {
    var s = find();
    if (!s) { waiting(); return; }
    if (Date.now() - opened > 1500) {
      /* If Perchance has folded its helper away, its "helper" button brings it back. */
      var b = named(/^helper$/i, document.body), both = b && common(b, s.input);
      if (b && !live(s.input, both) && live(b, both)) { opened = Date.now(); b.click(); }
    }
    var t = tools(), stuck = ui.list.scrollHeight - ui.list.scrollTop - ui.list.clientHeight < 60, at = ui.list.scrollTop;
    if (ui.empty) { ui.empty.remove(); ui.empty = null; }
    var now = live(t.stop, s.panel) || (!!t.send && !live(t.send, s.panel));

    /* history is a list Perchance lays over the chat */
    var close = named(/^(\u2715|\u00d7|x)?\s*close$/i, s.panel), over = close;
    while (over && up(over) && !has(up(over), s.list)) over = up(over);
    if (over && (has(over, s.list) || !live(over, s.panel))) over = null;
    if (over) {
      history = close;
      var h = el('div', 'r hist');
      kids(over).forEach(function (k) { if (!has(k, close)) { var c = copy(k); if (c) h.appendChild(c); } });
      if (!ui.hist || ui.hist.innerHTML !== h.innerHTML) { if (ui.hist) ui.hist.remove(); ui.hist = h; ui.list.appendChild(h); }
    } else if (history) { history = null; if (ui.hist) ui.hist.remove(); ui.hist = null; stuck = true; }

    /* messages */
    var order = kids(s.list);
    rows.forEach(function (n, o) { if (order.indexOf(o) < 0) { if (n) n.remove(); rows.delete(o); } });
    var last = null;
    order.forEach(function (o) {
      var n = rows.get(o);
      if (n === undefined || dirty.has(o)) {
        var f = make(o);
        if (n && f) n.replaceWith(f); else if (n) n.remove();
        n = f; rows.set(o, n);
      }
      if (!n) return;
      if (n.className !== 'r user' && !cuts.has(o) && n.textContent.length < 240 && /server restart|reconnect|connection (was )?lost|resum(ed|ing) after/i.test(n.textContent)) { cuts.add(o); broke = true; if (P && P.cut) P.cut(T, n.textContent.trim().slice(0, 140)); }
      var next = last ? last.nextSibling : ui.list.firstChild;
      if (next && next === ui.ideas) next = next.nextSibling;
      if (n !== next) ui.list.insertBefore(n, next);
      n.hidden = !!history;
      last = n;
    });
    dirty.clear();
    fold();
    if (ui.dots.parentNode !== ui.list) ui.list.appendChild(ui.dots);
    if (ui.ideas && ui.ideas.parentNode !== ui.list) ui.ideas = null;
    ideas(now);
    ui.dots.hidden = !now || !!history;

    /* queue, uploads and warnings */
    var state = document.createDocumentFragment();
    ['aiAgentAboveRowEl', 'aiAgentIntakeStatusEl', 'aiAgentQueueRowEl'].forEach(function (k) {
      var o = id(k);
      if (o && live(o, s.panel) && (wordy(text(o)) || o.querySelector('img'))) { var c = copy(o); if (c) state.appendChild(c); }
    });
    var hold = el('div'); hold.appendChild(state);
    if (hold.innerHTML !== ui.last) { ui.last = hold.innerHTML; ui.state.textContent = ''; while (hold.firstChild) ui.state.appendChild(hold.firstChild); }

    if (ui.title.textContent !== (history ? 'History' : 'AI helper')) ui.title.textContent = history ? 'History' : 'AI helper';
    ui.back.hidden = !history; ui.fresh.hidden = ui.size.hidden = !!history;
    [['fresh', t.fresh], ['attach', t.attach], ['files', t.files], ['history', t.history], ['drafts', t.drafts], ['agent', true]].forEach(function (x) {
      ui[x[0]].disabled = !x[1] || !!x[1].disabled;
    });
    if (now) { clearTimeout(ending); ending = 0; if (told !== true) { told = true; if (P && P.helper) P.helper(T, true); } }
    else if (told && !ending) ending = setTimeout(function () { ending = 0; told = false; if (P && P.helper) P.helper(T, false); }, 1600); /* it can pause for a moment between two steps */
    if (now && !busy) { said = ''; began = Date.now(); built = false; stoppedByYou = broke = false; note(''); clearInterval(clock); clock = setInterval(tell, 1000); }
    if (!now && busy) { clearInterval(clock); built = true; took = Date.now() - began; ends++; }
    busy = now;
    ui.now.hidden = !now || !!history; tell();
    ui.next.hidden = !built || now || !!history;
    ui.more.hidden = !(stoppedByYou || broke);
    var w = built && !now ? (stoppedByYou ? 'Stopped after ' : broke ? 'Cut off after ' : 'Done in ') + Math.floor(took / 60000) + ':' + ('0' + Math.floor(took / 1000) % 60).slice(-2) : '';
    if (ui.took.textContent !== w) ui.took.textContent = w;
    ui.took.hidden = ui.next.hidden; ui.check.hidden = !AGENT.can();
    ui.stop.hidden = !now;
    ui.box.placeholder = now ? 'Add something while it works' : 'What should I build?';
    buttons();
    if (stuck && !history) ui.list.scrollTop = ui.list.scrollHeight; else ui.list.scrollTop = at;
    look();
    if (!ui.box.value && !sending && s.input.value && document.activeElement !== ui.box) { ui.box.value = s.input.value; grow(); }
  }
  /* On a long chat each round costs more, so rounds come less often. */
  function later() { if (!timer) timer = setTimeout(sync, Math.min(700, Math.max(110, cost * 5))); }
  function waiting() {
    if (ui.empty && ui.empty.late === (Date.now() - since > (ready ? 14000 : 40000))) return;
    var late = Date.now() - since > (ready ? 14000 : 40000);
    if (ui.empty) ui.empty.remove();
    ui.empty = el('div', 'empty', late ? 'Perchance\u2019s AI helper hasn\u2019t loaded on this page.' : 'Starting the AI helper\u2026');
    ui.empty.late = late;
    if (late) {
      ui.empty.appendChild(button('Try again', '', function () { since = Date.now(); location.reload(); }));
      ui.empty.appendChild(button('Show Perchance\u2019s full editor', '', function () { memory('ppPlain', '1'); location.reload(); }));
    }
    ui.list.appendChild(ui.empty);
    ui.dots.hidden = true;
    buttons();
  }

  /* ---- writing ---- */
  function grow() { ui.box.style.height = '50px'; ui.box.style.height = Math.min(ui.box.scrollHeight + 2, Math.round(innerHeight * 0.34)) + 'px'; buttons(); }
  function buttons() { ui.send.disabled = !!sending || !src || !ui.box.value.trim(); ui.send.hidden = !!busy && !ui.box.value.trim(); var w = sending ? 'Sending' : 'Send'; if (ui.send.textContent !== w) ui.send.textContent = w; }
  function fill(words) {
    var i = src.input;
    if ('value' in i) Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value').set.call(i, words); else i.textContent = words;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function send(after) {
    var words = ui.box.value.trim();
    if (!words || sending || !find()) return;
    var count = kids(src.list).length, tries = 0;
    sending = 1; note(''); buttons();
    fill(words);
    setTimeout(function () {
      var b = tools().send;
      if (b && live(b, src.panel) && !b.disabled) b.click();
      else src.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      (function check() {
        var left = ('value' in src.input ? src.input.value : src.input.textContent).trim();
        if (!left || kids(src.list).length > count) {
          sending = 0; ui.box.value = typeof after === 'string' ? after : ''; keep(); built = false; grow(); ui.list.scrollTop = ui.list.scrollHeight; later();
          if (left) fill('');
        } else if (++tries < 20) setTimeout(check, 250);
        else { sending = 0; fill(''); note('Perchance didn\u2019t take that message. It may be busy, so try again in a moment.'); buttons(); }
      })();
    }, 60);
  }
  function note(words) { ui.note.textContent = words; ui.note.hidden = !words; }

  /* ---- the screen ---- */
  function go(where) { want = where; if (where === 'all') { clear(); close(); } else applyPanel(); if (P) P.panel(T, where); }
  function press(name) { return function () { var b = find() && tools()[name]; if (b && !b.disabled) { b.click(); later(); } }; }
  function act(name) { return function () { var b = find() && tools()[name]; if (b && !b.disabled) follow(function () { b.click(); later(); }); }; }
  function build() {
    dress(document);
    if (!id('pp-ai-css')) { var st = el('style', '', CSS); st.id = 'pp-ai-css'; document.documentElement.appendChild(st); }
    ui = { root: el('section') };
    ui.root.id = 'pp-ai';
    var head = el('header'), say = el('div', 'say'), nav = el('nav');
    ui.title = el('b', '', 'AI helper');
    ui.fresh = button('New chat', '', act('fresh'));
    ui.size = button('Smaller', '', function () { small = !small; ui.root.classList.toggle('small', small); ui.size.textContent = small ? 'Bigger' : 'Smaller'; });
    ui.back = button('Back to chat', '', function () { if (history) history.click(); later(); });
    [ui.title, ui.fresh, ui.size, ui.back].forEach(function (e) { head.appendChild(e); });
    ui.list = el('main'); ui.list.addEventListener('click', pass); ui.list.addEventListener('scroll', look, { passive: true });
    ui.latest = button('Latest', 'latest', function () { ui.list.scrollTop = ui.list.scrollHeight; look(); }); ui.latest.hidden = true;
    var mid = el('div', 'mid'); mid.appendChild(ui.list); mid.appendChild(ui.latest);
    ui.dots = el('div', 'wait'); ui.dots.innerHTML = '<i></i><i></i><i></i>'; ui.dots.hidden = true;
    ui.list.appendChild(ui.dots);
    ui.state = el('div', 'state'); ui.state.addEventListener('click', pass);
    ui.note = el('div', 'state'); ui.note.setAttribute('role', 'alert'); ui.note.hidden = true;
    ui.box = el('textarea'); ui.box.rows = 1; ui.box.setAttribute('aria-label', 'Message'); ui.box.oninput = function () { grow(); keep(); };
    ui.box.value = memory('ppDraft') || '';
    ui.now = el('div', 'now'); ui.what = el('span'); ui.time = el('span'); ui.now.appendChild(ui.what); ui.now.appendChild(ui.time); ui.now.hidden = true;
    ui.next = el('div', 'next'); ui.next.hidden = true;
    ui.check = button('Check for errors', '', inspect);
    ui.took = el('div', 'now'); ui.took.hidden = true;
    ui.more = button('Continue', '', function () { var mine = ui.box.value; ui.box.value = 'Please continue where you left off.'; send(mine); }); ui.more.hidden = true;
    [ui.more, button('See the page', '', function () { go('preview'); }), ui.check].forEach(function (b) { ui.next.appendChild(b); });
    ui.stop = button('Stop', 'stop', function () { stoppedByYou = true; if (P && P.stopped) P.stopped(T); press('stop')(); }); ui.stop.hidden = true;
    ui.send = button('Send', 'send', send);
    [ui.box, ui.stop, ui.send].forEach(function (e) { say.appendChild(e); });
    ui.attach = button('Attach', '', press('attach'));
    ui.files = button('Files', '', files);
    ui.history = button('History', '', press('history'));
    ui.drafts = button('Drafts', '', act('drafts'));
    ui.agent = button('Agent', '', function () { ui.box.blur(); AGENT.open(shown ? shown.space : 0); });
    [ui.attach, ui.files, ui.history, ui.drafts, ui.agent].forEach(function (e) { nav.appendChild(e); });
    [head, mid, ui.now, ui.state, ui.note, ui.took, ui.next, say, nav].forEach(function (e) { ui.root.appendChild(e); });
    /* What is typed here must not also trigger Perchance's keyboard shortcuts. */
    ['keydown', 'keypress', 'keyup'].forEach(function (k) { ui.root.addEventListener(k, function (e) { e.stopPropagation(); }); });
    document.documentElement.appendChild(ui.root);
    since = Date.now(); rows.clear(); setTimeout(grow, 0);
    if (src) kids(src.list).forEach(function (o) { dirty.add(o); });
  }
  function open(space) {
    var asleep = !ui || ui.root.style.display === 'none';
    if (!ui) build();
    ui.root.style.display = '';
    if (ui.root.style.bottom !== (space || 0) + 'px') ui.root.style.bottom = (space || 0) + 'px';
    set(document.documentElement, 'data-pp-ai', '');
    if (asleep || !src || !src.input.isConnected) sync();
  }
  function close() {
    if (ui) ui.root.style.display = 'none';
    document.documentElement.removeAttribute('data-pp-ai');
  }
  function files() {
    var b = find() && tools().files;
    if (!b || b.disabled) return;
    b.click();
    go('files');
  }
  /* Perchance's notice above the page, such as "Previewing backup", with its buttons. */
  function strip() {
    var f = mainFrame(), p = f, s = null;
    for (var i = 0; i < 3 && p && !s; i++) { p = up(p); s = p && p.querySelector('[role=status]'); }
    if (s && (!live(s, p) || !s.querySelector('button'))) s = null;
    var was = id('pp-strip');
    if (!s || want !== 'preview') { if (was) was.remove(); return; }
    var n = copy(s);
    if (was && was.words === n.innerHTML) return;
    if (was) was.remove();
    n.id = 'pp-strip'; n.words = n.innerHTML;
    n.addEventListener('click', function (e) { var o = link.get(e.target); if (o) { o.click(); setTimeout(strip, 300); } });
    document.documentElement.appendChild(n);
  }
  return {
    working: function () { return !!busy; },
    ended: function () { return ends; },
    open: open, close: close, sync: function () { if (ui && ui.root.style.display !== 'none' && (moved || busy || !src || ending || Date.now() - last > 6000)) later(); }, strip: strip, find: find,
    agentButton: function () { return find() && tools().agent; },
    back: function () {
      if (AGENT.showing()) { AGENT.close(); return true; }
      var h = want === 'files' && id('pp-head');
      if (h) { h.lastChild.click(); return true; }
      if (history && ui && ui.root.style.display !== 'none') { history.click(); later(); return true; }
      return false;
    },
    status: function () { return (id('aiAgentInputEl') ? 'found' : helperBox() ? 'found by label' : 'not on page') + (find() ? ', ' + kids(src.list).length + ' messages' : '') + (ui ? ', screen ' + (ui.root.style.display === 'none' ? 'hidden' : 'open') : ''); }
  };
})();
