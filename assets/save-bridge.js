/* Runs inside Perchance frames only. Hands generated files (blob: and data: links)
   to the app, because Android WebView can't download those by itself. */
(function () {
  var T = '%TOKEN%', J = window.SparkdeckSave, B = {};
  if (!J || window.__sparkdeck) return;
  ['begin', 'chunk', 'end', 'failed', 'imageUrl'].forEach(function (n) { B[n] = J[n].bind(J); });
  Object.defineProperty(window, '__sparkdeck', { value: true });

  var blobs = new Map();
  var make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = function (o) {
    var u = make.apply(URL, arguments);
    if (o instanceof Blob) blobs.set(u, o);
    return u;
  };
  URL.revokeObjectURL = function (u) {
    setTimeout(function () { blobs.delete(u); }, 30000);
    return drop.apply(URL, arguments);
  };

  function getBlob(u) {
    if (blobs.has(u)) return Promise.resolve(blobs.get(u));
    return fetch(u).then(function (r) { return r.blob(); });
  }
  function toBase64(part) {
    return new Promise(function (ok, bad) {
      var r = new FileReader();
      r.onload = function () { ok(r.result.slice(r.result.indexOf(',') + 1)); };
      r.onerror = bad;
      r.readAsDataURL(part);
    });
  }
  function save(url, name, ask) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    getBlob(url).then(async function (b) {
      var id = B.begin(T, name || '', b.type || '', !!ask);
      if (!id) return;
      var step = 786432; /* multiple of 3, so the base64 pieces join cleanly */
      for (var i = 0; i < b.size; i += step) {
        if (!B.chunk(T, id, await toBase64(b.slice(i, i + step)))) return;
      }
      B.end(T, id);
    }).catch(function () { B.failed(T); });
  }
  function savable(a) {
    return !!a && (/^blob:/.test(a.href) || (/^data:/.test(a.href) && a.hasAttribute('download')));
  }

  /* Bubble phase, so the page's own click code has already filled in the link. */
  window.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var a = e.composedPath().find(function (n) { return n.tagName === 'A'; });
    if (!savable(a)) return;
    e.preventDefault();
    save(a.href, a.download, false);
  });
  /* Links clicked by code without being on the page never reach the listener above. */
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && savable(this)) return save(this.href, this.download, false);
    return click.apply(this, arguments);
  };
  var send = EventTarget.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function (e) {
    if (e && e.type === 'click' && !this.isConnected && savable(this)) {
      save(this.href, this.download, false);
      return true;
    }
    return send.apply(this, arguments);
  };

  /* When a page keeps the click to itself, Android reports the file instead and the outer page passes it on. */
  window.addEventListener('message', function (e) {
    if (e.source === window.top && window !== window.top && e.origin === 'https://perchance.org' && e.data && typeof e.data.ppSave === 'string' && /^blob:/.test(e.data.ppSave) && e.data.ppSave.indexOf('blob:' + location.origin + '/') === 0) save(e.data.ppSave, '', false);
  });
  window.addEventListener('contextmenu', function (e) {
    if (e.defaultPrevented) return;
    var img = e.composedPath().find(function (n) { return n.tagName === 'IMG'; });
    if (!img) return;
    var u = img.currentSrc || img.src;
    if (/^(blob|data):/.test(u)) { e.preventDefault(); save(u, '', true); }
    else if (/^https:/.test(u)) { e.preventDefault(); B.imageUrl(T, u); }
  });
})();
