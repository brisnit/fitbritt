/*
 * Runs before the app and doesn't depend on it. It keeps the FitBritt screen up until the app is showing, offers
 * a way out if that doesn't happen, and looks after offline copies and updates. It never deletes anything the
 * person saved. Plain old JavaScript on purpose, so it still works when the app's own code can't run.
 */
(function () {
  'use strict';
  var SLOW = 12000, STUCK = 30000, AWAY = 5 * 60000, CHECK = 30 * 60000;
  var isReady = false, failed = false, waiting = null, swapping = false, hiddenAt = 0, checkedAt = 0;
  var by = function (id) { return document.getElementById(id); };
  var session = {
    get: function (k) { try { return sessionStorage.getItem('fitbritt.' + k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem('fitbritt.' + k, v); } catch (e) { /* blocked */ } }
  };

  // ── The startup screen ───────────────────────────────────────────────────
  function whenBody(work) { if (by('boot')) work(); else document.addEventListener('DOMContentLoaded', work); }

  function help(title, text, buttons) {
    whenBody(function () {
      var boot = by('boot'), list = by('boot-buttons');
      boot.style.display = 'flex'; boot.style.opacity = '1'; boot.style.pointerEvents = 'auto';
      boot.setAttribute('role', 'alert'); boot.removeAttribute('aria-label');
      by('boot-title').textContent = title; by('boot-text').textContent = text; list.textContent = '';
      buttons.forEach(function (b, i) {
        var el = document.createElement('button');
        el.type = 'button'; el.textContent = b[0]; if (!i) el.className = 'main';
        el.onclick = function () { b[1](el); };
        list.appendChild(el);
      });
      by('boot-help').hidden = false;
    });
  }
  var RELOAD = ['Try again', function () { location.reload(); }];
  var FRESH = ['Download the app again', function (el) { freshen(el); }];
  var SAVE = ['Save a backup of my data', function (el) { rescue(el); }];

  function slow() { if (!isReady && !failed) help('Still opening', navigator.onLine === false ? 'You’re offline, and FitBritt hasn’t finished downloading on this device yet.' : 'This is taking longer than usual. It may just be a slow connection.', [RELOAD]); }
  function broken() {
    if (failed) return;
    failed = true;
    // A half-updated copy is the likeliest cause, so get a clean one first, once, without asking.
    if (!session.get('freshened')) { session.set('freshened', '1'); online(function (yes) { if (yes) renew(); else explain(); }); } else explain();
  }
  function explain() { failed = true; help('FitBritt didn’t open', 'Nothing you’ve saved has been deleted. Try again first, then download the app again. Neither one touches your data.', [RELOAD, FRESH, SAVE]); }

  function ready() {
    if (isReady) return;
    isReady = true;
    whenBody(function () {
      var boot = by('boot');
      boot.style.opacity = '0'; boot.style.pointerEvents = 'none';
      setTimeout(function () { if (!failed) { boot.style.display = 'none'; by('boot-help').hidden = true; } }, 250);
    });
    // It opened, so a later problem gets its own automatic try.
    setTimeout(function () { if (!failed) session.set('freshened', ''); }, 10000);
  }
  setTimeout(slow, SLOW);
  setTimeout(function () { if (!isReady) explain(); }, STUCK);

  // Before the app is up, any error means it won't come up. After, it only matters if the screen went empty.
  function problem() {
    if (!isReady) { setTimeout(function () { if (!isReady) broken(); }, 1500); return; }
    setTimeout(function () { var root = by('root'); if (root && !root.childElementCount) explain(); }, 400);
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && t.tagName !== 'SCRIPT') return; // A missing picture isn't a crash.
    problem();
  }, true);

  // ── Getting a clean copy of the app ──────────────────────────────────────
  /** Offline, the copy on this device is the only one, so it's never thrown away without checking. */
  function online(done) {
    var over = false, end = function (v) { if (!over) { over = true; done(v); } };
    setTimeout(function () { end(false); }, 6000);
    fetch('/version.json?' + Date.now(), { cache: 'no-store' }).then(function (r) { end(r.ok); }, function () { end(false); });
  }
  /** Asks the service worker to download every file again. If it doesn't answer, starts over without it. */
  function refill(reg) {
    return new Promise(function (resolve, reject) {
      var channel = new MessageChannel();
      channel.port1.onmessage = function (e) { if (e.data === 'done') resolve(); else reject(); };
      setTimeout(reject, 20000);
      reg.active.postMessage({ type: 'refill' }, [channel.port2]);
    });
  }
  function renew() {
    var go = function () { location.reload(); };
    if (!navigator.serviceWorker) { go(); return; }
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg || !reg.active) return;
      return reg.update().catch(function () {}).then(function () { return refill(reg); }).catch(function () {
        return reg.unregister().then(function () { return caches.keys(); }).then(function (names) {
          return Promise.all(names.filter(function (n) { return n.indexOf('fitbritt-app-') === 0; }).map(function (n) { return caches.delete(n); }));
        });
      });
    }).catch(function () {}).then(go);
  }
  function freshen(el) {
    if (el) el.textContent = 'Checking your connection…';
    online(function (yes) { if (yes) { if (el) el.textContent = 'Downloading…'; renew(); } else if (el) el.textContent = 'You’re offline. Tap to try again'; });
  }

  // ── Saving the data without the app ──────────────────────────────────────
  function open(name) {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open(name);
      r.onupgradeneeded = function () { r.transaction.abort(); }; // It didn't exist, so don't create it.
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      setTimeout(function () { reject(new Error('timeout')); }, 8000);
    });
  }
  function all(db, store) {
    return new Promise(function (resolve, reject) {
      var out = [], r = db.transaction(store).objectStore(store).openCursor();
      r.onsuccess = function () { var c = r.result; if (c) { out.push([c.key, c.value]); c.continue(); } else resolve(out); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function base64(buffer) {
    var b = new Uint8Array(buffer), s = '';
    for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return btoa(s);
  }
  /** Writes the same file as Export a backup. Keep it in step with src/data/webStore.ts and backup.ts. */
  function rescue(el) {
    el.textContent = 'Gathering your data…';
    var backup = { app: 'fitbritt', schema: 1, exportedAt: new Date().toISOString(), tables: {}, photos: {} };
    open('fitbritt').then(function (db) {
      return all(db, 'meta').then(function (meta) {
        meta.forEach(function (m) { if (m[0] === 'schema') backup.schema = m[1]; });
        return all(db, 'rows');
      });
    }).then(function (rows) {
      rows.map(function (r) { return r[1]; }).sort(function (a, b) { return a.seq - b.seq; }).forEach(function (r) { (backup.tables[r.table] = backup.tables[r.table] || []).push(r.row); });
      return open('fitbritt-photos').then(function (db) { return all(db, 'photos'); }).then(function (photos) { photos.forEach(function (p) { backup.photos[p[0]] = base64(p[1].bytes); }); }).catch(function () {});
    }).then(function () {
      var file = new File([JSON.stringify(backup)], 'fitbritt-backup-' + backup.exportedAt.slice(0, 10) + '.json', { type: 'application/json' });
      // Sharing has to come straight from a tap, so the file gets one of its own.
      el.textContent = 'Save the file';
      el.onclick = function () {
        if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () {}); return; }
        var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      };
    }).catch(function () { el.textContent = 'There’s no saved data to copy here'; });
  }

  // ── Offline copies and updates ───────────────────────────────────────────
  // Each build writes its version into the page, so the copy on this device always knows which one it is. It's
  // compared with the live /version.json when the app opens, whenever it comes back to the front, and every half
  // hour while it's open. An update only swaps the app's own files: saved data lives in IndexedDB and is never touched.
  var meta = document.querySelector('meta[name="fitbritt-version"]');
  var mine = meta && /^[0-9a-f]{12}$/.test(meta.content) ? meta.content : null;
  var builtMeta = document.querySelector('meta[name="fitbritt-built"]');
  // Remembered across launches, so reopening the app mid-workout doesn't swap versions under it either.
  var kept = { get: function () { try { return localStorage.getItem('fitbritt.workout') === '1'; } catch (e) { return false; } }, set: function (v) { try { if (v) localStorage.setItem('fitbritt.workout', '1'); else localStorage.removeItem('fitbritt.workout'); } catch (e) { /* blocked */ } } };
  var state = { installed: mine, built: builtMeta ? builtMeta.content : null, latest: null, status: 'idle', checkedAt: null, busy: kept.get() };
  var reg = null, checking = null, RECHECK = 60000;
  function tell() { window.dispatchEvent(new Event('fitbritt:update')); }
  function set(status) { state.status = status; window.fitbritt.updateReady = status === 'ready'; tell(); }

  function activate(worker) { if (!worker) return; swapping = true; worker.postMessage({ type: 'activate' }); }
  var touched = false;
  ['pointerdown', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { touched = true; }, { capture: true, once: true }); });
  /** Typing, or in the middle of a workout: never a moment to reload. */
  function interrupting() { return state.busy || /^\/(session|stop-workout)/.test(location.pathname) || !!(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)); }
  function found(worker, atLaunch) {
    if (!navigator.serviceWorker.controller) return; // The first visit. This isn't an update.
    waiting = worker;
    // Before anything is on screen there's nothing to interrupt, so switch now. Otherwise the app asks.
    if ((!isReady || (atLaunch && !touched)) && !interrupting()) { activate(worker); return; }
    set('ready');
  }
  function follow(w) {
    if (!w) return;
    if (state.status !== 'ready') set('downloading');
    w.addEventListener('statechange', function () {
      if (w.state === 'installed') found(w);
      else if (w.state === 'redundant' && !waiting && state.status === 'downloading') set('error');
    });
  }
  function latest() {
    return new Promise(function (resolve) {
      var over = false, end = function (v) { if (!over) { over = true; resolve(v); } };
      setTimeout(function () { end(null); }, 8000);
      fetch('/version.json?' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { end(j && typeof j.version === 'string' ? j.version : null); }, function () { end(null); });
    });
  }
  /** Asks the server which version is live, and starts downloading it if it's newer. Never reloads by itself. */
  function check() {
    if (checking) return checking;
    if (state.status !== 'ready' && state.status !== 'downloading') set('checking');
    checking = Promise.all([latest(), reg ? reg.update().catch(function () {}) : null]).then(function (r) {
      state.checkedAt = new Date().toISOString(); state.latest = r[0];
      if (waiting) set('ready');
      else if (!r[0]) set(navigator.onLine === false ? 'offline' : 'error');
      else if (r[0] === state.installed) set('current');
      else if (reg && reg.installing) follow(reg.installing);
      else if (reg && reg.waiting) found(reg.waiting);
      // Newer on the server, but nothing to install yet: the deployment is still spreading. Next check picks it up.
      else set(reg ? 'downloading' : 'unsupported');
      checking = null;
      return state;
    });
    return checking;
  }
  function watch(r) {
    reg = r;
    if (reg.waiting) found(reg.waiting, true);
    if (reg.installing) follow(reg.installing);
    reg.addEventListener('updatefound', function () { follow(reg.installing); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      // Back after a while, on a main screen, not mid-workout or mid-typing: a good moment to switch.
      if (waiting && hiddenAt && Date.now() - hiddenAt > AWAY && /^\/(workout|food|progress|coach)?$/.test(location.pathname) && !interrupting()) { activate(waiting); return; }
      if (Date.now() - checkedAt > RECHECK) { checkedAt = Date.now(); check(); }
    });
    // iPhones often show an installed app again without any visibility change, so this catches those too.
    window.addEventListener('pageshow', function (e) { if (e.persisted && Date.now() - checkedAt > RECHECK) { checkedAt = Date.now(); check(); } });
    setInterval(function () { if (!document.hidden && Date.now() - checkedAt > CHECK) { checkedAt = Date.now(); check(); } }, 60000);
    checkedAt = Date.now();
    check();
  }
  if ('serviceWorker' in navigator && !/^(19000|8081)$/.test(location.port)) {
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (swapping) { swapping = false; location.reload(); } });
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(watch, function () { state.status = 'unsupported'; });
  } else state.status = 'unsupported';

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.fitbrittPrompt = e; });
  window.fitbritt = {
    ready: ready, updateReady: false, reload: function () { location.reload(); },
    state: function () { return { installed: state.installed, built: state.built, latest: state.latest, status: state.status, checkedAt: state.checkedAt }; },
    check: function () { return reg ? check() : Promise.resolve(state); },
    /** Mid-workout, the app says so, and nothing switches until it's over. */
    busy: function (yes) {
      var was = state.busy; state.busy = !!yes; kept.set(state.busy);
      if (was && !state.busy && waiting) set('ready');
    },
    /** Only ever from a tap. Returns false if now isn't a good moment. */
    update: function () {
      if (state.busy) return false;
      if (waiting) { activate(waiting); return true; }
      location.reload(); return true;
    }
  };
})();
