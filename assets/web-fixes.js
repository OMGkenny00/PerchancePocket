/* Runs first in every Perchance frame. Adds browser features that Chrome has and Android's
   built-in web view lacks. Without them some pages stop loading: AI Character Chat calls
   speechSynthesis.getVoices() while starting up. Speech uses the phone's own voices. */
(function () {
  var T = '%TOKEN%';
  /* Kept from the start, so a page can't swap these for its own versions. */
  function own(o, names) { if (!o) return null; var r = {}; names.forEach(function (n) { if (typeof o[n] === 'function') r[n] = o[n].bind(o); }); return r; }
  var V = own(window.SparkdeckVoice, ['voices', 'speak', 'events', 'cancel']), S = own(window.SparkdeckSave, ['share']);
  function add(name, value) {
    Object.defineProperty(window, name, { value: value, configurable: true, writable: true });
  }
  if (!('Notification' in window)) {
    var N = function () { throw new TypeError('Notifications are not available'); };
    N.permission = 'denied';
    N.requestPermission = function (cb) { if (cb) cb('denied'); return Promise.resolve('denied'); };
    add('Notification', N);
  }
  if (!navigator.share && S && S.share) {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: function (d) { return !!d && !d.files && !!(d.url || d.text || d.title); } });
    Object.defineProperty(navigator, 'share', { configurable: true, value: function (d) {
      if (!navigator.canShare(d)) return Promise.reject(new TypeError('Nothing to share'));
      if (navigator.userActivation && !navigator.userActivation.isActive) return Promise.reject(new DOMException('A tap is needed to share', 'NotAllowedError'));
      S.share(T, [d.title, d.text, d.url && new URL(d.url, location.href).href].filter(Boolean).join('\n'));
      return Promise.resolve();
    } });
  }
  if (!navigator.permissions) {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: {
      query: function (q) { var s = new EventTarget(); s.name = q && q.name; s.state = 'prompt'; s.onchange = null; return Promise.resolve(s); }
    } });
  }
  if ('speechSynthesis' in window) return;

  function fire(target, type, extra) {
    var e = new Event(type);
    Object.assign(e, extra || {});
    target.dispatchEvent(e);
    if (typeof target['on' + type] === 'function') target['on' + type](e);
  }
  class SpeechSynthesisUtterance extends EventTarget {
    constructor(text) {
      super();
      this.text = text === undefined ? '' : String(text);
      this.lang = ''; this.voice = null; this.volume = 1; this.rate = 1; this.pitch = 1;
      this.onstart = this.onend = this.onerror = this.onpause = this.onresume = this.onmark = this.onboundary = null;
    }
  }
  var frame = Math.random().toString(36).slice(2), next = 1, waiting = new Map(), voices = [], timer = 0;
  function readVoices() {
    if (!V || voices.length) return;
    try {
      voices = JSON.parse(V.voices(T) || '[]').map(function (v) {
        return { name: v.name, voiceURI: v.name, lang: v.lang, localService: v.local, 'default': v.def };
      });
    } catch (e) { voices = []; }
  }
  function poll() {
    var list = [];
    try { list = JSON.parse(V.events(T, frame) || '[]'); } catch (e) { }
    list.forEach(function (ev) {
      var u = waiting.get(ev.id);
      if (!u) return;
      if (ev.type !== 'start') waiting.delete(ev.id);
      synth.speaking = ev.type === 'start' || waiting.size > 0;
      synth.pending = waiting.size > 1;
      fire(u, ev.type, { utterance: u, charIndex: 0, elapsedTime: 0, error: ev.type === 'error' ? 'synthesis-failed' : undefined });
    });
    if (!waiting.size) { clearInterval(timer); timer = 0; synth.speaking = synth.pending = false; }
  }
  class SpeechSynthesis extends EventTarget {
    constructor() { super(); this.speaking = this.pending = this.paused = false; this.onvoiceschanged = null; }
    getVoices() { readVoices(); return voices.slice(); }
    speak(u) {
      if (!V) { setTimeout(function () { fire(u, 'error', { utterance: u, error: 'synthesis-unavailable' }); }, 0); return; }
      var id = next++;
      waiting.set(id, u);
      this.speaking = true; this.pending = waiting.size > 1;
      V.speak(T, frame, id, String(u.text), u.voice ? String(u.voice.name) : '', String(u.lang || ''), +u.rate || 1, u.pitch === 0 ? 0.1 : +u.pitch || 1, u.volume === 0 ? 0 : +u.volume || 1);
      if (!timer) timer = setInterval(poll, 150);
    }
    cancel() {
      if (V) V.cancel(T);
      var old = Array.from(waiting.values());
      waiting.clear();
      this.speaking = this.pending = false;
      setTimeout(function () { old.forEach(function (u) { fire(u, 'error', { utterance: u, error: 'canceled' }); }); }, 0);
    }
    pause() { }
    resume() { }
  }
  var synth = new SpeechSynthesis();
  add('SpeechSynthesis', SpeechSynthesis);
  add('SpeechSynthesisUtterance', SpeechSynthesisUtterance);
  add('speechSynthesis', synth);
  /* The phone's voices take a moment to load. Browsers announce that with "voiceschanged". */
  var tries = 0, wait = setInterval(function () {
    readVoices();
    if (voices.length) fire(synth, 'voiceschanged');
    if (voices.length || ++tries > 20) clearInterval(wait);
  }, 500);
})();
