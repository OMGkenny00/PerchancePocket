/* The app's look for Perchance's own tools: image, photo, anime and character generators, chat,
   character chat, story, RPG and text. Runs inside those pages only. Perchance's real boxes and buttons stay and
   do the work: this gives them a clear layout, plain words instead of symbols and the app's
   colours. Everything hangs on one attribute, so it can be switched off at once.
   Things are found by what they are and say, not by Perchance's internal names. */
(function () {
  /* ---- Perchance's comments box: a small page inside its tools ----
     It is only dressed when the tool around it (which must be one of Perchance's own) says so. */
  function room(w) {
    var d = w.document, LIGHT = %LIGHT%, on = false, timer = 0, F = 'Roboto,system-ui,sans-serif', R = 'html[data-pp-room] ';
    if (w.__ppRoom) return w.__ppRoom;
    var ICONS = { '\u21A9': 'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 6 6v1', '\u{1F6A9}': 'M6 21V4h11l-2 4 2 4H6', '\u{1F4AC}': 'M4 5h16v11H11l-4 4v-4H4z', '\u2699': 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', '\u21F1': 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5', '\u{1F5D1}': 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13' };
    var CSS = `
html[data-pp-room]{color-scheme:${LIGHT ? 'light' : 'dark'}!important;background:#0C0C0E!important}
R body{background:#0C0C0E!important;color:#EDEDEF!important}
R :is(body,textarea,input,button,select){font-family:${F}!important}
R a{color:#A5B4FC!important}
R textarea{background:#151517!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:12px!important;padding:10px 12px!important;box-sizing:border-box!important;box-shadow:none!important;outline:0!important}
R textarea:focus{border-color:#5F62F1!important}
R ::placeholder{color:#8C8C98!important;opacity:1!important}
R button{background:#19181D!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:10px!important;box-shadow:none!important;box-sizing:border-box!important;text-transform:none}
R button::first-letter{text-transform:uppercase}
R button[data-pp-go]{background:#5F62F1!important;border-color:#5F62F1!important;color:#FFF!important;font-weight:500!important}
R [data-pp-tone=msg]{background:#151517!important;border-color:#1C1B20!important;border-radius:10px!important}
R [data-pp-tone=page]{background:#0C0C0E!important;border-color:#1C1B20!important}
R [data-pp-tone=when]{color:#8C8C98!important;border:0!important;background:none!important}
R [data-pp-inks]{color:#EDEDEF!important}
R [data-pp-sign]{font-size:0!important;color:#8C8C98!important;filter:none!important}
R [data-pp-sign]::after{content:''!important;display:inline-block;width:var(--pps,14px);height:var(--pps,14px);background:currentColor;vertical-align:middle;-webkit-mask:var(--ppi) center/contain no-repeat;mask:var(--ppi) center/contain no-repeat}
R ::-webkit-scrollbar{width:4px;height:4px}R ::-webkit-scrollbar-thumb{background:#3A393F;border-radius:2px}R ::-webkit-scrollbar-track{background:none}`.replace(/(^|\})R /gm, '$1' + R);
    function shade(c) { var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c); return m ? { a: m[4] === undefined ? 1 : +m[4], l: (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255, grey: Math.max(m[1], m[2], m[3]) - Math.min(m[1], m[2], m[3]) < 30 } : { a: 0, l: 0 }; }
    function mark(e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
    function one(e) {
      if (/^(SCRIPT|STYLE|IFRAME|IMG|VIDEO|TEXTAREA|SVG|PATH)$/i.test(e.tagName)) return;
      var t = (e.textContent || '').trim(), raw = t.length < 5 ? t.replace(/[\uFE0E\uFE0F]/g, '') : '', c = w.getComputedStyle(e);
      if (ICONS[raw] && !(e.parentElement && e.parentElement.closest('[data-pp-sign]')) && (e.tagName === 'BUTTON' || e.title || c.cursor === 'pointer')) {
        if (!e.hasAttribute('data-pp-sign')) {
          e.style.setProperty('--pps', Math.max(13, Math.min(20, Math.round(parseFloat(c.fontSize) * 1.05))) + 'px');
          e.style.setProperty('--ppi', "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.800' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='" + ICONS[raw] + "'/%3E%3C/svg%3E\")");
          mark(e, 'data-pp-sign', '');
        }
        return;
      }
      if (e.tagName === 'BUTTON') { if (/^(send|submit|post|reply)$/i.test(t)) mark(e, 'data-pp-go', ''); return; }
      if (e.closest('button')) return;
      if (/^(\d{1,2}:\d\d\s*[ap]m|\d{1,2} [A-Z][a-z]{2}( \d{4})?|yesterday)$/i.test(t) && !e.children.length) { mark(e, 'data-pp-tone', 'when'); return; }
      var bg = shade(c.backgroundColor), r = e.getBoundingClientRect();
      if (bg.a > 0.03 && bg.grey && r.height > 26 && r.width > 120 && !e.hasAttribute('data-pp-tone')) mark(e, 'data-pp-tone', r.height > w.innerHeight * 0.6 && r.width > w.innerWidth * 0.9 ? 'page' : 'msg');
      var i = shade(c.color);
      if (!e.hasAttribute('data-pp-inks') && i.grey && (LIGHT ? i.l > 0.6 : i.l < 0.4) && shade(c.backgroundColor).a < 0.5) mark(e, 'data-pp-inks', '');
    }
    function all(top) { if (top.nodeType !== 1 || !top.isConnected) return; one(top); var x = top.querySelectorAll('*'); for (var i = 0; i < x.length && i < 6000; i++) one(x[i]); }
    /* Only the real comments box, which has a place to write a comment. Never a human check. */
    function isRoom() { return !!d.body && !!d.querySelector('textarea[placeholder*=comment i],textarea[placeholder*=message i]') && !d.querySelector('[name^=cf-turnstile],iframe[src*=challenges]'); }
    function go() {
      if (!on || !isRoom()) return;
      if (!d.querySelector('style[data-pp-room-css]')) { var st = d.createElement('style'); st.setAttribute('data-pp-room-css', ''); st.textContent = CSS; (d.head || d.documentElement).appendChild(st); }
      mark(d.documentElement, 'data-pp-room', '');
      all(d.body);
    }
    new w.MutationObserver(function (list) {
      if (!on) return;
      if (!d.documentElement.hasAttribute('data-pp-room')) { go(); return; }
      list.forEach(function (r) { r.addedNodes.forEach(function (n) { try { all(n); } catch (x) { } }); });
      if (!timer) timer = w.setTimeout(function () { timer = 0; go(); }, 700); /* what was coloured a moment later */
    }).observe(d, { childList: true, subtree: true });
    var api = function (yes) {
      on = yes;
      if (on) go(); else if (d.documentElement) d.documentElement.removeAttribute('data-pp-room');
      return !!d.documentElement && d.documentElement.hasAttribute('data-pp-room');
    };
    Object.defineProperty(w, '__ppRoom', { value: api });
    return api;
  }
  if (window !== window.top && window.parent !== window.top) {
    window.addEventListener('message', function (e) {
      if (e.source !== window.parent || !e.data || typeof e.data.ppRoom !== 'boolean' || !/^https:\/\/[\w-]+\.perchance\.org$/.test(e.origin)) return;
      if (room(window)(e.data.ppRoom)) window.parent.postMessage({ ppRoomOn: true }, e.origin);
    });
    return;
  }
  if (window === window.top || window.__ppSkin) return;
  var slug = location.pathname.split('/')[1] || '';
  var KIND = { 'ai-text-to-image-generator': 'image', 'ai-photo-generator': 'image', 'ai-anime-generator': 'image', 'ai-character-generator': 'image',
    'ai-chat': 'chat', 'ai-character-chat': 'talk', 'ai-story-generator': 'write', 'ai-rpg': 'write', 'ai-text-generator': 'write',
    welcome: 'read', tutorial: 'read', examples: 'read', 'advanced-tutorial': 'read' }[slug];
  if (!KIND) return;
  var on = %SKIN%, LIGHT = %LIGHT%, FONT = 'Roboto,system-ui,sans-serif', S = 'html[data-pp-skin] ';
  Object.defineProperty(window, '__ppSkin', { value: function () { return on; } });

  var CSS = `
html[data-pp-skin]{color-scheme:${LIGHT ? 'light' : 'dark'}!important;background:#0C0C0E!important}
S body{background:#0C0C0E!important;color:#EDEDEF!important;font-family:${FONT}!important;-webkit-text-size-adjust:none}
html[data-pp-skin]:not([data-pp-skin=talk]) :is(p,li,h1,h2,h3,label,summary){font-family:${FONT}!important}
S :is(button,input,textarea,select){font-family:${FONT}!important}
S a{color:#A5B4FC!important}
S h1[data-ppt]{font-size:0!important;text-align:left!important;margin:18px var(--ppx,16px) 14px!important;line-height:1.25!important}
S h1[data-ppt]::after{content:attr(data-ppt);font:600 24px/1.25 ${FONT};color:#EDEDEF}
S h1[data-ppt] *{font-size:0!important}
S [data-pp-bg=none]{background-color:transparent!important;border-color:#28272C!important;box-shadow:none!important}
S [data-pp-bg=panel]{background-color:#151517!important;border-color:#28272C!important;box-shadow:none!important}
S [data-pp-bg=page]{background-color:#0C0C0E!important;border-color:#1C1B20!important;box-shadow:none!important}
S [data-pp-ink]{color:#EDEDEF!important}
S :is(textarea,input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color],[type=button],[type=submit]),select){box-sizing:border-box!important;background-color:#151517!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:12px!important;font-size:16px!important;line-height:1.45!important;box-shadow:none!important;outline:0!important}
S :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color]),select){min-height:48px!important;padding:0 14px!important}
S textarea{padding:12px 14px!important}
S :is(textarea,input,select):focus{border-color:#5F62F1!important}
S ::placeholder{color:#8C8C98!important;opacity:1!important}
S :is(input[type=checkbox],input[type=radio]){accent-color:#5F62F1;width:18px;height:18px}
S button:not([data-pp-card]){background:none!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:12px!important;box-shadow:none!important;min-height:44px!important;padding:0 14px!important;font-size:15px!important;line-height:1.3!important;text-shadow:none!important;opacity:1!important}
S button:not([data-pp-card]):active{background:#19181D!important}
S button:not([data-pp-card]):disabled{color:#6B6A73!important;border-color:#28272C!important}
S button[data-ppl]{font-size:0!important}
S button[data-ppl]>*:not(input,[data-pp-file]){display:none!important}
S button[data-ppl]::after{content:attr(data-ppl)!important;font:500 15px/1.3 ${FONT}!important;display:inline!important;position:static!important}
S button[data-ppl]::before{content:none!important}
S button[data-pp-main]:not([data-pp-card]){display:block!important;width:calc(100% - 2*var(--ppx,16px))!important;max-width:none!important;min-height:54px!important;margin:16px var(--ppx,16px)!important;background:#5F62F1!important;border-color:#5F62F1!important;color:#FFF!important;transform:none!important}
S button[data-pp-main]:not([data-pp-card])::after{font-size:17px!important}
S button[data-pp-main]:not([data-pp-card]):active{background:#4F52D8!important}
S button[data-pp-main]:not([data-pp-card]):disabled{background:#19181D!important;border-color:#28272C!important;color:#A8A8B0!important}
S button[data-pp-card]{background-color:#151517!important;color:#EDEDEF!important;border:1px solid #28272C!important;border-radius:12px!important}
S [data-pp-ink=soft]{color:#A8A8B0!important}
S [data-pp-lift]{margin-top:8px!important}
html[data-pp-skin]:not([data-pp-skin=talk]) button[data-ppl]:not([data-pp-main]){margin-top:4px!important;margin-bottom:4px!important}
html[data-pp-skin=chat] .cm-editor{margin:0 var(--ppx,16px) 12px!important;padding:8px 10px!important;box-sizing:border-box!important;width:auto!important}
S [data-pp-mainrow]{display:block!important;width:100%!important;margin:0!important;padding:0!important;transform:none!important}
S [data-pp-off]{display:none!important}
S [data-pp-head]{display:block!important;font-size:0!important;text-align:left!important;margin:22px var(--ppx,16px) 8px!important}
S [data-pp-head]>*{display:none!important}
S [data-pp-head]::after{content:attr(data-pp-head);font:500 15px/1.4 ${FONT};color:#A8A8B0}
S [data-pp-label]{font-size:0!important}
S [data-pp-label]::after{content:attr(data-pp-label);font:500 14px/1.4 ${FONT};color:#A8A8B0}
S [data-pp-fields]{display:flex!important;flex-wrap:wrap!important;justify-content:flex-start!important;align-items:flex-end!important;gap:14px 12px!important;margin:0!important;padding:0 var(--ppx,16px)!important;width:auto!important;max-width:none!important;box-sizing:border-box!important;text-align:left!important}
S [data-pp-field]{flex:1 1 calc(50% - 12px)!important;min-width:0!important;width:auto!important;max-width:none!important;margin:0!important;padding:0!important;text-align:left!important;box-sizing:border-box!important}
S [data-pp-field=wide]{flex-basis:100%!important}
S [data-pp-field] :is(textarea,select,input:not([type=checkbox])){width:100%!important;max-width:none!important;margin:4px 0 0!important}
S [data-pp-field] textarea{min-height:120px!important}
S [data-pp-ideas]{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:10px!important;width:100%!important}
S [data-pp-ideas]>*{width:100%!important;margin:0!important}
S [data-pp-ideabar]{display:flex!important;flex-direction:row!important;gap:8px!important;position:static!important;height:auto!important}
S [data-pp-ideabar] button{flex:1 1 0!important;width:auto!important;height:44px!important;margin:0!important;padding:0 6px!important}
S [data-pp-tips]:not([data-open]){display:none!important}
S [data-pp-tips]{margin:0 var(--ppx,16px) 20px!important;padding:4px 0 0 18px!important;font-size:15px!important;line-height:1.55!important;color:#A8A8B0!important;text-align:left!important}
S [data-pp-tips] li{margin:0 0 12px!important}
S button.pp-tips{display:block!important;margin:24px var(--ppx,16px) 10px!important;padding:0!important;border:0!important;color:#A5B4FC!important;text-align:left!important}
html:not([data-pp-skin]) .pp-tips{display:none!important}
S .cm-editor,S .CodeMirror{background:#151517!important;color:#EDEDEF!important;border:1px solid #3A393F!important;border-radius:12px!important;font-size:16px!important}
S .cm-gutters{background:#151517!important;color:#6B6A73!important;border:0!important}
S .cm-content{caret-color:#A5B4FC!important}
S hr{border:0!important;border-top:1px solid #28272C!important}
html[data-pp-skin=chat] :is(textarea,input:not([type=checkbox])),html[data-pp-skin=write] textarea{width:calc(100% - 2*var(--ppx,16px))!important;max-width:none!important;margin-left:var(--ppx,16px)!important;margin-right:var(--ppx,16px)!important}
html[data-pp-skin=chat] input:not([type=checkbox]){margin-top:5px!important;margin-bottom:5px!important}
S [data-ppi]{font-size:0!important;color:#A8A8B0!important;opacity:1!important;filter:none!important;text-decoration:none!important}
S [data-ppi]>*:not(input,[data-pp-file]){display:none!important}
S [data-ppi]::after{content:''!important;display:inline-block!important;width:18px;height:18px;vertical-align:middle;background:currentColor;-webkit-mask:var(--ppi) center/contain no-repeat;mask:var(--ppi) center/contain no-repeat}
S button[data-ppi]{padding:0 10px!important;min-width:40px!important}
S button[data-pp-accent]:not([data-pp-card]){background:#5F62F1!important;border-color:#5F62F1!important;color:#FFF!important}
S button[data-pp-accent]:not([data-pp-card]):active{background:#4F52D8!important}
S button[data-pp-accent]:not([data-pp-card]):disabled{background:#19181D!important;border-color:#28272C!important;color:#A8A8B0!important}
S [data-pp-light]{color:rgb(21,21,23)!important}
S [data-pp-in]:not([data-pp-ideas]){display:block!important;position:static!important;float:none!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;box-sizing:border-box!important;text-align:left!important}
S [data-pp-field]{background:none!important;border:0!important;box-shadow:none!important}
S button[data-ppi]:not([data-pp-card]){font-size:0!important}
S [data-pp-flat]{display:inline-block!important;min-height:22px;line-height:22px!important}
html[data-pp-skin=talk] button:not([data-pp-card],[data-pp-main]){min-height:38px!important}
html[data-pp-skin=talk] button[data-ppl]::after{font-size:14px!important}
html[data-pp-skin=talk] button.pp-row:not([data-pp-card],[data-pp-main]){border:0!important;text-align:left!important;justify-content:flex-start!important;border-radius:8px!important}
html[data-pp-skin=talk] h2{font-weight:600!important;font-size:19px!important;color:#EDEDEF!important}
html[data-pp-skin=talk] [data-pp-person]{width:calc(100% - 32px)!important;max-width:560px!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}
html[data-pp-skin=talk] [data-pp-tap]{border:1px solid #28272C!important;border-radius:12px!important}
html[data-pp-skin=talk] img{border-radius:8px}
/* small buttons and tick boxes that Perchance lays over a text box get a row of their own */
S [data-pp-over]{display:flex!important;flex-flow:row wrap!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;width:100%!important;max-width:none!important;height:auto!important;margin-left:0!important;margin-right:0!important;padding:0 var(--ppx,16px)!important;box-sizing:border-box!important;text-align:left!important}
S [data-pp-over]>*{flex:0 0 auto}
html[data-pp-skin=write] [data-pp-over]{padding-top:8px!important}
S [data-pp-over]>:is(div,p):not([data-pp-chip]){flex:1 1 100%!important}
S [data-pp-chip]{position:static!important;transform:none!important;float:none!important;width:auto!important;max-width:100%!important;margin:0!important;background:none!important;box-shadow:none!important}
S [data-pp-chip]:not(button){border:0!important;padding:0!important}
S [data-pp-chip^=top]{order:-1!important}
S [data-pp-chip$=right]{margin-left:auto!important}
S [data-pp-over][data-pp-over] [data-pp-chip] button:not([data-pp-main]),S [data-pp-over][data-pp-over] button[data-pp-chip]:not([data-pp-main]){margin-top:0!important;margin-bottom:0!important}
S [data-pp-chip] button+button{margin-left:8px!important}
S [data-pp-chip] [data-pp-lift],S [data-pp-chip][data-pp-lift]{margin:0!important}
S [data-pp-chip] :is(div,span){position:static!important;transform:none!important;margin:0!important;padding:0!important}
S [data-pp-tall]{height:auto!important;max-height:none!important}
S [data-pp-check]{display:inline-flex!important;align-items:center!important;gap:8px!important;min-height:40px!important;font-size:15px!important;color:#A8A8B0!important}
S [data-pp-check] *{font-size:15px!important}
html[data-pp-skin]:not([data-pp-tight]) [data-pp-wide]{width:100%!important;max-width:none!important;align-self:stretch!important;box-sizing:border-box!important;margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important}
S [data-pp-wrap]{flex-wrap:wrap!important}
S [data-pp-head]{align-self:stretch!important}
S [data-pp-bare]{background:none!important;border:0!important;box-shadow:none!important}
S p[data-pp-text]{padding-left:0!important;padding-right:0!important}
S [data-pp-bg=panel]>button[data-pp-card]{border:0!important;background:none!important;border-radius:0!important}
S button[data-ppl]:not([data-pp-main],[data-pp-card]){min-width:max-content!important;flex-shrink:0!important}
S [data-pp-ring]{border-color:#5F62F1!important;outline-color:#5F62F1!important}
S [data-pp-text]{text-align:left!important;margin-left:var(--ppx,16px)!important;margin-right:var(--ppx,16px)!important;line-height:1.5!important;color:#A8A8B0!important}
S [data-pp-text] b{color:#EDEDEF!important}
S [data-pp-bg=panel]{border-radius:12px}
html[data-pp-skin=write] select[data-pp-alone]{display:block!important;width:calc(100% - 2*var(--ppx,16px))!important;max-width:none!important;margin-left:var(--ppx,16px)!important;margin-right:var(--ppx,16px)!important}
html[data-pp-skin=talk] [data-pp-chatbar]{margin:3px 0 14px!important}
html[data-pp-skin=talk] ::-webkit-scrollbar{width:4px;height:0}
html[data-pp-skin=talk] ::-webkit-scrollbar-thumb{background:#3A393F;border-radius:2px}
html[data-pp-skin=talk] ::-webkit-scrollbar-track{background:none}
/* what Perchance hides stays hidden, whatever is said above */
S [style*="display: none"][style*="display: none"][style*="display: none"][style*="display: none"],S [style*="display:none"][style*="display:none"][style*="display:none"][style*="display:none"],S [hidden][hidden][hidden][hidden]{display:none!important}
html[data-pp-skin=read] body{font-size:16px!important;line-height:1.6!important}
html[data-pp-skin=read] :is(pre,code){background:#151517!important;color:#EDEDEF!important}
`.replace(/^S /gm, S).replace(/,S /g, ',' + S);

  /* ---- words ---- */
  var SIGNS = { '\u{1F3B2}': 'Random idea', '\u{1F9E0}': 'AI idea', '\u2795': 'Add a style', '\u{1F5D1}': 'Delete', '\u{1F4CC}': 'Pin', '\u{1F517}': 'Link', '\u{1F6E1}\u{1F4BE}': 'Save to gallery', '\u2699': 'Options', '\u22EF': 'More', '\u2715': 'Close',
    '\u{1F5BC}': 'Picture', '\u{1F3B9}': 'Music', '+': 'Add', '\u2B07': 'Down', '\u2B06': 'Up', '\u{1F44D}': 'Good', '\u{1F44E}': 'Bad', '\u270F': 'Edit', '\u{1F504}': 'Again', '\u{1F501}': 'Again', '\u{1F4CB}': 'Copy', '\u{1F50A}': 'Read aloud', '\u23F9': 'Stop', '\u23F8': 'Pause', '\u25B6': 'Play' };
  var WORDS = { 'persona / chat': 'Chat with this', 'image gen': 'Images', 'advanced chat': 'Character chat', 'bot character description': 'AI character', 'anon character description': 'Your character', 'scenario & lore': 'Setting', 'chat logs': 'Chat', 'copy story (no summaries)': 'Copy story', 'copy adventure without summaries': 'Copy adventure', 'copy chat logs without summaries': 'Copy chat', 'anti-description (optional)': 'Leave out (optional)', 'how many?': 'How many' };
  var TALK = { 'edit character': 'Character', 'set ur name/pic': 'Your profile', 'toggle pics': 'Pictures on or off', 'change user name': 'Your name', 'change user pic': 'Your picture', 'toggle autoreply': 'Auto reply', 'response length\u2026': 'Reply length', 'reply as\u2026': 'Reply as',
    'new chat / character': 'New chat', 'create new character': 'Create a character', export: 'Back up', import: 'Restore', 'ai-rpg': 'RPG', 'ai-chat': 'AI chat', images: 'Images' };
  if (KIND === 'talk') Object.assign(WORDS, TALK);
  /* Character chat is packed tight, so its lone symbols become line icons of the same size. */
  var LINES = { edit: 'M4 20l1-4L16.500 4.500l3 3L8 19zM14 7l3 3', bin: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5', again: 'M19.500 12a7.500 7.500 0 1 1-2.500-5.600M17.300 2.800v4h-4', star: 'M12 3.500l2.600 5.500 6 .7-4.400 4.100 1.100 6L12 16.900l-5.300 2.900 1.100-6L3.400 9.700l6-.7z',
    folder: 'M3.500 6h6l2 2.500h9V19h-17z', tag: 'M4 4h8l8.500 8.500-7.500 7.500L4.500 11.500zM8 8v.1', save: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', people: 'M9 11.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600M3 19c.4-3.300 2.800-5 6-5s5.600 1.700 6 5M15.500 6a3.300 3.300 0 0 1 0 6M17.500 14.500c2 .6 3.200 2.200 3.500 4.500',
    link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17', find: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500l5 5', menu: 'M4 7h16M4 12h16M4 17h16', full: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5', person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.500 20c.6-4 3.600-6 7.500-6s6.900 2 7.500 6',
    copy: 'M9 9h10.500v10.500H9zM6 15H4.500V4.500H15V6', image: 'M4 5h16v14H4zM4 17l5-4.500 3.200 2.800L16 11l4 4', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', send: 'M4 12h15M13 6l6 6-6 6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', left: 'M14.500 6l-6 6 6 6', right: 'M9.500 6l6 6-6 6', brain: 'M11 4c1 6 2.800 7.800 8.500 9-5.700 1.200-7.500 3-8.500 9-1-6-2.800-7.800-8.500-9C8.200 11.800 10 10 11 4z', stop: 'M7 7h10v10H7z', sound: 'M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4.500 4.500 0 0 1 0 6', dots: 'M5.500 12h.01M12 12h.01M18.500 12h.01', up: 'M6 14.500l6-6 6 6', down: 'M6 9.500l6 6 6-6' };
  var DRAW = { '\u22EF': 'dots', '\u2026': 'dots', '\u270F': 'edit', '\u{1F5D1}': 'bin', '\u{1F501}': 'again', '\u{1F504}': 'again', '\u2B50': 'star', '\u{1F4C1}': 'folder', '\u{1F4C2}': 'folder', '\u{1F3F7}': 'tag', '\u{1F4BE}': 'save', '\u{1F465}': 'people', '\u{1F517}': 'link', '\u{1F50E}': 'find', '\u{1F50D}': 'find', '\u2630': 'menu', '\u21F1': 'full', '\u{1F464}': 'person', '\u{1F464}\u270F': 'person', '\u2FFB': 'copy', '\u{1F4CB}': 'copy', '\u{1F5BC}': 'image', '\u2795': 'plus', '+': 'plus',
    '\u2716': 'close', '\u2715': 'close', '\u274C': 'close', '\u27A1': 'send', '\u2699': 'gear', '\u{1F9E0}': 'brain', '\u23F9': 'stop', '\u{1F6D1}': 'stop', '\u{1F50A}': 'sound', '\u25C0': 'left', '\u25B6': 'right', '\u2B05': 'left', '\u2B06': 'up', '\u2B07': 'down' };
  function draw(e) {
    var raw = (e.textContent || '').replace(/[\uFE0E\uFE0F\u200D\s]/g, ''), k = raw.length < 6 && DRAW[raw];
    if (!k) { if (e.hasAttribute('data-ppi')) { e.removeAttribute('data-ppi'); e.style.removeProperty('--ppi'); } return false; }
    if (e.getAttribute('data-ppi') !== k) {
      e.style.setProperty('--ppi', "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='" + (k === 'dots' ? 3 : 1.7) + "' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='" + LINES[k] + "'/%3E%3C/svg%3E\")");
      if (e.tagName !== 'BUTTON' && getComputedStyle(e).display === 'inline') put(e, 'data-pp-flat', '');
      put(e, 'data-ppi', k);
      if (!e.title && !e.getAttribute('aria-label')) e.setAttribute('aria-label', { edit: 'Edit', bin: 'Delete', again: 'Try again', star: 'Favourite', folder: 'Folder', tag: 'Rename', save: 'Save', people: 'Duplicate', link: 'Share', find: 'Search', menu: 'Menu', full: 'Full screen', plus: 'Add', close: 'Close', dots: 'More' }[k] || k);
    }
    return true;
  }
  function plain(s) { return s.replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0E\uFE0F\u200D\u20E3\u25B6]/gu, '').replace(/^\s*\u2014+|\u2014+\s*$/g, '').replace(/\s+/g, ' ').trim(); }
  function say(raw) {
    var t = plain(raw), sign = raw.replace(/[\uFE0E\uFE0F\u200D\s]/g, '');
    if (!/[\p{L}\p{N}]/u.test(t)) return SIGNS[sign] || '';
    t = WORDS[t.toLowerCase()] || t;
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function put(e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  function control(e) { return /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/^(hidden|checkbox|radio|file)$/.test(e.type); }
  function controls(e) { return Array.prototype.filter.call(e.querySelectorAll('input,textarea,select'), control); }

  /* ---- buttons ---- */
  /* Perchance's light and dark button: a night view, or a sunrise once the page is dark. */
  var NIGHT = /^\s*[\u{1F303}-\u{1F307}\u{1F311}-\u{1F31E}\u2600]\uFE0F?\s*$/u;
  var forced = [];
  function words(b, t) {
    put(b, 'data-ppl', t);
    /* some buttons fix their own letter size, which would leave the old words showing */
    if (getComputedStyle(b).fontSize !== '0px') { forced.push([b, b.style.getPropertyValue('font-size'), b.style.getPropertyPriority('font-size')]); b.style.setProperty('font-size', '0', 'important'); }
  }
  var MAIN = { image: /^generat/i, chat: /^send message/i, write: /^(begin|generate|start)/i }[KIND];
  function button(b) {
    if (NIGHT.test(b.textContent)) { put(b, 'data-pp-off', ''); return; } /* light and dark are the app's setting */
    if (b.classList.contains('pp-tips')) return;
    var long = b.textContent.trim().length;
    if (b.querySelector('img,video,canvas,svg') || long > 60 || (long > 40 && b.querySelector('div'))) {
      put(b, 'data-pp-card', '');
      Array.prototype.forEach.call(b.querySelectorAll('*'), ink);
      return;
    }
    if (b.parentElement && parseFloat(getComputedStyle(b.parentElement).marginTop) < 0) put(b.parentElement, 'data-pp-lift', '');
    Array.prototype.forEach.call(b.querySelectorAll('input'), function (i) { for (var p = i; p && p !== b; p = p.parentElement) put(p, 'data-pp-file', ''); });
    if ((KIND === 'talk' || /^\s*[\u22EF\u2026]\s*$/.test(b.textContent)) && draw(b)) { b.removeAttribute('data-ppl'); return; }
    var t = say(b.textContent || '');
    if (KIND === 'talk') {
      if (/^(send|save|save character|create a character|new chat|ok|submit|done|continue|start chat)$/i.test(t)) put(b, 'data-pp-accent', ''); else b.removeAttribute('data-pp-accent');
      /* a column of buttons is a menu */
      var up = b.parentElement, list = up ? Array.prototype.filter.call(up.children, function (k) { return k.tagName === 'BUTTON'; }) : [];
      b.classList.toggle('pp-row', list.length > 3 && list.length === up.children.length && (/^column/.test(getComputedStyle(up).flexDirection) || Math.abs(list[0].getBoundingClientRect().left - list[1].getBoundingClientRect().left) < 3 && list[1].getBoundingClientRect().top > list[0].getBoundingClientRect().top + 8));
    }
    if (t) words(b, t); else b.removeAttribute('data-ppl');
    if (KIND === 'talk' && t === 'Character' && b.parentElement) put(b.parentElement, 'data-pp-chatbar', '');
    if (MAIN && MAIN.test(t)) {
      /* the page's first one is the main action, and the same button stays so while it says "generating" */
      var other = document.querySelector('[data-pp-main]');
      if (other && other !== b && other.isConnected && (other.offsetWidth || !b.offsetWidth)) return;
      if (other && other !== b) other.removeAttribute('data-pp-main');
      put(b, 'data-pp-main', '');
      for (var p = b.parentElement, i = 0; p && p !== document.body && i < 2 && !controls(p).length && p.querySelectorAll('button').length === 1; p = p.parentElement, i++) put(p, 'data-pp-mainrow', '');
      if (KIND !== 'image') widen(b);
    }
  }

  /* ---- layout of the chat and writing pages ---- */
  /* Boxes that shrink to fit what's in them would keep a full-width button or text box narrow. */
  function widen(e) {
    for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      var r = p.getBoundingClientRect(), c = getComputedStyle(p), up = p.parentElement, u = getComputedStyle(up);
      if (!r.width || r.width > innerWidth * 0.85 || /absolute|fixed/.test(c.position) || /auto|scroll/.test(u.overflowX)) return;
      put(p, 'data-pp-wide', '');
      if (/flex/.test(u.display) && /^row/.test(u.flexDirection)) put(up, 'data-pp-wrap', '');
    }
  }
  function inRow(e) { var c = getComputedStyle(e.parentElement); return /flex/.test(c.display) && /^row/.test(c.flexDirection) && e.parentElement.children.length > 1 && !e.parentElement.hasAttribute('data-pp-over'); }
  /* Finds what floats over a text box, and gives it a row above or below instead. */
  function unstack(c) {
    var q = c.getBoundingClientRect();
    if (!q.width) return;
    for (var par = c.parentElement, i = 0; par && par !== document.body && i < 2; par = par.parentElement, i++) {
      Array.prototype.forEach.call(par.children, function (k) {
        if (k.contains(c) || k.hasAttribute('data-pp-chip') || !/^(DIV|SPAN|LABEL|BUTTON)$/.test(k.tagName)) return;
        var s = getComputedStyle(k), r = k.getBoundingClientRect();
        if (s.position !== 'absolute' || s.display === 'none' || s.visibility === 'hidden' || !r.width || r.height > 100) return;
        if (k.tagName !== 'BUTTON' && !k.querySelector('button,input[type=checkbox]')) return;
        if (r.bottom < q.top - 30 || r.top > q.bottom + 40) return;
        put(par, 'data-pp-over', '');
        put(k, 'data-pp-chip', (r.top + r.height / 2 < q.top + Math.min(q.height / 2, 60) ? 'top' : 'bottom') + (r.left + r.width / 2 > q.left + q.width * 0.62 ? '-right' : ''));
        if (k.querySelector('input[type=checkbox]')) put(k, 'data-pp-check', '');
      });
    }
  }
  /* The rows made above can be taller than the space Perchance fixed for them. */
  var pushed = new WeakMap();
  function room4rows() {
    var rows = Array.prototype.filter.call(document.querySelectorAll('[data-pp-over]'), function (e) { return e.offsetHeight; });
    rows.forEach(function (e) {
      for (var p = e.parentElement, i = 0; p && p !== document.body && i < 5; p = p.parentElement, i++) {
        if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.clientHeight > innerHeight * 0.6) break;
        if (e.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom + 1) put(p, 'data-pp-tall', '');
      }
    });
    /* Whatever still lies over a row moves down until it's clear. */
    var after = document.querySelectorAll('[data-pp-head],[data-pp-main],textarea,.cm-editor,[data-pp-over]');
    rows.forEach(function (e) {
      var b = e.getBoundingClientRect().bottom;
      Array.prototype.some.call(after, function (h) {
        if (!(e.compareDocumentPosition(h) & 4) || e.contains(h) || !h.offsetHeight) return false;
        var over = Math.round(b - h.getBoundingClientRect().top);
        if (over > -4 && over < 160) {
          var n = (pushed.get(h) || parseFloat(getComputedStyle(h).marginTop) || 0) + over + 14;
          pushed.set(h, n); h.style.setProperty('margin-top', n + 'px', 'important');
        }
        return true; /* only the first thing after the row */
      });
    });
  }
  function boxes() {
    document.querySelectorAll('textarea,.cm-editor').forEach(function (c) {
      if (c.parentElement.closest('.cm-editor')) return;
      unstack(c);
      if (!inRow(c) && c.getBoundingClientRect().width < innerWidth * 0.85) widen(c);
      if (c.tagName === 'TEXTAREA') return;
      /* the frame round the chat log, with a second frame inside it */
      var q = c.getBoundingClientRect();
      for (var p = c.parentElement, i = 0; q.width && p && i < 7 && p !== document.body; p = p.parentElement, i++) {
        var r = p.getBoundingClientRect();
        if (q.top - r.top > 14 || r.bottom - q.bottom > 40 || r.width - q.width > 70) break;
        put(p, 'data-pp-bare', '');
      }
    });
    if (KIND === 'chat') document.querySelectorAll('input').forEach(function (c) { if (control(c) && !c.closest('.cm-editor') && !inRow(c)) widen(c); });
    if (KIND === 'write') document.querySelectorAll('select').forEach(function (c) { var h = c.previousElementSibling; if (h && h.hasAttribute('data-pp-head')) { put(c, 'data-pp-alone', ''); widen(c); } });
    document.querySelectorAll('[data-pp-head]').forEach(widen);
  }
  /* A symbol in front of a choice is left out. Only what is shown changes, not what the page reads. */
  var named = [];
  function choices(s) {
    Array.prototype.forEach.call(s.options, function (o) {
      if (o.hasAttribute('label') || !/^\s*\p{Extended_Pictographic}/u.test(o.textContent) || !plain(o.textContent)) return;
      o.label = plain(o.textContent); named.push(o);
    });
  }

  /* ---- fields of the image pages ---- */
  function field(c) {
    var f = c;
    while (f.parentElement && f.parentElement !== document.body && controls(f.parentElement).length === 1 && !Array.prototype.some.call(f.parentElement.querySelectorAll('button'), function (b) { return MAIN && MAIN.test(plain(b.textContent)); })) f = f.parentElement;
    if (f === c || !f.parentElement || f.parentElement === document.body) return;
    var wide = c.tagName !== 'SELECT' || /style/i.test(f.textContent.slice(0, 40));
    put(f, 'data-pp-field', wide ? 'wide' : 'half');
    for (var q = c.parentElement; q && q !== f; q = q.parentElement) put(q, 'data-pp-in', '');
    put(f.parentElement, 'data-pp-fields', '');
    /* the symbol buttons beside the description go under it, as words */
    if (c.tagName === 'TEXTAREA') {
      Array.prototype.forEach.call(f.querySelectorAll('button'), function (b) {
        var bar = b.parentElement;
        if (!bar || bar === f || controls(bar).length || !Array.prototype.every.call(bar.children, function (k) { return k.tagName === 'BUTTON'; })) return;
        put(bar, 'data-pp-ideabar', '');
        bar.removeAttribute('data-pp-in');
        if (bar.parentElement && f.contains(bar.parentElement) && controls(bar.parentElement).length) put(bar.parentElement, 'data-pp-ideas', '');
      });
    }
  }

  /* ---- colours ---- */
  function light(c) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c);
    if (!m) return null;
    return { a: m[4] === undefined ? 1 : +m[4], l: (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255, grey: Math.max(m[1], m[2], m[3]) - Math.min(m[1], m[2], m[3]) < 40 };
  }
  function skip(e) { return !!e.closest('.cm-editor,.CodeMirror,[contenteditable=true],svg,canvas'); }
  /* Dark writing would vanish on the dark page, and the other way round. Greys stay a little softer. */
  function ink(e) {
    if (e.hasAttribute('data-pp-ink')) return;
    var i = light(getComputedStyle(e).color);
    if (!i || !i.grey || (LIGHT ? i.l < 0.55 : i.l > 0.5)) return;
    for (var p = e, n = 0; p && n < 4; p = p.parentElement, n++) if (/url\(/.test(getComputedStyle(p).backgroundImage)) return; /* writing on a picture */
    put(e, 'data-pp-ink', (LIGHT ? i.l < 0.84 : i.l > 0.16) ? 'soft' : '');
  }
  function tint(e) {
    var c = getComputedStyle(e), bg = light(c.backgroundColor), st = e.style;
    /* A character's own colours, set right on the message, are kept. Only make sure they can be read. */
    if (KIND === 'talk' && !e.closest('[data-pp-own]') && (st.background || st.backgroundColor) && bg && bg.a > 0.5 && !bg.grey) {
      put(e, 'data-pp-own', '');
      if (bg.l > 0.55 && !st.color) put(e, 'data-pp-light', '');
    }
    if (e.closest('[data-pp-own]')) return;
    if (e.closest('[data-pp-bare]') === e) return;
    /* Perchance's bright blue outline on what is chosen */
    if (KIND !== 'talk') {
      var was = e.getAttribute('data-pp-bg'); /* look at Perchance's own colour, not the app's */
      e.removeAttribute('data-pp-ring'); if (was !== null) e.removeAttribute('data-pp-bg');
      var ring = /rgb\((\d+), (\d+), (\d+)\)/.exec(parseFloat(c.borderTopWidth) ? c.borderTopColor : parseFloat(c.outlineWidth) && c.outlineStyle !== 'none' ? c.outlineColor : '');
      if (was !== null) e.setAttribute('data-pp-bg', was);
      if (ring && +ring[1] < 60 && +ring[3] > 170) put(e, 'data-pp-ring', '');
    }
    var r = e.getBoundingClientRect(), whole = r.width > innerWidth * 0.8 && r.height > innerHeight * 0.75;
    if (bg && bg.a > 0.04 && c.backgroundImage === 'none' && (LIGHT ? bg.l < 0.5 && !(whole && bg.a < 0.95) : bg.l > 0.5 || (bg.a < 0.3 && bg.grey && !whole) || (KIND !== 'talk' && bg.grey && bg.a > 0.5 && bg.l > 0.1)) && !e.hasAttribute('data-pp-bg')) {
      put(e, 'data-pp-bg', e.closest('[data-pp-field],[data-pp-fields]') ? 'none' : whole && !/fixed|absolute/.test(c.position) ? 'page' : 'panel');
    } else if (e.hasAttribute('data-pp-field') || e.hasAttribute('data-pp-fields')) put(e, 'data-pp-bg', 'none');
    ink(e);
  }

  /* Takes the symbol off the front of a form's labels. Put back if the look is switched off. */
  var trimmed = [];
  function label(e) {
    var near = [e, e.parentElement, e.parentElement && e.parentElement.parentElement].some(function (p) { return p && p !== document.body && p.children.length < 9 && controls(p).length; });
    if (!near) return;
    e.childNodes.forEach(function (n) {
      if (n.nodeType !== 3 || !/^\s*\p{Extended_Pictographic}/u.test(n.data) || !/\p{L}/u.test(n.data)) return;
      trimmed.push([n, n.data]);
      n.data = plain(n.data) + (/\s$/.test(n.data) ? ' ' : '');
      trimmed[trimmed.length - 1][2] = n.data;
    });
  }

  /* ---- character chat ---- */
  function talk(e) {
    var c = getComputedStyle(e);
    if (c.cursor === 'pointer' || e.title) {
      var t = (e.textContent || '').trim();
      if (t && t.length < 8 && !/[\p{L}\p{N}]/u.test(t) && !e.querySelector('img,input') && !(e.parentElement && e.parentElement.closest('[data-ppi]'))) draw(e);
      /* a person or chat you can tap: the whole box, not the pieces in it */
      var up = e.parentElement;
      if (c.cursor === 'pointer' && up && getComputedStyle(up).cursor !== 'pointer' && t.length > 3 && e.tagName === 'DIV') {
        var r = e.getBoundingClientRect(), p = up.getBoundingClientRect();
        if (r.height > 50 && r.height < 260 && r.width > 180) {
          put(e, 'data-pp-tap', '');
          if (p.width - r.width > 30 && p.width > innerWidth * 0.75 && !/^(row|row-reverse)$/.test(/flex/.test(getComputedStyle(up).display) && getComputedStyle(up).flexWrap === 'nowrap' ? getComputedStyle(up).flexDirection : '')) put(e, 'data-pp-person', '');
        }
      }
    }
  }

  /* ---- everything else ---- */
  function own(e) { var s = ''; e.childNodes.forEach(function (n) { if (n.nodeType === 3) s += n.data; }); return s.trim(); }
  function other(e) {
    var t = (e.textContent || '').trim();
    if (e.tagName === 'H1') { put(e, 'data-ppt', say(t) || document.title); return; }
    if ((KIND === 'chat' || KIND === 'write') && t.length > 30 && /^(P|DIV)$/.test(e.tagName) && !e.querySelector('button:not([data-pp-off]),input,textarea,select,p,div,ul') && !e.closest('button,li,.cm-editor,[data-pp-tap]') &&
      (e.tagName === 'P' || getComputedStyle(e).textAlign === 'justify') && !/auto|scroll/.test(getComputedStyle(e.parentElement).overflowX)) put(e, 'data-pp-text', '');
    if (/^(UL|OL)$/.test(e.tagName) && KIND !== 'read' && e.children.length > 2 && t.length > 400 && !e.hasAttribute('data-pp-tips')) {
      put(e, 'data-pp-tips', '');
      var b = document.createElement('button');
      b.className = 'pp-tips'; b.type = 'button'; b.textContent = 'Show tips';
      b.onclick = function () { var open = e.toggleAttribute('data-open'); b.textContent = open ? 'Hide tips' : 'Show tips'; };
      e.before(b);
      return;
    }
    if (KIND === 'read' || !t || t.length > 60 || controls(e).length || e.querySelector('button,a,img')) return;
    if (/^\u2014.*\u2014$/.test(t) && !(e.parentElement && /^\u2014.*\u2014$/.test(e.parentElement.textContent.trim()))) { put(e, 'data-pp-head', say(t)); return; }
    if (/^(click\s*\u27A1|\u2B05\s*click|\u2B06|click)$/.test(t.replace(/[\uFE0E\uFE0F]/g, ''))) { put(e, 'data-pp-off', ''); return; }
    if (!e.children.length && own(e) && /^\p{Extended_Pictographic}/u.test(t) && e.closest('[data-pp-field]')) put(e, 'data-pp-label', say(t));
  }
  function each(top, fn) {
    if (!top.isConnected || top.nodeType !== 1) return;
    fn(top);
    var all = top.querySelectorAll('*');
    for (var i = 0; i < all.length && i < 4000; i++) fn(all[i]);
  }
  function dress(top) {
    if (!top.isConnected || skip(top)) return;
    if (KIND === 'image') each(top, function (e) { if (control(e)) field(e); });
    each(top, function (e) {
      if (/^(SCRIPT|STYLE|IFRAME|OPTION|BR|HEAD|LINK|META)$/.test(e.tagName) || skip(e)) return;
      if (e.tagName === 'BUTTON') { try { button(e); } catch (x) { } return; }
      if (e.tagName === 'SELECT') choices(e);
      if (control(e) || e.closest('button') || (KIND === 'talk' && e.parentElement && e.parentElement.closest('[data-ppi]'))) return;
      if (KIND === 'talk') { talk(e); label(e); if (!e.hasAttribute('data-ppi')) tint(e); } else { other(e); tint(e); }
    });
  }

  /* Keeps 16px at the sides, less whatever space the page leaves there itself. */
  function align() {
    if (KIND === 'chat' || KIND === 'write') boxes();
    document.querySelectorAll('h1[data-ppt],[data-pp-main],[data-pp-fields],[data-pp-head],[data-pp-tips],.pp-tips' + (KIND === 'chat' || KIND === 'write' ? ',textarea,input:not([type=checkbox]),.cm-editor,[data-pp-over],[data-pp-text],[data-pp-alone]' : '')).forEach(function (e) {
      var p = e.parentElement;
      if (!p || !p.getBoundingClientRect().width) return;
      var c = getComputedStyle(p), left = p.getBoundingClientRect().left + parseFloat(c.paddingLeft) + parseFloat(c.borderLeftWidth), v = Math.max(0, Math.round(16 - left)) + 'px';
      if (e.style.getPropertyValue('--ppx') !== v) e.style.setProperty('--ppx', v);
    });
    if (KIND === 'chat' || KIND === 'write') room4rows();
  }
  /* Perchance colours some boxes a moment after they appear, so look at everything again a few times. */
  var again = [];
  function settle() {
    again.forEach(clearTimeout);
    again = [250, 900, 2200, 5000].map(function (ms) { return setTimeout(function () { if (on && document.body) { fresh.add(document.body); flush(); } }, ms); });
  }

  /* ---- keeping up with the page ---- */
  var fresh = new Set(), timer = 0, watch = new MutationObserver(function (list) {
    list.forEach(function (r) {
      var b = r.target.nodeType === 3 ? r.target.parentElement : r.target;
      if (!b || !b.closest) return;
      var btn = b.closest('button');
      if (btn) { fresh.add(btn); return; }
      r.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        fresh.add(n);
        if (/^(STYLE|LINK)$/.test(n.tagName) && !n.hasAttribute('data-pp-skin-css')) settle();
      });
      if (b.tagName === 'H1') fresh.add(b);
    });
    /* This runs before the screen is drawn, so new parts of the page never show in their old look. */
    if (on && document.documentElement) { style(); put(document.documentElement, 'data-pp-skin', KIND); }
    if (!fresh.size) return;
    var now = performance.now(), parts = Array.from(fresh).some(function (e) { return e.isConnected && (/^(BUTTON|TEXTAREA|SELECT|INPUT|H1|UL)$/.test(e.tagName) || e.querySelector('button,textarea,select,input,ul,h1')); });
    if (parts && now - spent > 60) { clearTimeout(timer); flush(); spent = performance.now() + (performance.now() - now) * 3; } /* slow pages get more rest in between */
    else if (!timer) timer = setTimeout(flush, 120);
  });
  var spent = -1000;
  function flush() {
    timer = 0;
    style();
    if (on && document.documentElement.getAttribute('data-pp-skin') !== KIND) put(document.documentElement, 'data-pp-skin', KIND);
    var now = Array.from(fresh);
    fresh.clear();
    if (on) now.forEach(function (e) { try { dress(e); } catch (x) { } });
    if (on && KIND !== 'talk') align();
  }
  /* ---- the comments box ---- */
  var roomOn = false;
  function rooms() {
    document.querySelectorAll('iframe').forEach(function (f) {
      if (f.offsetWidth < 200 || f.offsetHeight < 150) return;
      try { if (f.contentDocument && f.contentDocument.body) { if (room(f.contentWindow)(on)) roomOn = true; return; } } catch (x) { }
      try { f.contentWindow.postMessage({ ppRoom: on }, '*'); } catch (x) { }
    });
  }
  setInterval(function () { if (!document.hidden && document.body) rooms(); }, 900);
  function state(why) { window.top.postMessage({ ppSays: (on ? 'on' : 'off') + (why ? ', ' + why : '') + (document.documentElement && document.documentElement.hasAttribute('data-pp-tight') ? ', narrow' : '') + (roomOn ? ', comments styled' : '') }, 'https://perchance.org'); }

  /* ---- telling the app when the page is ready to be seen ---- */
  var born = Date.now();
  function shown(e) { return !!e && e.offsetWidth > 0; }
  (function look() {
    var there = document.body && (KIND === 'talk' ? Array.prototype.some.call(document.querySelectorAll('textarea'), shown) : KIND === 'read' ? document.body.textContent.trim().length > 200 && document.readyState !== 'loading' : Array.prototype.some.call(document.querySelectorAll('[data-pp-main]'), shown));
    if ((there && on) || (!on && document.readyState !== 'loading') || Date.now() - born > 7000) {
      if (on && document.body) { fresh.add(document.body); flush(); }
      setTimeout(function () { if (on && document.body) { fresh.add(document.body); flush(); } window.__ppSkin.dressed = true; }, 140);
    } else setTimeout(look, 60);
  })();

  function set(yes) {
    on = yes;
    if (document.body) rooms();
    if (!document.documentElement) return; /* the page hasn't begun yet */
    if (on) { put(document.documentElement, 'data-pp-skin', KIND); if (document.body) { fresh.add(document.body); flush(); } }
    else {
      document.documentElement.removeAttribute('data-pp-skin');
      trimmed.forEach(function (t) { if (t[0].data === t[2]) t[0].data = t[1]; });
      trimmed = [];
      named.forEach(function (o) { o.removeAttribute('label'); }); named = [];
      forced.forEach(function (f) { if (f[1]) f[0].style.setProperty('font-size', f[1], f[2]); else f[0].style.removeProperty('font-size'); }); forced = [];
    }
  }
  function style() {
    if (!document.documentElement || document.querySelector('style[data-pp-skin-css]')) return;
    var st = document.createElement('style');
    st.setAttribute('data-pp-skin-css', ''); st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  style(); set(on);
  watch.observe(document, { childList: true, subtree: true, characterData: true });
  document.addEventListener('DOMContentLoaded', function () {
    style(); set(on); settle();
    [document.documentElement, document.body].forEach(function (e) { new MutationObserver(settle).observe(e, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] }); });
  });
  window.addEventListener('load', function () {
    style(); set(on); settle();
    /* If Perchance changed the page so much that its main button can't be reached, use its own look. */
    setTimeout(function () {
      var b = document.querySelector('[data-pp-main]');
      if (on && KIND === 'talk') {
        var box = document.querySelector('textarea[placeholder*=reply i]'), q = box && box.getBoundingClientRect();
        if (q && q.height && (q.width < 100 || q.bottom > innerHeight + 4 || q.right > innerWidth + 5)) set(false);
        return;
      }
      if (!on || !b || !b.offsetWidth) return; /* a hidden button says nothing about the look */
      var r = b.getBoundingClientRect();
      if (r.width >= 80 && r.left > -5 && r.right < innerWidth + 5) { state(); return; }
      /* First give up only the full-width layout. The whole look goes only if the button is out of reach. */
      put(document.documentElement, 'data-pp-tight', '');
      align();
      setTimeout(function () {
        var q = b.getBoundingClientRect(), mid = q.left + q.width / 2;
        if (b.offsetWidth && (mid < 0 || mid > innerWidth)) { set(false); state('main button at ' + Math.round(q.left) + '-' + Math.round(q.right)); } else state();
      }, 300);
    }, 1800);
  });
  /* A tap can show parts of the page that were there all along, but hidden. */
  document.addEventListener('click', function () {
    [300, 1200].forEach(function (ms) { setTimeout(function () { if (on && document.body) { fresh.add(document.body); flush(); } }, ms); });
  }, true);
  window.addEventListener('message', function (e) {
    if (e.data && e.data.ppRoomOn === true && !roomOn) { roomOn = true; state(); }
    if (e.source === window.top && e.origin === 'https://perchance.org' && e.data && typeof e.data.ppSkin === 'boolean') set(e.data.ppSkin);
  });
})();
