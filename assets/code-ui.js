/* The Code and HTML tabs as the app's own screen. Included by page-ui.js.
   Perchance's editor is made for wide screens, and its code panes can stay empty on a phone. They
   still hold the code, so this screen reads it from them and writes your changes back. Perchance
   then treats those as if you had typed them in its own editor. */
var CODE = (function () {
  var ui = null, name = '', doc = null, mine = '', timer = 0, past = [], wrap = false, size = 0;
  var CSS = `
#pp-code{position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147481000;display:flex;flex-direction:column;background:#0C0C0E;color:#EDEDEF;font:16px/1.5 ${FONT};text-align:left;-webkit-text-size-adjust:none}
#pp-code *{box-sizing:border-box}
#pp-code header{display:flex;align-items:center;padding:4px 6px 4px 18px;border-bottom:1px solid #1C1B20;flex:none}
#pp-code header div{flex:1;min-width:0}
#pp-code header b{display:block;font-weight:500;font-size:17px;line-height:1.25}
#pp-code header span{display:block;font-size:12px;line-height:1.3;color:#8C8C98;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pp-code button{font:500 15px/1.3 ${FONT};color:#A8A8B0;background:none;border:0;margin:0;min-height:44px;padding:0 11px;border-radius:10px}
#pp-code button:active{background:#19181D}#pp-code button:disabled{color:#5C5B63}
#pp-code button[aria-pressed=true]{color:#A5B4FC}
#pp-code main{flex:1;min-height:0;display:flex;margin:0;padding:0;max-width:none;width:auto;background:none;overflow:hidden}
#pp-code pre{flex:none;margin:0;padding:12px 8px 60vh 12px;overflow:hidden;text-align:right;color:#5C5B63;background:none;border:0;user-select:none;-webkit-user-select:none}
#pp-code pre,#pp-code textarea{font:13px/20px 'Roboto Mono',monospace;tab-size:2;letter-spacing:0}
#pp-code textarea{flex:1;min-width:0;height:100%;margin:0;padding:12px 14px 60vh 6px;resize:none;border:0;border-radius:0;outline:0;box-shadow:none;background:none;color:#EDEDEF;caret-color:#A5B4FC;white-space:pre;overflow:auto;overscroll-behavior:contain}
#pp-code.wrap textarea{white-space:pre-wrap;overflow-wrap:anywhere;padding-left:16px}#pp-code.wrap pre{display:none}
#pp-code [hidden]{display:none!important}`;

  /* The editor object behind a code pane. Its place has moved between versions, so look for what it can do. */
  function viewOf(ed) {
    if (ed.CodeMirror && ed.CodeMirror.getValue) return ed.CodeMirror;
    var found = null;
    [ed, ed.querySelector('.cm-content')].some(function (n) {
      return n && Object.getOwnPropertyNames(n).some(function (k) {
        var o; try { o = n[k]; } catch (e) { return false; }
        if (!o || typeof o !== 'object') return false;
        return [o, o.view, o.rootView && o.rootView.view, o.root && o.root.view, o.docView && o.docView.view, o.editorView].some(function (v) {
          return v && v.state && v.state.doc && typeof v.dispatch === 'function' && (found = v);
        });
      });
    });
    return found;
  }
  function pane(which) {
    var eds = all(function (e) { return e.matches('.cm-editor,.CodeMirror') && !e.closest('[id^=pp-]'); }).map(function (e) { return [e, viewOf(e)]; }).filter(function (x) { return x[1]; });
    if (!eds.length) return null;
    if (which === 'code') return eds[0][1];
    if (eds.length < 2) return null;
    var html = eds.slice(1).filter(function (x) { return x[0].querySelector('[data-language=html]'); });
    return (html.pop() || eds[eds.length - 1])[1];
  }
  function now(v) { return v.getValue ? v.getValue() : v.state.doc; }
  function words(d) { return typeof d === 'string' ? d : d.toString(); }

  function el(tag, text) { var e = document.createElement(tag); if (text) e.textContent = text; return e; }
  function button(text, fn) { var b = el('button', text); b.type = 'button'; b.onclick = fn; return b; }
  function build() {
    if (!document.getElementById('pp-code-css')) { var st = el('style', CSS); st.id = 'pp-code-css'; document.documentElement.appendChild(st); }
    ui = { root: el('section') };
    ui.root.id = 'pp-code';
    var head = el('header'), t = el('div'), main = el('main');
    ui.title = el('b'); ui.about = el('span');
    t.appendChild(ui.title); t.appendChild(ui.about);
    ui.undo = button('Undo', undo);
    ui.wrap = button('Wrap', function () { wrap = !wrap; ui.root.classList.toggle('wrap', wrap); ui.wrap.setAttribute('aria-pressed', wrap); scroll(); });
    ui.copy = button('Copy', function () {
      ui.box.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      ui.box.setSelectionRange(0, 0); ui.box.blur();
      ui.copy.textContent = ok ? 'Copied' : 'Copy'; setTimeout(function () { ui.copy.textContent = 'Copy'; }, 1500);
    });
    [t, ui.undo, ui.wrap, ui.copy].forEach(function (e) { head.appendChild(e); });
    ui.lines = el('pre'); ui.box = el('textarea');
    ['spellcheck', 'autocorrect', 'autocapitalize', 'autocomplete'].forEach(function (k) { ui.box.setAttribute(k, k === 'spellcheck' ? 'false' : 'off'); });
    ui.box.oninput = function () { number(); clearTimeout(timer); timer = setTimeout(write, 350); };
    ui.box.onscroll = scroll;
    ui.box.onblur = function () { if (timer) write(); };
    main.appendChild(ui.lines); main.appendChild(ui.box);
    ui.root.appendChild(head); ui.root.appendChild(main);
    ['keydown', 'keypress', 'keyup'].forEach(function (k) { ui.root.addEventListener(k, function (e) { e.stopPropagation(); }); });
    document.documentElement.appendChild(ui.root);
  }
  function scroll() { ui.lines.scrollTop = ui.box.scrollTop; }
  function number() {
    var n = 1, v = ui.box.value;
    for (var i = v.indexOf('\n'); i >= 0; i = v.indexOf('\n', i + 1)) n++;
    if (n !== size) { size = n; var s = ''; for (var k = 1; k <= n; k++) s += k + '\n'; ui.lines.textContent = s; }
    about();
  }
  function about(text) {
    var t = text || (AI.working() ? 'The AI helper is working, so you can only read for now' : size.toLocaleString() + (size === 1 ? ' line' : ' lines'));
    if (ui.about.textContent !== t) ui.about.textContent = t;
    ui.undo.disabled = !past.length || ui.box.readOnly;
  }
  /* Takes the code from Perchance again if something else changed it, such as the AI helper. */
  function read(first) {
    var v = pane(name);
    if (!v) return;
    ui.box.readOnly = AI.working();
    if (timer && !first) return; /* you're typing */
    var d = now(v);
    if (!first && d === doc) { about(); return; }
    var text = words(d), top = ui.box.scrollTop, left = ui.box.scrollLeft, at = ui.box.selectionStart;
    doc = d;
    if (text === mine && !first) return;
    mine = text;
    past = [];
    ui.box.value = text;
    if (!first) { ui.box.setSelectionRange(Math.min(at, text.length), Math.min(at, text.length)); ui.box.scrollTop = top; ui.box.scrollLeft = left; }
    number(); scroll();
  }
  /* Gives Perchance only the part that changed. */
  function write(quiet) {
    clearTimeout(timer); timer = 0;
    var v = pane(name), text = ui.box.value, was = mine;
    if (!v || text === was) return;
    if (words(now(v)) !== was) { /* it changed underneath: Perchance's version would be lost, so ask */
      if (!confirm('This code was also changed somewhere else. Keep your version?')) { read(true); return; }
      was = words(now(v));
    }
    if (quiet !== true) { past.push(mine); if (past.length > 60) past.shift(); }
    var a = 0, b = was.length, c = text.length;
    while (a < b && a < c && was.charCodeAt(a) === text.charCodeAt(a)) a++;
    while (b > a && c > a && was.charCodeAt(b - 1) === text.charCodeAt(c - 1)) { b--; c--; }
    if (v.getValue) v.replaceRange(text.slice(a, c), v.posFromIndex(a), v.posFromIndex(b));
    else v.dispatch({ changes: { from: a, to: b, insert: text.slice(a, c) }, userEvent: 'input.type' });
    mine = text; doc = now(v);
    about();
  }
  function undo() {
    if (timer) write();
    if (!past.length) return;
    var top = ui.box.scrollTop;
    ui.box.value = past.pop();
    write(true); number(); ui.box.scrollTop = top; scroll();
  }
  return {
    can: function (which) { return !!pane(which); },
    get: function (which) { var v = pane(which); return v ? words(now(v)) : null; },
    put: function (which, text) {
      var v = pane(which);
      if (!v) return false;
      if (v.setValue) v.setValue(text); else v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text }, userEvent: 'input.paste' });
      if (ui && ui.root.style.display !== 'none') read();
      return words(now(v)) === text;
    },
    open: function (which, space) {
      if (!ui) build();
      var fresh = which !== name || ui.root.style.display === 'none';
      if (fresh && name && timer) write();
      ui.root.style.display = '';
      if (ui.root.style.bottom !== (space || 0) + 'px') ui.root.style.bottom = (space || 0) + 'px';
      if (!fresh) { read(); return; }
      name = which; size = 0; past = [];
      ui.title.textContent = which === 'html' ? 'HTML' : 'Code';
      ui.box.scrollTop = ui.box.scrollLeft = 0;
      read(true);
    },
    /* Called before saving too, so the last letters typed are never left out. */
    flush: function () { if (ui && timer) write(); },
    close: function () { if (!ui) return; if (timer) write(); ui.box.blur(); ui.root.style.display = 'none'; },
    status: function () { return ['code', 'html'].map(function (n) { var v = pane(n); return n + ' ' + (v ? words(now(v)).length + ' letters' : 'not found'); }).join(', '); }
  };
})();
