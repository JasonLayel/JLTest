/* ==========================================================================
   Hearth adapters for Juice Studio.

   Juice Studio was written against the Claude artifact runtime: claude.use
   gives it a model, a database and an asset store, and without them nothing
   is saved. These adapters present the same three shapes, backed by Hearth's
   Cloud Function, so her two thousand lines of logic run unchanged and she
   works at a plain URL with Claude closed.

     sample(prompt, opts) / sample.json(...)  ->  POST /api/hearth op "elara"
     db.collection(x).onSnapshot / db.doc(x).set|update  ->  Hearth sync
     assets.upload(blob)                      ->  not yet; see README

   The only change inside her own code is the init block that used to call
   claude.use.
   ========================================================================== */
(function () {
  'use strict';

  var API = '/api/hearth';
  var KKEY = 'hearth.synckey.v1';     /* same key Hearth itself uses */
  var COLLECTIONS = ['sessions', 'checkins', 'drops', 'life', 'meta'];

  function syncKey() {
    try { return localStorage.getItem(KKEY) || ''; } catch (e) { return ''; }
  }

  function post(body, signal) {
    body.companion = 'elara';
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal
    }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error(j.error || ('HTTP ' + r.status));
        e.code = r.status === 429 ? 'rate_limited' : 'error';
        throw e;
      });
      return r.json();
    });
  }

  /* ---------- her brain ---------- */

  function blobToBase64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result);
        var i = s.indexOf(',');
        res({ media_type: blob.type || 'image/jpeg', data: i > -1 ? s.slice(i + 1) : '' });
      };
      fr.onerror = function () { rej(new Error('could not read the image')); };
      fr.readAsDataURL(blob);
    });
  }

  function makeSample() {
    function call(prompt, opts, wantJson) {
      opts = opts || {};
      var imgs = Array.isArray(opts.images) ? opts.images.slice(0, 2) : [];
      /* The only call that carries an image is the verdict on a finished
         piece, which is him asking, so critique is allowed there. */
      var mode = opts.mode || (imgs.length ? 'verdict' : 'session');
      return Promise.all(imgs.map(blobToBase64)).then(function (images) {
        return post({
          op: 'elara',
          prompt: String(prompt || ''),
          json: !!wantJson,
          modelTier: opts.modelTier === 'complex' ? 'complex' : 'quick',
          mode: mode,
          images: images
        }, opts.signal);
      }).catch(function (e) {
        if (e && e.name === 'AbortError') { var c = new Error('cancelled'); c.code = 'cancelled'; throw c; }
        throw e;
      });
    }
    var sample = function (prompt, opts) {
      return call(prompt, opts, false).then(function (d) { return { text: d.text || '' }; });
    };
    sample.json = function (prompt, opts) {
      return call(prompt, opts, true).then(function (d) { return d.value; });
    };
    sample.limits = function () { return Promise.resolve({ images: true }); };
    return sample;
  }

  /* ---------- her memory ----------
     A local map of collections, pushed to Hearth's sync and merged there, so
     the PC and the phone converge on one history. */

  function makeDb() {
    var store = {};
    var listeners = {};
    COLLECTIONS.forEach(function (c) { store[c] = {}; listeners[c] = []; });

    var pushT = null, pushing = false, dirty = false;

    function snapshotOf(col) {
      var m = store[col] || {};
      return {
        docs: Object.keys(m).map(function (id) {
          var d = m[id];
          return { id: id, exists: true, data: function () { return d; } };
        })
      };
    }
    function emit(col) {
      (listeners[col] || []).forEach(function (fn) {
        try { fn(snapshotOf(col)); } catch (e) {}
      });
    }

    /* Only emit collections whose contents actually changed. Every push gets
       its merged result echoed back, and emitting unconditionally would fire
       her snapshot handlers, re-render, and any render that writes would start
       the cycle again. */
    function adopt(juice) {
      if (!juice || typeof juice !== 'object') return;
      Object.keys(juice).forEach(function (c) {
        if (!juice[c] || typeof juice[c] !== 'object') return;
        var before = JSON.stringify(store[c] || {});
        var after = JSON.stringify(juice[c]);
        if (before === after) return;
        store[c] = juice[c];
        if (!listeners[c]) listeners[c] = [];
        emit(c);
      });
    }

    function push() {
      var k = syncKey();
      if (!k) { dirty = false; return Promise.resolve(); }
      if (pushing) { dirty = true; return Promise.resolve(); }
      pushing = true; dirty = false;
      return post({ op: 'push', deviceKey: k, state: { juice: store, updatedAt: new Date().toISOString() } })
        .then(function (d) { if (d && d.state) adopt(d.state.juice); })
        .catch(function () { dirty = true; })
        .then(function () {
          pushing = false;
          if (dirty) { clearTimeout(pushT); pushT = setTimeout(push, 1500); }
        });
    }
    function pushSoon() { clearTimeout(pushT); pushT = setTimeout(push, 1200); }

    function write(col, id, data, replace) {
      if (!store[col]) { store[col] = {}; listeners[col] = listeners[col] || []; }
      var prev = store[col][id] || {};
      store[col][id] = replace
        ? Object.assign({}, data, { _at: Date.now() })
        : Object.assign({}, prev, data, { _at: Date.now() });
      emit(col);
      pushSoon();
      return Promise.resolve();
    }

    var db = {
      collection: function (name) {
        if (!store[name]) { store[name] = {}; listeners[name] = []; }
        return {
          onSnapshot: function (next, err) {
            listeners[name].push(next);
            /* Asynchronous first emit, like the artifact database. Emitting
               synchronously would run the callback before the caller holds the
               unsubscribe handle, which is a trap for anything that wants to
               unsubscribe from inside its own first callback. */
            setTimeout(function () {
              if (listeners[name].indexOf(next) < 0) return;
              try { next(snapshotOf(name)); } catch (e) { if (err) err(e); }
            }, 0);
            return function () {
              var i = listeners[name].indexOf(next);
              if (i > -1) listeners[name].splice(i, 1);
            };
          },
          doc: function (id) { return db.doc(name + '/' + id); }
        };
      },
      doc: function (path) {
        var parts = String(path).split('/');
        var col = parts.shift();
        var id = parts.join('/') || '_';
        return {
          id: id,
          set: function (data) { return write(col, id, data, true); },
          update: function (data) { return write(col, id, data, false); },
          get: function () {
            var d = (store[col] || {})[id];
            return Promise.resolve({ id: id, exists: !!d, data: function () { return d; } });
          },
          collection: function (sub) { return db.collection(col + '/' + id + '/' + sub); }
        };
      },
      /* Hearth-specific, not part of the artifact shape. */
      pull: function () {
        var k = syncKey();
        if (!k) return Promise.resolve(false);
        return post({ op: 'pull', deviceKey: k }).then(function (d) {
          if (d && d.state) adopt(d.state.juice);
          return true;
        }).catch(function () { return false; });
      },
      flush: function () { clearTimeout(pushT); return push(); },
      hasKey: function () { return !!syncKey(); }
    };
    return db;
  }

  window.HearthAdapters = {
    sample: makeSample,
    db: makeDb,
    syncKey: syncKey,
    setSyncKey: function (k) {
      try { k ? localStorage.setItem(KKEY, k) : localStorage.removeItem(KKEY); } catch (e) {}
    },
    collections: COLLECTIONS
  };
})();
