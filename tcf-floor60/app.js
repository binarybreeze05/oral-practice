(function () {
  'use strict';
  /* TCF floor · 1 hour. Frames carry the level (learn word for word), gists carry the content (one line per box).
     Data: data.js (window.F60), built by ~/Work/oral/TCF/floor60/build/build.py. */
  var D = window.F60, main = document.getElementById('main');
  var TASKS = D.tasks, BYT = {}; TASKS.forEach(function (t) { BYT[t.t] = t; });
  var LEARN = 17;               // French words learned a minute (Min, 28 Nov)
  var GIST_S = 7;               // seconds a gist card, until measured

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function slots(s) { return esc(s).replace(/\[([^\[\]]+)\]/g, '<span class="slot">$1</span>'); }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('floor60-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('floor60-' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var ST = LS.get('state', { framesDone: {}, gistPos: 0, gistAgain: [], gistSec: null, mocks: 0 });
  function save() { LS.set('state', ST); }

  /* first letters of each French word; slots kept */
  function initials(s) {
    return s.split(/(\[[^\[\]]+\])/).map(function (part, i) {
      if (i % 2) return '<span class="slot">' + esc(part.slice(1, -1)) + '</span>';
      return esc(part.replace(/([A-Za-zÀ-ÖØ-öø-ÿŒœÆæ])[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ-]*/g, '$1'));
    }).join('');
  }
  function learnLines(t) { return t.frame.lines.filter(function (l) { return l.kind === 'learn'; }); }
  function frameMin(t) { return t.fixed / LEARN; }
  function gistSec() { return ST.gistSec || GIST_S; }

  var view = LS.get('view', 'plan');
  function go(v) { view = v; LS.set('view', v); stopTimer(); render(); window.scrollTo(0, 0); }
  Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
    b.addEventListener('click', function () { go(b.getAttribute('data-v')); });
  });

  function render() {
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === view); });
    ({ plan: plan, frames: frames, gists: gists, mock: mock })[view]();
  }

  /* ---- plan ---- */
  function plan() {
    var fMin = 0, fLeft = 0;
    TASKS.forEach(function (t) { fMin += frameMin(t); if (!ST.framesDone[t.t]) fLeft += frameMin(t); });
    var gLeft = Math.max(0, D.boxes.length - ST.gistPos) * gistSec() / 60;
    var mockMin = 10;
    var pr = D.proof, prLine = '';
    if (pr && pr.n) prLine = '<details><summary>Tested on ' + pr.n + ' real prompts: <b>' + pr.meets + ' meet the floor</b>, ' + pr.close + ' close, ' + pr.below + ' below</summary><p class="soft">Blind graders read answers built only from these frames + gists + plain B1 French, on other prompts of the boxes and one prompt per task with no exam answer.' +
      (pr.r1 && pr.r1.n ? ' First version: ' + pr.r1.meets + ' meet, ' + pr.r1.close + ' close, ' + pr.r1.below + ' below; misses were lines that did not fit the prompt, now marked optional.' : '') + '</p></details>';
    main.innerHTML =
      '<div class="box"><h2>How it works</h2><ol class="rules">' +
      '<li><b>Frames = the level.</b> Learn each task\'s lines word for word. <span class="slot">slots</span> come from the prompt.</li>' +
      '<li><b>Gists = the content.</b> See the prompt, say its gist, check.</li>' +
      '<li><b>Exam:</b> frame lines in order, slots from the prompt, the gist in plain French where it says <i>yours</i>.</li>' +
      '<li><b>Writing:</b> stay about 10 words under the maximum. A slot must fit your story, or leave the line out. Written T3 part 1: never 4 words in a row from a document.</li></ol>' + prLine + '</div>' +
      step('Today 1', 'Frames', TASKS.length + ' tasks · ' + D.frameWords + ' French words · ' + done() + '/' + TASKS.length + ' done', fLeft, 'frames') +
      step('Today 2', 'Gists', D.boxes.length + ' boxes, most listed first · ' + Math.min(ST.gistPos, D.boxes.length) + ' seen', gLeft, 'gists') +
      step('Today 3', 'Mock', '3 prompts, say the whole answer', mockMin, 'mock') +
      '<div class="box soft"><b>Morning (10 min):</b> Frames → English only, once per task; then Gists → “Again” pile.</div>' +
      '<p class="soft">Total today ≈ <b>' + Math.round(fMin + D.boxes.length * gistSec() / 60 + mockMin) + ' min</b> (frames at ' + LEARN + ' French words a minute, gists at ' + gistSec().toFixed(0) + ' s each). ' +
      '<a href="#" id="reset">Reset progress</a></p>';
    Array.prototype.forEach.call(main.querySelectorAll('.step'), function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); });
    document.getElementById('reset').addEventListener('click', function (e) {
      e.preventDefault(); if (!confirm('Reset all progress?')) return;
      ST = { framesDone: {}, gistPos: 0, gistAgain: [], gistSec: null, mocks: 0 }; save(); render();
    });
  }
  function done() { return TASKS.filter(function (t) { return ST.framesDone[t.t]; }).length; }
  function step(w, t, sub, min, v) {
    return '<button class="step box" data-go="' + v + '"><span class="w">' + w + '</span><span class="m"><span class="t">' + t + '</span><br><span class="soft">' + esc(sub) + '</span></span><span class="g">~' + Math.round(min) + ' min ›</span></button>';
  }

  /* ---- frames ---- */
  var F = { t: LS.get('ft', TASKS[0].t), mode: 'read', q: null, i: 0, shown: false };
  function frames() {
    var t = BYT[F.t];
    var chips = TASKS.map(function (x) {
      return '<button class="' + (x.t === F.t ? 'on' : '') + '" data-t="' + x.t + '">' + (ST.framesDone[x.t] ? '✓ ' : '') + esc(x.name) + '</button>';
    }).join('');
    var modes = [['read', '1 Read aloud'], ['letters', '2 First letters'], ['english', '3 English only']].map(function (m) {
      return '<button class="' + (F.mode === m[0] ? 'on' : '') + '" data-m="' + m[0] + '">' + m[1] + '</button>';
    }).join('');
    var head = '<div class="chips">' + chips + '</div><div class="chips">' + modes + '</div>' +
      '<p class="soft">' + esc(t.name) + ' · ' + t.fixed + ' French words to learn · ~' + Math.round(frameMin(t)) + ' min</p>' +
      '<details><summary>How to fill it on exam day</summary><p class="soft">' + esc(t.frame.fill) + '</p></details>';
    var body = F.mode === 'read' ? readList(t) : drill(t);
    main.innerHTML = head + body;
    Array.prototype.forEach.call(main.querySelectorAll('[data-t]'), function (b) {
      b.addEventListener('click', function () { F.t = b.getAttribute('data-t'); LS.set('ft', F.t); F.mode = 'read'; F.q = null; render(); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-m]'), function (b) {
      b.addEventListener('click', function () { F.mode = b.getAttribute('data-m'); F.q = null; render(); });
    });
    wireDrill(t);
  }
  function tags(l) { return l.floor && l.floor.length ? '<div class="tags">' + l.floor.map(function (c) { return esc(D.codes[c] || c); }).join(' · ') + '</div>' : ''; }
  function readList(t) {
    return '<div class="box">' + t.frame.lines.map(function (l) {
      if (l.kind === 'yours') return '<div class="line"><div class="yours">yours: ' + esc(l.en) + '</div></div>';
      var sl = Object.keys(l.slots || {}).map(function (k) { return '<span class="slot">' + esc(k) + '</span> = ' + esc(l.slots[k]); }).join(' · ');
      return '<div class="line">' + (l.when ? '<div class="tags" style="color:var(--mk);font-weight:700">optional · ' + esc(l.when) + '</div>' : '') +
        '<div class="fr">' + slots(l.fr) + '</div><div class="en">' + slots(l.en) + '</div>' + (sl ? '<div class="tags">' + sl + '</div>' : '') + tags(l) + '</div>';
    }).join('') + '</div><div class="row"><button class="big go" id="next-mode">Read it aloud once → 2 First letters</button></div>';
  }
  function drill(t) {
    var L = learnLines(t);
    if (!F.q) { F.q = L.map(function (_, i) { return i; }); F.i = 0; F.shown = false; }
    if (F.i >= F.q.length) {
      return '<div class="card"><div class="gist">✓ ' + esc(t.name) + ' · ' + (F.mode === 'letters' ? 'first letters' : 'English only') + ' done</div>' +
        '<div class="row">' + (F.mode === 'letters' ? '<button class="big go" id="to-en">3 English only ›</button>' : '<button class="big go" id="mark-done">Mark ' + esc(t.name) + ' learned ›</button>') +
        '<button class="big" id="again-all">Run again</button></div></div>';
    }
    var l = L[F.q[F.i]], idx = F.q[F.i];
    var cue = F.mode === 'letters' ? '<div class="hint">' + initials(l.fr) + '</div><div class="en">' + slots(l.en) + '</div>' : '<div class="fr" style="font-family:var(--f)">' + slots(l.en) + '</div>';
    var prev = t.frame.lines.slice(0, t.frame.lines.indexOf(l)).filter(function (x) { return x.kind === 'yours'; }).length;
    return '<div class="bar"><div style="width:' + Math.round(100 * F.i / F.q.length) + '%"></div></div>' +
      '<div class="card" id="dcard"><div class="cue"><span class="lv">' + esc(t.t) + '</span> line ' + (idx + 1) + ' of ' + L.length + ' · say it, then tap</div>' +
      (l.when ? '<div class="tags" style="color:var(--mk);font-weight:700;margin-bottom:6px">optional · ' + esc(l.when) + '</div>' : '') + cue +
      (F.shown ? '<div class="fr" style="margin-top:12px">' + slots(l.fr) + '</div>' + tags(l) : '') + '</div>' +
      (F.shown ? '<div class="row"><button class="big again" id="d-again">Again</button><button class="big ok" id="d-ok">Got it</button></div>'
               : '<div class="row"><button class="big go" id="d-show">Show French</button></div>');
  }
  function wireDrill(t) {
    var b;
    if ((b = document.getElementById('next-mode'))) b.addEventListener('click', function () { F.mode = 'letters'; F.q = null; render(); });
    if ((b = document.getElementById('to-en'))) b.addEventListener('click', function () { F.mode = 'english'; F.q = null; render(); });
    if ((b = document.getElementById('again-all'))) b.addEventListener('click', function () { F.q = null; render(); });
    if ((b = document.getElementById('mark-done'))) b.addEventListener('click', function () {
      ST.framesDone[t.t] = 1; save();
      var nxt = TASKS.filter(function (x) { return !ST.framesDone[x.t]; })[0];
      if (nxt) { F.t = nxt.t; LS.set('ft', F.t); F.mode = 'read'; F.q = null; render(); } else go('gists');
    });
    if ((b = document.getElementById('d-show'))) b.addEventListener('click', function () { F.shown = true; render(); });
    if ((b = document.getElementById('dcard')) && !F.shown) b.addEventListener('click', function () { F.shown = true; render(); });
    if ((b = document.getElementById('d-ok'))) b.addEventListener('click', function () { F.i++; F.shown = false; render(); });
    if ((b = document.getElementById('d-again'))) b.addEventListener('click', function () {
      var x = F.q[F.i]; F.q.splice(Math.min(F.q.length, F.i + 3), 0, x); F.i++; F.shown = false; render();
    });
  }

  /* ---- gists ---- */
  var G = { shown: false, t0: 0, again: false };
  function gistQueue() { return G.again ? ST.gistAgain.slice() : D.boxes.map(function (b) { return b.id; }).slice(ST.gistPos); }
  var BOX = {}; D.boxes.forEach(function (b) { BOX[b.id] = b; });
  function gists() {
    var q = gistQueue();
    var top = '<div class="chips"><button class="' + (G.again ? '' : 'on') + '" id="g-all">All boxes · ' + Math.min(ST.gistPos, D.boxes.length) + '/' + D.boxes.length + '</button>' +
      '<button class="' + (G.again ? 'on' : '') + '" id="g-again">Again pile · ' + ST.gistAgain.length + '</button></div>';
    if (!q.length) {
      main.innerHTML = top + '<div class="card"><div class="gist">✓ ' + (G.again ? 'Again pile empty' : 'All ' + D.boxes.length + ' gists seen') + '</div><div class="row"><button class="big go" id="g-mock">Mock ›</button></div></div>';
      wireG(); return;
    }
    var b = BOX[q[0]], T = BYT[b.t];
    G.t0 = G.t0 || performance.now();
    var left = G.again ? q.length : D.boxes.length - ST.gistPos;
    main.innerHTML = top + '<div class="soft">' + left + ' left · ~' + Math.round(left * gistSec() / 60) + ' min</div>' +
      '<div class="card" id="gcard"><div class="cue"><span class="lv">' + esc(b.t) + '</span>' + esc(T.name) + ' · listed ' + b.listed + '× · ' + b.n + ' prompt' + (b.n > 1 ? 's' : '') + ' in the box</div>' +
      '<div class="fr">' + esc(b.prompt) + '</div><div class="en">' + esc(b.cue) + '</div>' +
      (G.shown ? '<div class="gist">' + esc(b.gist) + '</div><div>' + b.keys.map(function (k) { return '<span class="key">' + esc(k) + '</span>'; }).join('') + '</div>' +
        ((b.t === 'E1' || b.t === 'E2') && b.n > 1 ? '<div class="soft" style="margin-top:8px">Other prompts in this box can have another subject: keep the shape (a name, a number, why it\'s special), swap the topic.</div>' : '') : '') + '</div>' +
      (G.shown ? '<div class="row"><button class="big again" id="g-no">Again</button><button class="big ok" id="g-yes">Got it</button></div>'
               : '<div class="row"><button class="big go" id="g-show">Say the gist, then show</button></div>');
    wireG(b);
  }
  function wireG(b) {
    var e;
    if ((e = document.getElementById('g-all'))) e.addEventListener('click', function () { G.again = false; G.shown = false; render(); });
    if ((e = document.getElementById('g-again'))) e.addEventListener('click', function () { G.again = true; G.shown = false; render(); });
    if ((e = document.getElementById('g-mock'))) e.addEventListener('click', function () { go('mock'); });
    if ((e = document.getElementById('g-show'))) e.addEventListener('click', function () { G.shown = true; render(); });
    if ((e = document.getElementById('gcard')) && !G.shown) e.addEventListener('click', function () { G.shown = true; render(); });
    function next(ok) {
      var dt = (performance.now() - G.t0) / 1000;
      if (dt > 1 && dt < 40) ST.gistSec = ST.gistSec ? ST.gistSec * 0.85 + dt * 0.15 : dt;
      if (G.again) { ST.gistAgain = ST.gistAgain.filter(function (x) { return x !== b.id; }); if (!ok) ST.gistAgain.push(b.id); }
      else { ST.gistPos++; if (!ok && ST.gistAgain.indexOf(b.id) < 0) ST.gistAgain.push(b.id); }
      save(); G.shown = false; G.t0 = 0; render();
    }
    if ((e = document.getElementById('g-yes'))) e.addEventListener('click', function () { next(true); });
    if ((e = document.getElementById('g-no'))) e.addEventListener('click', function () { next(false); });
  }

  /* ---- mock ---- */
  var M = { p: null, shown: false, en: false, end: 0, tick: 0 };
  function pick() {
    var P = D.mock, tot = P.reduce(function (a, p) { return a + p.w; }, 0), r = Math.random() * tot;
    for (var i = 0; i < P.length; i++) { r -= P[i].w; if (r <= 0) return P[i]; }
    return P[P.length - 1];
  }
  function stopTimer() { clearInterval(M.tick); M.tick = 0; }
  function mock() {
    if (!M.p) {
      main.innerHTML = '<div class="box"><h2>Mock</h2><p class="soft">A real prompt, picked by how often it is listed. Say the whole answer out loud: frame lines in order, slots from the prompt, the gist in plain French. Writing tasks too (say it, don\'t type it). Then check.</p>' +
        '<div class="row"><button class="big go" id="m-go">Give me a prompt</button></div><p class="soft">Done tonight: ' + ST.mocks + '</p></div>';
      document.getElementById('m-go').addEventListener('click', function () { M.p = pick(); M.shown = false; M.end = Date.now() + BYT[M.p.t].clock * 1000; ST.mocks++; save(); render(); });
      return;
    }
    var p = M.p, T = BYT[p.t], b = p.box ? BOX[p.box] : null;
    main.innerHTML = '<div class="card"><div class="cue"><span class="lv">' + esc(p.t) + '</span>' + esc(T.name) + ' · n°' + p.n + ' · <span class="timer" id="clock"></span></div>' +
      '<div class="fr" style="white-space:pre-wrap">' + esc(p.fr) + '</div>' + (M.en ? '<div class="en" style="white-space:pre-wrap">' + esc(p.en) + '</div>' : '') +
      '<div class="chips"><button id="m-en">' + (M.en ? 'Hide' : 'Show') + ' English</button>' +
      (D.sell[p.t] ? '<a class="soft" href="http://127.0.0.1:8791/' + D.sell[p.t] + '#' + p.n + '" target="_blank" rel="noopener">exam answer on your 8791 app ›</a>' : '') + '</div></div>' +
      (M.shown ? '<div class="box"><h2>Gist</h2>' + (b ? '<div class="gist" style="margin:0">' + esc(b.gist) + '</div><div>' + b.keys.map(function (k) { return '<span class="key">' + esc(k) + '</span>'; }).join('') + '</div>' : '<div class="soft">' + (p.t === 'T2' ? 'Oral T2: ask about every topic the card lists.' : 'No gist: say simple content that answers the prompt.') + '</div>') + '</div>' +
        '<div class="box"><h2>Frame · ' + esc(T.name) + '</h2>' + readList(T).replace(/<div class="row">.*<\/div>$/, '') + '</div>' : '') +
      '<div class="row">' + (M.shown ? '' : '<button class="big go" id="m-show">Check: frame + gist</button>') + '<button class="big" id="m-next">Next prompt</button></div>';
    document.getElementById('m-en').addEventListener('click', function () { M.en = !M.en; render(); });
    var e;
    if ((e = document.getElementById('m-show'))) e.addEventListener('click', function () { M.shown = true; render(); });
    document.getElementById('m-next').addEventListener('click', function () { M.p = pick(); M.shown = false; M.en = false; M.end = Date.now() + BYT[M.p.t].clock * 1000; ST.mocks++; save(); render(); window.scrollTo(0, 0); });
    stopTimer();
    var clock = document.getElementById('clock');
    function tick() { var s = Math.max(0, Math.round((M.end - Date.now()) / 1000)); clock.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    tick(); M.tick = setInterval(tick, 500);
  }

  render();
})();
