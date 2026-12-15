/* ==========================================================================
   Hearth — art advisor companion. Phase 1 (text only).

   Plain functions, no modules, no build step, no dependencies — same
   invariants as Ignite and Spark. All state is local; the only network call
   is /api/hearth, which holds the Anthropic key server-side.

   Sections: constants -> state -> api -> router -> beats 1..5 -> arc ->
             settings -> boot
   ========================================================================== */

/* ---------- constants ---------- */

var LS = 'hearth.v1';
var SKEY = 'hearth.session.v1';   /* the live session, so a closed tab does not lose it */
var COMPANION = 'hearth';         /* which companion this build talks to */
var STALE_SESSION_MS = 6 * 3600 * 1000;

/* Ignite's fire tiers, deliberately — one shared vocabulary across the apps. */
var EFFORTS = [
  { id: 1, name: 'Ember',   min: 12, sub: '5–15 min' },
  { id: 2, name: 'Kindle',  min: 25, sub: '15–30 min' },
  { id: 3, name: 'Blaze',   min: 45, sub: '30–60 min' },
  { id: 4, name: 'Inferno', min: 75, sub: '60+ min' }
];

var MEDIUMS = [
  { id: 'T', name: 'On paper', sub: 'traditional' },
  { id: 'D', name: 'Clip Studio', sub: 'digital' }
];

var LANES = [
  { id: 'start',    name: 'Start something',  sub: 'One piece, scoped to fit this sitting.' },
  { id: 'continue', name: 'Carry on',         sub: 'Pick up a piece still in flight.' },
  { id: 'drill',    name: 'Drill construction', sub: 'Arc-one practice. Short, no stakes.' },
  { id: 'hangout',  name: 'Just hang out',    sub: 'Doodle and talk. No goal, and that counts.' }
];

/* Greetings are local and free — opening the app costs nothing. */
var GREETS = [
  'There you are.', 'Hello you.', 'Look who it is.', 'Afternoon.',
  'Right then.', 'Hello, trouble.', 'Good. You came back.'
];

var QUICKS = ['How do I fix this?', 'Is this working?', "I'm lost", 'Talk to me', 'Shush'];

/* Local fallbacks so the app still runs with no backend deployed. */
var FALLBACK_STEPS = [
  { goal: 'Block in the big shape, one value, no detail.',
    doneWhen: 'You can tell what it is from across the room.',
    ref: 'From your reference.',
    cue: 'Big shapes first. Detail is a reward you have not earned yet.',
    escape: 'If the shape fights you, draw the negative space around it instead.' },
  { goal: 'Find the gesture or the main line of the pose.',
    doneWhen: 'One line carries the whole movement.',
    ref: 'From your reference.',
    cue: 'Draw the action, not the outline.',
    escape: 'Redraw it three times fast and keep the best one.' },
  { goal: 'Commit: pick the one thing that makes this piece worth finishing, and push it.',
    doneWhen: 'That one thing reads clearly. Everything else can stay rough.',
    ref: 'From what is already on the page.',
    cue: 'Finished does not mean correct. It means you would show it.',
    escape: 'If it is fighting you, stop here and call it done. That is a win, not a retreat.' }
];

/* ---------- state ---------- */

var state = null;
var meta = null;       /* arc + ledger from the server (compass-derived) */
var session = null;    /* the live session, null when not in one */
var backendOk = null;  /* null unknown, true, false */

function blank() {
  return {
    pieces: [],
    sessions: [],
    ledgerDelta: {},   /* skill id -> level, overrides the compass seed */
    talk: [],          /* the between-sessions thread */
    learned: [],       /* durable notes the companion has picked up */
    prefs: { chattiness: 'normal', theme: 'system', presence: 'normal', blip: true }
  };
}

function load() {
  try {
    var raw = localStorage.getItem(LS);
    state = raw ? JSON.parse(raw) : blank();
  } catch (e) { state = blank(); }
  if (!state.pieces) state.pieces = [];
  if (!state.sessions) state.sessions = [];
  if (!state.ledgerDelta) state.ledgerDelta = {};
  if (!state.talk) state.talk = [];
  if (!state.learned) state.learned = [];
  if (!state.prefs) state.prefs = { chattiness: 'normal', theme: 'system' };
  if (!state.prefs.presence) state.prefs.presence = 'normal';
  if (state.prefs.blip === undefined) state.prefs.blip = true;
}

function save(skipSync) {
  try { localStorage.setItem(LS, JSON.stringify(state)); }
  catch (e) { toast('Could not save. Storage is full or blocked.'); }
  if (!skipSync) syncSoon();
}

function uid(p) { return (p || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function el(id) { return document.getElementById(id); }
function today() { return new Date().toISOString().slice(0, 10); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

var toastTimer = null;
function toast(msg) {
  var t = el('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3200);
}

/* ---------- api ---------- */

function callApi(op, payload, timeoutMs) {
  var ctrl = new AbortController();
  var to = setTimeout(function () { ctrl.abort(); }, timeoutMs || 45000);
  var body = payload || {};
  body.op = op;
  body.companion = COMPANION;
  return fetch('/api/hearth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: ctrl.signal
  }).then(function (r) {
    clearTimeout(to);
    if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
      throw new Error(j.error || ('HTTP ' + r.status));
    });
    backendOk = true;
    return r.json();
  }).catch(function (e) {
    clearTimeout(to);
    if (backendOk !== true) backendOk = false;
    throw e;
  });
}

/* Everything the companion needs about the moment, kept small on purpose. */
function sessionContext() {
  if (!session) return null;
  return {
    lane: session.lane,
    effort: session.effort,
    minutes: session.minutes,
    medium: session.medium,
    elapsedMin: Math.round((Date.now() - session.startedAt) / 60000),
    piece: session.piece ? { title: session.piece.title, brief: session.piece.brief, stage: session.piece.stage } : null,
    steps: session.steps,
    stepIndex: session.stepIndex,
    stepsDone: session.steps.filter(function (s) { return s.done; }).length
  };
}

function recentMessages(n) {
  return session.messages.filter(function (m) { return m.role !== 'sys'; }).slice(-(n || 12));
}

/* ---------- cross-device sync ----------
   Both devices hold a full copy and push it up; the server merges rather
   than overwriting, so a session drawn on the phone and one on the PC on the
   same day both survive. The key is a passphrase typed into each device. */

var KKEY = 'hearth.synckey.v1';
var syncState = 'off';     /* off | idle | syncing | error */
var syncTimer = null;
var syncWanted = false;

function syncKey() {
  try { return localStorage.getItem(KKEY) || ''; } catch (e) { return ''; }
}
function setSyncKey(k) {
  try { k ? localStorage.setItem(KKEY, k) : localStorage.removeItem(KKEY); } catch (e) {}
  syncState = k ? 'idle' : 'off';
}

function payload() {
  return {
    sessions: state.sessions,
    pieces: state.pieces,
    talk: state.talk,
    learned: state.learned,
    ledgerDelta: state.ledgerDelta,
    prefs: state.prefs,
    updatedAt: new Date().toISOString()
  };
}

function adopt(remote) {
  if (!remote) return;
  state.sessions = remote.sessions || [];
  state.pieces = remote.pieces || [];
  state.talk = remote.talk || [];
  state.learned = remote.learned || [];
  state.ledgerDelta = remote.ledgerDelta || {};
  if (remote.prefs) state.prefs = remote.prefs;
  save(true);
}

function setSyncUi(label) {
  var n = el('syncState');
  if (n) n.textContent = label;
}

/** Push, which merges server-side and hands back the merged truth. */
function syncNow(quiet) {
  var k = syncKey();
  if (!k) { syncState = 'off'; return Promise.resolve(); }
  syncState = 'syncing';
  setSyncUi('syncing…');
  return callApi('push', { deviceKey: k, state: payload() }, 25000)
    .then(function (d) {
      if (d.error) throw new Error(d.error);
      adopt(d.state);
      syncState = 'idle';
      setSyncUi('synced just now');
      if (!quiet) toast('Synced.');
      if (current === 'talk') renderTalk();
    })
    .catch(function (e) {
      syncState = 'error';
      setSyncUi('could not sync');
      if (!quiet) toast(String(e.message || 'Sync failed.').slice(0, 90));
    });
}

/** Debounced background push after any local change. */
function syncSoon() {
  if (!syncKey()) return;
  syncWanted = true;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(function () {
    if (!syncWanted) return;
    syncWanted = false;
    syncNow(true);
  }, 4000);
}

/** On boot: pull, merge locally by pushing our copy, adopt the result. */
function syncOnBoot() {
  if (!syncKey()) return Promise.resolve();
  return syncNow(true);
}

/* ---------- live session persistence ----------
   Without this a closed tab, a crash, or the phone backgrounding the page
   loses the whole session including everything said in it. */

function persistSession() {
  try {
    if (!session) { localStorage.removeItem(SKEY); return; }
    session.lastSeen = Date.now();
    localStorage.setItem(SKEY, JSON.stringify(session));
  } catch (e) { /* storage full or blocked; the session still runs */ }
}

function restoreSession() {
  var raw;
  try { raw = localStorage.getItem(SKEY); } catch (e) { return false; }
  if (!raw) return false;
  var s;
  try { s = JSON.parse(raw); } catch (e) { try { localStorage.removeItem(SKEY); } catch (e2) {} return false; }
  if (!s || !s.id) return false;

  var age = Date.now() - (s.lastSeen || s.startedAt || 0);

  /* Left open too long to resume honestly: fold it into history rather than
     throwing it away, the way a lull-based consolidation would. */
  if (age > STALE_SESSION_MS) {
    state.sessions.unshift({
      id: s.id, date: s.date, lane: s.lane,
      pieceId: s.piece ? s.piece.id : null,
      pieceTitle: s.piece ? s.piece.title : null,
      minutes: Math.round(((s.lastSeen || Date.now()) - s.startedAt - (s.pausedMs || 0)) / 60000),
      planned: s.minutes, effort: s.effort, medium: s.medium,
      stepsDone: (s.steps || []).filter(function (x) { return x.done; }).length,
      stepsTotal: (s.steps || []).length,
      outcome: 'parked',
      distilled: 'Session was left open and recovered automatically.',
      win: '', nextSentence: '',
      closedAt: new Date().toISOString()
    });
    save();
    try { localStorage.removeItem(SKEY); } catch (e) {}
    return false;
  }

  /* Time away counts as paused, so the timer does not jump by hours. */
  if (s.lastSeen) s.pausedMs = (s.pausedMs || 0) + (Date.now() - s.lastSeen);
  session = s;
  choice.effort = s.effort;
  choice.medium = s.medium;
  return true;
}

/* ---------- router ---------- */

var VIEWS = ['arrive', 'lane', 'scope', 'work', 'close', 'talk', 'arc', 'settings'];
var current = 'arrive';

function show(v) {
  current = v;
  VIEWS.forEach(function (name) {
    var node = el('view-' + name);
    if (node) node.hidden = (name !== v);
  });
  window.scrollTo(0, 0);
  railUpdate();
}

function railUpdate() {
  var m = el('railmid');
  if (session && (current === 'work' || current === 'close')) {
    var e = EFFORTS.filter(function (x) { return x.id === session.effort; })[0];
    m.textContent = (session.piece ? session.piece.title : LANES.filter(function (l) { return l.id === session.lane; })[0].name)
      + ' · ' + (e ? e.name : '') ;
  } else if (backendOk === false) {
    m.textContent = 'companion offline';
  } else {
    m.textContent = '';
  }
}

/* ======================================================================
   Beat 1 — Arrive
   ====================================================================== */

var choice = { effort: 2, medium: 'T' };

function renderArrive() {
  var last = state.sessions[0];
  var pu = el('pickup');
  if (last && last.nextSentence) {
    pu.hidden = false;
    el('pickupText').textContent = last.nextSentence;
  } else {
    pu.hidden = true;
  }

  el('greet').textContent = pick(GREETS);
  el('greetSub').textContent = state.sessions.length
    ? 'What have you got today?'
    : 'First one. Nothing to prove today — just show me what you can do in the time you have.';

  chips('effortOpts', EFFORTS.map(function (e) {
    return { val: String(e.id), label: e.name, sub: e.sub };
  }), String(choice.effort), function (v) { choice.effort = Number(v); });

  chips('mediumOpts', MEDIUMS.map(function (m) {
    return { val: m.id, label: m.name, sub: m.sub };
  }), choice.medium, function (v) { choice.medium = v; });

  show('arrive');
}

function chips(hostId, items, selected, onPick) {
  var host = el(hostId);
  host.innerHTML = '';
  items.forEach(function (it) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt';
    b.setAttribute('aria-pressed', String(it.val) === String(selected) ? 'true' : 'false');
    b.innerHTML = it.sub ? (it.label + '<small>' + it.sub + '</small>') : it.label;
    b.addEventListener('click', function () {
      host.querySelectorAll('.opt').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', 'true');
      onPick(it.val);
    });
    host.appendChild(b);
  });
}

/* ======================================================================
   Beat 2 — Lane
   ====================================================================== */

function renderLane() {
  var e = EFFORTS.filter(function (x) { return x.id === choice.effort; })[0];
  el('laneSub').textContent = e.name + ', about ' + e.min + ' minutes, '
    + (choice.medium === 'T' ? 'on paper' : 'in Clip Studio') + '.';

  var inflight = state.pieces.filter(function (p) { return p.status === 'in-flight'; });
  var host = el('lanes');
  host.innerHTML = '';

  LANES.forEach(function (l) {
    if (l.id === 'continue' && !inflight.length) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lane' + (l.id === (inflight.length ? 'continue' : 'start') ? ' rec' : '');
    b.innerHTML = '<b>' + l.name + '</b><span>' + l.sub + '</span>';
    b.addEventListener('click', function () { chooseLane(l.id); });
    host.appendChild(b);
  });

  var ih = el('inflight');
  ih.innerHTML = '';
  if (inflight.length) {
    var h = document.createElement('div');
    h.className = 'flabel';
    h.textContent = 'In flight';
    ih.appendChild(h);
    inflight.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'piece-row';
      b.innerHTML = '<span>' + escapeHtml(p.title) + '</span><em>' + p.stage + '</em>';
      b.addEventListener('click', function () { startSession('continue', p); });
      ih.appendChild(b);
    });
  }
  show('lane');
}

function chooseLane(id) {
  if (id === 'start') { el('scopeIdea').value = ''; el('scopeOut').hidden = true; el('scopeOut').innerHTML = ''; show('scope'); return; }
  if (id === 'continue') {
    var p = state.pieces.filter(function (x) { return x.status === 'in-flight'; })[0];
    startSession('continue', p);
    return;
  }
  startSession(id, null);
}

/* ======================================================================
   Beat 3 — Scope
   ====================================================================== */

function renderScopeResult(data, idea) {
  var out = el('scopeOut');
  out.hidden = false;
  var steps = data.steps || [];
  out.innerHTML =
    '<div class="scope-card">' +
      '<h3>' + escapeHtml(data.title || idea.slice(0, 60)) + '</h3>' +
      (data.reply ? '<p>' + escapeHtml(data.reply) + '</p>' : '') +
      (data.forecast ? '<p><em>' + escapeHtml(data.forecast) + '</em></p>' : '') +
      '<ul class="ladder">' + steps.map(function (s, i) {
        return '<li><b>' + (i + 1) + '. ' + escapeHtml(s.goal) + '</b><br>' +
          (s.ref ? '<em>' + escapeHtml(s.ref) + '</em><br>' : '') +
          'Done when ' + escapeHtml(s.doneWhen) + '</li>';
      }).join('') + '</ul>' +
    '</div>';

  var go = document.createElement('button');
  go.className = 'btn big';
  go.type = 'button';
  go.textContent = 'Start drawing';
  go.addEventListener('click', function () {
    var piece = {
      id: uid('p'),
      title: data.title || idea.slice(0, 60),
      brief: idea,
      series: (meta && meta.arc && meta.arc.series) ? meta.arc.series.name : null,
      stage: 'block-in',
      status: 'in-flight',
      created: today(),
      updatedAt: new Date().toISOString()
    };
    state.pieces.unshift(piece);
    save();
    startSession('start', piece, steps, data.forecast);
  });
  out.appendChild(go);

  var again = document.createElement('button');
  again.className = 'btn ghost wide';
  again.type = 'button';
  again.textContent = 'Smaller, please';
  again.addEventListener('click', function () { doScope(idea, true); });
  out.appendChild(again);
}

function doScope(idea, smaller) {
  var btn = el('scopeGo');
  btn.disabled = true;
  btn.textContent = smaller ? 'Shrinking…' : 'Thinking…';

  var e = EFFORTS.filter(function (x) { return x.id === choice.effort; })[0];
  callApi('scope', {
    idea: idea,
    minutes: e.min,
    effort: e.name,
    medium: choice.medium,
    smaller: !!smaller,
    learned: state.learned.slice(-20),
    recent: state.sessions.slice(0, 3).map(function (s) { return s.distilled; }).filter(Boolean)
  }).then(function (data) {
    renderScopeResult(data, idea);
  }).catch(function () {
    renderScopeResult({
      title: idea.slice(0, 60),
      reply: 'The companion is offline, so here is the standing shape instead: one '
           + e.min + '-minute sitting, three steps, finish it today.',
      steps: FALLBACK_STEPS
    }, idea);
  }).then(function () {
    btn.disabled = false;
    btn.textContent = 'Scope it';
  });
}

/* ======================================================================
   Beat 4 — Work
   ====================================================================== */

function startSession(lane, piece, steps, forecast) {
  var e = EFFORTS.filter(function (x) { return x.id === choice.effort; })[0];
  session = {
    id: uid('s'),
    date: today(),
    lane: lane,
    piece: piece || null,
    effort: choice.effort,
    minutes: e.min,
    medium: choice.medium,
    steps: steps || [],
    stepIndex: 0,
    messages: [],
    startedAt: Date.now(),
    paused: false,
    pausedMs: 0,
    marks: {}
  };

  if (!session.steps.length && lane !== 'hangout') {
    session.steps = (lane === 'drill')
      ? [{ goal: 'Construction drill: build three heads from boxes and spheres before any line.',
           doneWhen: 'Three of them exist. Quality is not the point today.',
           ref: 'From imagination. No reference for this one, that is the drill.',
           cue: 'Boxes first. The likeness can wait; the structure cannot.',
           escape: 'If a head collapses, leave it and start the next one. Do not repair drills.' }]
      : FALLBACK_STEPS.slice(0, 1);
  }

  persistSession();
  renderWork();
  show('work');
  startTimer();
  startAmbient();

  if (forecast) sys(forecast);
  openingLine();
}

function openingLine() {
  if (session.lane === 'hangout') {
    them('No plan, no step, no done-when. Draw whatever. I am just here.');
    return;
  }
  if (session.lane === 'continue' && session.piece) {
    them('Back to ' + session.piece.title + '. I will stay out of your way — say something if you want me.');
    return;
  }
  them('Timer is running. I will be quiet unless you want me. Go.');
}

function renderWork() {
  var s = session.steps[session.stepIndex];
  var card = el('stepCard');
  if (!s) {
    card.hidden = true;
  } else {
    card.hidden = false;
    el('stepK').textContent = 'Step ' + (session.stepIndex + 1) + ' of ' + session.steps.length;
    el('stepGoal').textContent = s.goal;
    el('stepDone').textContent = s.doneWhen || '—';
    el('stepRef').textContent = s.ref || '';
    el('stepRefWrap').hidden = !s.ref;
    el('stepCue').textContent = s.cue || '';
    el('stepEscape').textContent = s.escape || 'Stop, breathe, and do the simplest version of the step.';
    el('escapeWrap').hidden = !s.escape;
  }
  renderLog();
  renderQuick();
  railUpdate();
}

function renderQuick() {
  var host = el('quick');
  host.innerHTML = '';
  QUICKS.forEach(function (q) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = q;
    b.addEventListener('click', function () {
      if (q === 'Shush') { sys('Quiet mode. Say anything to bring me back.'); session.shush = true; stopAmbient(); return; }
      say(q);
    });
    host.appendChild(b);
  });
}

function renderLog() {
  var host = el('log');
  host.innerHTML = '';
  session.messages.forEach(function (m) {
    var d = document.createElement('div');
    d.className = 'msg ' + (m.role === 'assistant' ? 'them' : m.role === 'user' ? 'you' : 'sys');
    d.innerHTML = '<p>' + escapeHtml(m.content).replace(/\n/g, '<br>') + '</p>'
      + (m.react ? '<span class="react">' + escapeHtml(m.react) + '</span>' : '');
    host.appendChild(d);
  });
  host.scrollIntoView({ block: 'end' });
}

/* A react belongs to the message it answers, which is the last thing he said
   before this reply. */
function reactTo(list, replyMsg, emoji) {
  var i = list.indexOf(replyMsg);
  if (i < 0) i = list.length;
  for (var k = i - 1; k >= 0; k--) {
    if (list[k].role === 'user') { list[k].react = emoji; return; }
  }
}

function them(text) { session.messages.push({ role: 'assistant', content: text }); renderLog(); persistSession(); }
function you(text)  { session.messages.push({ role: 'user', content: text }); renderLog(); persistSession(); }
function sys(text)  { session.messages.push({ role: 'sys', content: text }); renderLog(); persistSession(); }

function say(text) {
  if (!text.trim()) return;
  session.shush = false;
  if (session.ambient) { session.ambient.ignored = 0; scheduleAmbient(); }
  you(text);
  var holder = { role: 'assistant', content: '…' };
  session.messages.push(holder);
  renderLog();

  callApi('talk', {
    message: text,
    mode: 'session',
    learned: state.learned.slice(-20),
    session: sessionContext(),
    messages: recentMessages(12),
    chattiness: state.prefs.chattiness
  }).then(function (d) {
    holder.content = d.reply || '…';
    if (d.react) reactTo(session.messages, holder, d.react);
    renderLog();
    persistSession();
  }).catch(function () {
    var i = session.messages.indexOf(holder);
    if (i > -1) session.messages.splice(i, 1);
    sys('Companion offline. The step card and the timer still work.');
  });
}

function nextStep() {
  var s = session.steps[session.stepIndex];
  if (s) s.done = true;

  if (session.stepIndex + 1 < session.steps.length) {
    session.stepIndex++;
    persistSession();
    renderWork();
    them('Good. Next: ' + session.steps[session.stepIndex].goal);
    return;
  }

  /* Out of ladder — ask for the next rung rather than inventing a plan. */
  sys('Step done.');
  callApi('talk', {
    message: '__STEP_DONE__',
    mode: 'session',
    session: sessionContext(),
    messages: recentMessages(8),
    wantStep: true,
    chattiness: state.prefs.chattiness
  }).then(function (d) {
    if (d.reply) them(d.reply);
    if (d.step && d.step.goal) {
      session.steps.push(d.step);
      session.stepIndex = session.steps.length - 1;
      persistSession();
      renderWork();
    } else {
      offerClose();
    }
  }).catch(function () { offerClose(); });
}

function offerClose() {
  them('That might be the natural end of it. Want to wrap up, or keep going?');
}

/* ======================================================================
   Her presence.

   She is not watching him. She is in her own room doing her own thing, and
   every so often she makes a noise. That is the whole feature: the noises say
   someone is there without asking anything of him.

   One API call at session start buys the session's worth of beats. Playing
   them out costs nothing.
   ====================================================================== */

var PRESENCE_RATE = { off: 0, sparse: 1.9, normal: 1, chatty: 0.6 };
var POSES = ['idle', 'concentrating', 'bored', 'happy', 'curious'];

var ambientTimer = null;
var bubbleTimer = null;
var audioCtx = null;
var herArt = null;   /* null unknown, 'checking', true his art, false the placeholder */

/* A soft two-note blip, synthesised, so there are no sound files to ship or
   source. Quiet on purpose: it marks that she made a noise, it is not an alert. */
function blip() {
  if (!state.prefs.blip) return;
  try {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    [[660, 0], [880, 0.09]].forEach(function (n) {
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = n[0];
      var t = audioCtx.currentTime + n[1];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.2);
    });
  } catch (e) { /* audio is a nicety, never a failure */ }
}

/* Swap in his own art when it exists, fall back to the placeholder drawing. */
function setPose(pose) {
  var p = POSES.indexOf(pose) > -1 ? pose : 'idle';
  var room = el('room');
  if (room) room.dataset.pose = p;

  var img = el('herArt');
  var svg = el('herSvg');
  if (!img || !svg) return;

  /* One probe decides whether his art exists at all, rather than a failed
     request per pose. Until art/companion/idle.png is there, the drawing
     below is what you see. */
  if (herArt === false) return;
  if (herArt === true) { img.src = 'art/companion/' + p + '.png'; img.hidden = false; svg.hidden = true; return; }
  if (herArt === 'checking') return;

  herArt = 'checking';
  var probe = new Image();
  probe.onload = function () {
    herArt = true;
    setPose((el('room') || {}).dataset ? el('room').dataset.pose : p);
  };
  probe.onerror = function () { herArt = false; };
  probe.src = 'art/companion/idle.png';
}

function showBubble(text, pose) {
  var b = el('bubble');
  if (!b) return;
  clearTimeout(bubbleTimer);
  b.textContent = text;
  b.hidden = false;
  b.classList.remove('fading');
  if (pose) setPose(pose);
  blip();
  bubbleTimer = setTimeout(function () {
    b.classList.add('fading');
    setTimeout(function () {
      b.hidden = true;
      b.classList.remove('fading');
      if (session && session.ambient) setPose(session.ambient.pose);
    }, 650);
  }, Math.min(9000, 3200 + text.length * 70));
}

/* How long until she next makes a noise. Busy at the start, quiet through the
   middle where the flow is, a check in around two thirds, then wrapping up. */
function nextAmbientDelay() {
  var rate = PRESENCE_RATE[state.prefs.presence];
  if (!rate) return 0;
  var frac = elapsedMs() / (session.minutes * 60000);
  var base;
  if (frac < 0.2)       base = 55000 + Math.random() * 55000;
  else if (frac < 0.65) base = 150000 + Math.random() * 120000;   /* protected */
  else if (frac < 0.85) base = 70000 + Math.random() * 55000;
  else                  base = 110000 + Math.random() * 90000;
  var ignored = (session.ambient && session.ambient.ignored) || 0;
  return base * rate * (ignored >= 2 ? 2 : 1);
}

function ambientTick() {
  if (!session || current !== 'work' || session.shush) { scheduleAmbient(); return; }
  var a = session.ambient;
  if (!a) return;

  var frac = elapsedMs() / (session.minutes * 60000);

  /* One check in around two thirds through. Ignorable, like everything else. */
  if (!a.checkedIn && frac >= 0.62 && frac < 0.9) {
    a.checkedIn = true;
    var ask = (a.askToSee && Math.random() < 0.5) ? a.askToSee : (a.checkIn || a.askToSee);
    if (ask) {
      a.ignored++;
      showBubble(ask, 'curious');
      persistSession();
      scheduleAmbient();
      return;
    }
  }

  var beat = a.beats[a.i % a.beats.length];
  a.i++;
  a.ignored++;
  if (beat) showBubble(beat.text, beat.pose);
  persistSession();
  scheduleAmbient();
}

function scheduleAmbient() {
  clearTimeout(ambientTimer);
  if (!session || !session.ambient || !PRESENCE_RATE[state.prefs.presence]) return;
  ambientTimer = setTimeout(ambientTick, nextAmbientDelay());
}

function stopAmbient() {
  clearTimeout(ambientTimer);
  clearTimeout(bubbleTimer);
  ambientTimer = bubbleTimer = null;
  var b = el('bubble');
  if (b) { b.hidden = true; b.classList.remove('fading'); }
}

/* Local fallback so she is still in the room when the companion is offline. */
var FALLBACK_AMBIENT = {
  doing: 'pottering about',
  pose: 'idle',
  settling: 'ok. settling in.',
  checkIn: "how's it going over there?",
  askToSee: 'can i see? just a peek.',
  beats: [
    { text: 'doot da doo~', pose: 'bored' },
    { text: 'hmmm.', pose: 'concentrating' },
    { text: '...huh.', pose: 'concentrating' },
    { text: '*rustling*', pose: 'idle' },
    { text: 'ooh.', pose: 'happy' },
    { text: 'mm. cold again.', pose: 'bored' },
    { text: 'la la laaa', pose: 'idle' },
    { text: '*long sigh*', pose: 'bored' }
  ]
};

function startAmbient() {
  if (!PRESENCE_RATE[state.prefs.presence]) { el('room').hidden = true; return; }
  el('room').hidden = false;

  var apply = function (a) {
    session.ambient = {
      doing: a.doing || '', pose: a.pose || 'idle',
      beats: (a.beats && a.beats.length) ? a.beats : FALLBACK_AMBIENT.beats,
      checkIn: a.checkIn, askToSee: a.askToSee,
      i: 0, ignored: 0, checkedIn: false
    };
    el('doing').textContent = session.ambient.doing ? 'she is ' + session.ambient.doing : '';
    setPose(session.ambient.pose);
    persistSession();
    if (a.settling) setTimeout(function () {
      if (session && current === 'work' && !session.shush) showBubble(a.settling, session.ambient.pose);
    }, 14000 + Math.random() * 16000);
    scheduleAmbient();
  };

  if (session.ambient && session.ambient.beats) { apply(session.ambient); return; }

  callApi('ambient', {
    minutes: session.minutes,
    session: sessionContext(),
    learned: state.learned.slice(-20)
  }, 30000).then(apply).catch(function () { apply(FALLBACK_AMBIENT); });
}

/* ---------- timer ---------- */

var tick = null;

function startTimer() {
  clearInterval(tick);
  tick = setInterval(tickTimer, 1000);
  tickTimer();
}

function elapsedMs() {
  /* A pause in progress has not been added to pausedMs yet, so it has to be
     counted here. Without it the clock keeps running while paused and only
     jumps back on resume. */
  var paused = session.pausedMs + (session.paused && session.pausedAt ? Date.now() - session.pausedAt : 0);
  return Date.now() - session.startedAt - paused;
}

function tickTimer() {
  if (!session) return;
  var total = session.minutes * 60000;
  var left = total - elapsedMs();
  var over = left < 0;
  var abs = Math.abs(left);
  var mm = Math.floor(abs / 60000);
  var ss = Math.floor((abs % 60000) / 1000);
  el('tLeft').textContent = (over ? '+' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  el('tSub').textContent = session.paused ? 'paused' : over ? 'over' : 'left';
  el('timer').classList.toggle('over', over);

  /* Time markers are local and free — no API call to say "halfway". */
  var frac = elapsedMs() / total;
  if (!session.paused && session.lane !== 'hangout') {
    if (frac >= 0.5 && !session.marks.half) { session.marks.half = 1; if (!session.shush) sys('Halfway.'); }
    if (left <= 600000 && left > 0 && !session.marks.ten && session.minutes > 20) {
      session.marks.ten = 1; if (!session.shush) sys('Ten minutes left. Start thinking about where to stop.');
    }
    if (over && !session.marks.over) {
      session.marks.over = 1;
      them('Time. Stop where you are — that is the deal. Wrap up when you are ready.');
    }
  }
}

function togglePause() {
  if (!session) return;
  if (session.paused) {
    session.pausedMs += Date.now() - session.pausedAt;
    session.paused = false;
  } else {
    session.pausedAt = Date.now();
    session.paused = true;
  }
  persistSession();
  tickTimer();
}

/* ======================================================================
   Beat 5 — Close
   ====================================================================== */

var closeData = { finished: null };

function renderClose() {
  clearInterval(tick);
  stopAmbient();
  closeData = { finished: null };
  var host = el('closing');
  host.innerHTML = '<div class="close-card"><h3>Working it out</h3><p>One moment…</p></div>';
  el('nextSentence').value = '';
  show('close');

  chips('doneOpts', [
    { val: 'finished', label: 'Yes — I would show it' },
    { val: 'parked',   label: 'Not yet, but it lives' },
    { val: 'nope',     label: 'No, and that is fine' }
  ], null, function (v) { closeData.finished = v; });

  callApi('close', {
    learned: state.learned.slice(-20),
    session: sessionContext(),
    messages: recentMessages(20)
  }).then(function (d) {
    host.innerHTML =
      (d.moved ? '<div class="close-card"><h3>What moved</h3><p>' + escapeHtml(d.moved) + '</p></div>' : '') +
      (d.win ? '<div class="close-card win"><h3>The thing I owe you</h3><p>' + escapeHtml(d.win) + '</p></div>' : '');
    if (d.nextSentence) el('nextSentence').value = d.nextSentence;
    closeData.ai = d;
  }).catch(function () {
    host.innerHTML = '<div class="close-card"><h3>Companion offline</h3><p>' +
      'Write the next sentence yourself — it is the bit that makes tomorrow start in ten seconds.</p></div>';
  });
}

function saveClose() {
  var ctx = sessionContext();
  var rec = {
    id: session.id,
    date: session.date,
    lane: session.lane,
    pieceId: session.piece ? session.piece.id : null,
    pieceTitle: session.piece ? session.piece.title : null,
    minutes: Math.round(elapsedMs() / 60000),
    planned: session.minutes,
    effort: session.effort,
    medium: session.medium,
    stepsDone: ctx.stepsDone,
    stepsTotal: session.steps.length,
    outcome: closeData.finished || 'parked',
    distilled: (closeData.ai && closeData.ai.moved) || '',
    win: (closeData.ai && closeData.ai.win) || '',
    nextSentence: el('nextSentence').value.trim(),
    closedAt: new Date().toISOString()
  };
  state.sessions.unshift(rec);
  if (state.sessions.length > 400) state.sessions.length = 400;

  if (closeData.ai && closeData.ai.learned) {
    state.learned.push({ ts: Date.now(), note: closeData.ai.learned, from: rec.id });
    if (state.learned.length > 120) state.learned = state.learned.slice(-120);
  }

  if (session.piece) {
    var p = state.pieces.filter(function (x) { return x.id === session.piece.id; })[0];
    if (p) {
      p.updatedAt = new Date().toISOString();
      if (closeData.finished === 'finished') { p.status = 'finished'; p.finishedAt = today(); }
      else if (closeData.finished === 'nope') { p.status = 'abandoned'; p.why = 'called it at close'; }
      p.stage = session.steps.length && session.steps[session.steps.length - 1].done ? 'advanced' : p.stage;
    }
  }

  save();
  session = null;
  persistSession();
  toast(rec.outcome === 'finished' ? 'Finished. That is the whole point.' : 'Saved. See you next time.');
  renderArrive();
}

/* ======================================================================
   Arc & ledger
   ====================================================================== */

function renderArc() {
  var box = el('arcbox');
  if (!meta || !meta.arc) {
    box.innerHTML = '<p class="empty">Arc details live with the companion, which is offline right now.</p>';
  } else {
    var a = meta.arc;
    box.innerHTML = '<dl>' +
      '<dt>Focus</dt><dd>' + escapeHtml(a.focusSkillName || a.focusSkill) + '</dd>' +
      '<dt>Series</dt><dd>' + escapeHtml(a.series ? a.series.name : '—') +
        (a.series && a.series.constraint ? '<br><span class="empty">' + escapeHtml(a.series.constraint) + '</span>' : '') + '</dd>' +
      '<dt>Cadence</dt><dd>' + escapeHtml(a.cadence ? (a.cadence.daysPerWeek + ' days a week, ' + a.cadence.timeOfDay) : '—') + '</dd>' +
      '<dt>Done</dt><dd>' + escapeHtml(a.doneMeans || '—') + '</dd>' +
      '</dl>';
  }

  var done = state.pieces.filter(function (p) { return p.status === 'finished'; }).length;
  var started = state.pieces.length;
  var ph = el('piecesList');
  ph.innerHTML = '';
  if (!started) {
    ph.innerHTML = '<p class="empty">No pieces yet.</p>';
  } else {
    var head = document.createElement('p');
    head.className = 'empty';
    head.textContent = done + ' finished of ' + started + ' started'
      + (started >= 3 ? ' — finish rate ' + Math.round((done / started) * 100) + '%' : '');
    ph.appendChild(head);
    state.pieces.slice(0, 20).forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'piece-row';
      d.innerHTML = '<span>' + escapeHtml(p.title) + '</span><em>' + p.status + '</em>';
      ph.appendChild(d);
    });
  }

  var lh = el('ledgerList');
  lh.innerHTML = '';
  var skills = (meta && meta.ledger) || [];
  if (!skills.length) {
    lh.innerHTML = '<p class="empty">Ledger lives with the companion, which is offline right now.</p>';
  } else {
    skills.forEach(function (s) {
      var lvl = state.ledgerDelta[s.id] !== undefined ? state.ledgerDelta[s.id] : s.level;
      var row = document.createElement('div');
      row.className = 'lrow';
      row.innerHTML =
        '<span class="lname">' + escapeHtml(s.name) +
          (meta.arc && meta.arc.focusSkill === s.id ? '<em>focus</em>' : '') + '</span>' +
        '<span class="lbar"><i style="width:' + (lvl / 5 * 100) + '%"></i></span>' +
        '<span class="lnum">' + lvl + '</span>';
      lh.appendChild(row);
    });
  }
  show('arc');
}

/* ======================================================================
   Talk — the between-sessions thread. This is the phone surface: bookmark
   the site, open it anywhere, text the companion without starting anything.
   ====================================================================== */

var TALK_QUICKS = ['What should I work on?', 'How did last time go?', 'Tell me something', "I don't feel like it"];

function renderTalk() {
  var host = el('talkLog');
  host.innerHTML = '';
  if (!state.talk.length) {
    var d = document.createElement('div');
    d.className = 'msg them';
    d.innerHTML = '<p>' + escapeHtml(pick([
      'Hello you. Not drawing, then. What is it?',
      'Oh good, you. Talk to me.',
      'Hi. No step cards here, no timer. Just say what you want to say.'
    ])) + '</p>';
    host.appendChild(d);
  } else {
    state.talk.forEach(function (m) {
      var d2 = document.createElement('div');
      d2.className = 'msg ' + (m.role === 'assistant' ? 'them' : 'you');
      d2.innerHTML = '<p>' + escapeHtml(m.content).replace(/\n/g, '<br>') + '</p>'
        + (m.react ? '<span class="react">' + escapeHtml(m.react) + '</span>' : '');
      host.appendChild(d2);
    });
  }
  host.scrollTop = host.scrollHeight;

  var q = el('talkQuick');
  q.innerHTML = '';
  TALK_QUICKS.forEach(function (text) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', function () { talkSay(text); });
    q.appendChild(b);
  });

  el('talkSub').textContent = backendOk === false
    ? 'The companion is offline right now.'
    : 'Not drawing. Just talking.';

  show('talk');
}

var talkBusy = false;

function talkSay(text) {
  if (!text.trim() || talkBusy) return;
  talkBusy = true;
  state.talk.push({ role: 'user', content: text, ts: Date.now() });
  if (state.talk.length > 200) state.talk = state.talk.slice(-200);
  save();
  renderTalk();

  var host = el('talkLog');
  var wait = document.createElement('div');
  wait.className = 'msg them thinking';
  wait.innerHTML = '<p>…</p>';
  host.appendChild(wait);
  host.scrollTop = host.scrollHeight;

  callApi('talk', {
    message: text,
    mode: 'talk',
    learned: state.learned.slice(-20),
    session: null,
    messages: state.talk.slice(-12).map(function (m) { return { role: m.role, content: m.content }; }),
    chattiness: state.prefs.chattiness
  }).then(function (d) {
    if (d.react) {
      for (var k = state.talk.length - 1; k >= 0; k--) {
        if (state.talk[k].role === 'user') { state.talk[k].react = d.react; break; }
      }
    }
    state.talk.push({ role: 'assistant', content: d.reply || '…', ts: Date.now() });
    save();
    renderTalk();
  }).catch(function () {
    wait.remove();
    toast('Companion offline. Your message is saved.');
  }).then(function () { talkBusy = false; });
}

/* ======================================================================
   Settings
   ====================================================================== */

function renderSettings() {
  chips('presenceOpts', [
    { val: 'off',    label: 'Off',    sub: 'alone' },
    { val: 'sparse', label: 'Sparse', sub: 'rarely' },
    { val: 'normal', label: 'Normal', sub: 'now and then' },
    { val: 'chatty', label: 'Chatty', sub: 'often' }
  ], state.prefs.presence, function (v) {
    state.prefs.presence = v; save();
    if (session && current === 'work') { stopAmbient(); startAmbient(); }
  });

  chips('blipOpts', [
    { val: 'on',  label: 'On',  sub: 'a soft blip' },
    { val: 'off', label: 'Off', sub: 'silent' }
  ], state.prefs.blip ? 'on' : 'off', function (v) {
    state.prefs.blip = (v === 'on'); save();
    if (state.prefs.blip) blip();
  });

  chips('chatOpts', [
    { val: 'quiet',  label: 'Quiet',  sub: 'only when asked' },
    { val: 'normal', label: 'Normal', sub: 'the default' },
    { val: 'chatty', label: 'Chatty', sub: 'more company' }
  ], state.prefs.chattiness, function (v) { state.prefs.chattiness = v; save(); });

  chips('themeOpts', [
    { val: 'system', label: 'System' },
    { val: 'dark',   label: 'Dark' },
    { val: 'light',  label: 'Light' }
  ], state.prefs.theme, function (v) { state.prefs.theme = v; applyTheme(); save(); });

  el('voiceCheckOut').innerHTML = '';
  el('syncKeyInput').value = syncKey();
  setSyncUi(syncKey() ? (syncState === 'error' ? 'could not sync' : 'on') : 'off');
  el('backendNote').textContent = backendOk === false
    ? 'The companion endpoint is not answering. The session structure, timer and history all still work — see README for deploying /api/hearth.'
    : 'Your drawing data never leaves this device. Only the text of a session reaches the companion.';

  show('settings');
}

function runVoiceCheck() {
  var btn = el('voiceCheckBtn');
  var out = el('voiceCheckOut');
  btn.disabled = true;
  btn.textContent = 'Asking…';
  out.innerHTML = '<p class="fine">Running five scenarios. This takes a few seconds.</p>';

  callApi('voicecheck', {}, 120000).then(function (d) {
    var rows = (d.scenarios || []).map(function (s) {
      return '<div class="vrow">' +
        '<span class="vlabel">' + escapeHtml(s.label) + '</span>' +
        '<p class="vsaid">' + escapeHtml(s.said) + '</p>' +
        '<p class="vreply">' + (s.reply ? escapeHtml(s.reply) : '<em>' + escapeHtml(s.error || 'no reply') + '</em>') + '</p>' +
        (s.attempts > 1 ? '<span class="vnote">style filter rejected ' + (s.attempts - 1) + ' attempt' + (s.attempts > 2 ? 's' : '') + '</span>' : '') +
        '</div>';
    }).join('');
    out.innerHTML = rows || '<p class="fine">Nothing came back.</p>';
  }).catch(function () {
    out.innerHTML = '<p class="fine">Could not reach the companion. Is the function deployed?</p>';
  }).then(function () {
    btn.disabled = false;
    btn.textContent = 'Run voice check';
  });
}

function applyTheme() {
  var t = state.prefs.theme;
  if (t === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

function exportData() {
  var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hearth-' + today() + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function importData(file) {
  var fr = new FileReader();
  fr.onload = function () {
    try {
      var d = JSON.parse(fr.result);
      if (!d || typeof d !== 'object') throw new Error('bad');
      state = d;
      load();
      save();
      toast('Imported.');
      renderArrive();
    } catch (e) { toast('That file did not look like Hearth data.'); }
  };
  fr.readAsText(file);
}

/* ---------- util ---------- */

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ======================================================================
   Boot
   ====================================================================== */

function wire() {
  el('home').addEventListener('click', function () {
    if (session && current === 'work') { toast('Session running — wrap up first.'); return; }
    renderArrive();
  });
  el('openTalk').addEventListener('click', renderTalk);
  el('openArc').addEventListener('click', renderArc);
  el('openSettings').addEventListener('click', renderSettings);

  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.dataset.back;
      if (t === 'arrive') renderArrive();
      else if (t === 'lane') renderLane();
      else show(t);
    });
  });

  el('toLane').addEventListener('click', renderLane);
  el('scopeGo').addEventListener('click', function () {
    var idea = el('scopeIdea').value.trim();
    if (!idea) { toast('Tell me roughly what you want to make.'); return; }
    doScope(idea, false);
  });

  el('stepDoneBtn').addEventListener('click', nextStep);
  el('stuckBtn').addEventListener('click', function () { say("I'm stuck"); });
  el('tToggle').addEventListener('click', togglePause);
  el('toClose').addEventListener('click', renderClose);
  el('saveClose').addEventListener('click', saveClose);

  el('sayForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = el('sayInput').value;
    el('sayInput').value = '';
    say(v);
  });

  el('talkForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = el('talkInput').value;
    el('talkInput').value = '';
    talkSay(v);
  });
  el('voiceCheckBtn').addEventListener('click', runVoiceCheck);

  el('syncSaveBtn').addEventListener('click', function () {
    var k = el('syncKeyInput').value.trim();
    if (k && k.length < 8) { toast('Make it at least 8 characters.'); return; }
    setSyncKey(k);
    if (k) { toast('Sync on. Pulling…'); syncNow(false); }
    else { setSyncUi('off'); toast('Sync off. This device keeps its own copy.'); }
  });
  el('syncNowBtn').addEventListener('click', function () { syncNow(false); });

  el('exportBtn').addEventListener('click', exportData);
  el('importBtn').addEventListener('click', function () { el('importFile').click(); });
  el('importFile').addEventListener('change', function (e) {
    if (e.target.files && e.target.files[0]) importData(e.target.files[0]);
    e.target.value = '';
  });
  el('clearBtn').addEventListener('click', function () {
    if (el('clearBtn').dataset.armed) {
      localStorage.removeItem(LS);
      load(); save(); toast('Cleared.'); renderArrive();
    } else {
      el('clearBtn').dataset.armed = '1';
      el('clearBtn').textContent = 'Really clear everything?';
      setTimeout(function () {
        delete el('clearBtn').dataset.armed;
        el('clearBtn').textContent = 'Clear everything';
      }, 4000);
    }
  });

  window.addEventListener('beforeunload', function (e) {
    if (session && current === 'work') { e.preventDefault(); e.returnValue = ''; }
  });
}

function hello() {
  callApi('hello', {}, 12000).then(function (d) {
    meta = d;
  }).catch(function () { /* offline is a supported state */ })
    .then(railUpdate);
}

load();
applyTheme();
wire();

if (restoreSession()) {
  renderWork();
  show('work');
  startTimer();
  startAmbient();
  sys('Picked up where you left off. The clock treated the gap as a pause.');
} else {
  renderArrive();
}
hello();
syncOnBoot();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}
