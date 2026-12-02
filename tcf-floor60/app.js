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

  /* ---- plan: the whole day until the exam (Flash + this page) ---- */
  var FLASH = 'https://binarybreeze05.github.io/tcf-cram-drill/flash.html';
  // [time, what, detail, minutes, where]  where: 'frames' | 'gists' | 'mock:<task>' | 'flash' | null
  var DAY = [
    ['13:00', 'Flash · Now 1 + Now 2', 'C2 + C1, then B2: learn + check', 86, 'flash'],
    ['14:30', 'Frames', 'all 6 tasks: read aloud → first letters → English only', 0, 'frames'],
    ['15:05', 'Gists', '129 boxes, most listed first', 15, 'gists'],
    ['15:20', 'Write · Written T3, then Written T1', 'type on the clock, Copy for grading, fix what it says', 45, 'mock:E3'],
    ['16:05', 'Speak · Oral T3, T2, four T1 questions', 'mic on, Copy for grading', 25, 'mock:T3'],
    ['16:30', 'Break + food', '', 30, null],
    ['17:00', 'Flash · Extra B1', 'learn + check', 39, 'flash'],
    ['17:40', 'Frames · English only', 'once per task', 8, 'frames'],
    ['17:50', 'Write · Written T2', 'type it, grade it', 25, 'mock:E2'],
    ['18:15', 'Gists · Again pile', '', 5, 'gists'],
    ['18:20', 'Speaking mock ×2', 'T1 2 min + T2 5:30 + T3 4:30, mic on, grade', 35, 'mock:T1'],
    ['19:00', 'Break', '', 30, null],
    ['19:30', 'Flash · Evening', 'check only, C2 → B2', 56, 'flash'],
    ['20:30', 'Full writing mock', 'Written T1 + T2 + T3 back to back in 60 min, then grade all three', 75, 'mock:E1'],
    ['21:45', 'Break', '', 15, null],
    ['22:00', 'Frames from nothing + Gists', 'frames English only, then the gists you missed', 25, 'frames'],
    ['22:30', 'Speaking mock ×2', 'mic on, grade', 35, 'mock:T3'],
    ['23:05', 'Flash · Morning 1 + 2', 'your misses, then the C2 + C1 check', 40, 'flash'],
    ['23:45', 'Your weakest task', 'two more mocks of the task that graded lowest', 45, 'mock'],
    ['00:30', 'Frames · English only + Gists · Again pile', '', 20, 'frames'],
    ['01:00', 'Sleep until 05:00', 'at least these 4 h: today\'s learning settles in sleep, and speaking speed drops first without it', 0, null],
    ['05:15', 'Warm-up', 'frames English only; T1 opener aloud twice', 15, 'frames'],
    ['05:30', 'Speaking mock', 'Oral T3 + T2 aloud, mic on', 15, 'mock:T3'],
    ['05:45', 'Flash · your misses', 'learn + check', 20, 'flash'],
    ['06:05', 'Write · your weakest written task', 'one last typed mock, graded', 30, 'mock'],
    ['06:40', 'Gists · Again pile, then rest', 'eat, get ready', 0, 'gists'],
    ['08:15', 'Leave for the exam', '', 0, null]
  ];
  function plan() {
    var fMin = Math.round(TASKS.reduce(function (a, t) { return a + frameMin(t); }, 0));
    DAY[1][3] = fMin;
    ST.day = ST.day || {};
    var pr = D.proof, prLine = '';
    if (pr && pr.n) prLine = '<details><summary>Tested on ' + pr.n + ' real prompts: <b>' + pr.meets + ' meet the floor</b>, ' + pr.close + ' close, ' + pr.below + ' below</summary><p class="soft">Blind graders read answers built only from these frames + gists + plain B1 French, on other prompts of the boxes and one prompt per task with no exam answer.' +
      (pr.r1 && pr.r1.n ? ' First version: ' + pr.r1.meets + ' meet, ' + pr.r1.close + ' close, ' + pr.r1.below + ' below; misses were lines that did not fit the prompt, now marked optional.' : '') + ' Oral T1 is 3 whole mock interviews.</p></details>';
    var rows = DAY.map(function (r, i) {
      var done = !!ST.day[i], go = r[4];
      return '<div class="dayrow' + (done ? ' done' : '') + '"><button class="tick" data-i="' + i + '" title="Done">' + (done ? '✓' : '') + '</button>' +
        '<span class="tm">' + r[0] + '</span><span class="m"><b>' + esc(r[1]) + '</b>' + (r[3] ? ' <span class="soft">· ' + r[3] + ' min</span>' : '') +
        (r[2] ? '<br><span class="soft">' + esc(r[2]) + '</span>' : '') + '</span>' +
        (go ? (go === 'flash' ? '<a class="go" href="' + FLASH + '">Flash ›</a>' : '<button class="go" data-go="' + go + '">Go ›</button>') : '') + '</div>';
    }).join('');
    main.innerHTML =
      '<div class="box"><h2>How it works</h2><ol class="rules">' +
      '<li><b>Frames = the level.</b> Learn each task\'s lines word for word. <span class="slot">slots</span> come from the prompt.</li>' +
      '<li><b>Gists = the content.</b> See the prompt, say its gist, check.</li>' +
      '<li><b>Exam:</b> frame lines in order, slots from the prompt, the gist in plain French where it says <i>yours</i>.</li>' +
      '<li><b>Writing:</b> stay about 10 words under the maximum. A slot must fit your story, or leave the line out. Written T3 part 1: never 4 words in a row from a document.</li></ol>' + prLine + '</div>' +
      '<div class="box"><h2>Until the exam (times move with your pace)</h2>' + rows + '</div>' +
      '<p class="soft"><a href="#" id="reset">Reset progress</a></p>';
    Array.prototype.forEach.call(main.querySelectorAll('.tick'), function (b) {
      b.addEventListener('click', function () { var i = b.getAttribute('data-i'); ST.day[i] = !ST.day[i]; save(); render(); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('button.go'), function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-go').split(':');
        if (g[0] === 'mock') { M.task = g[1] || 'any'; M.p = null; }
        go(g[0]);
      });
    });
    document.getElementById('reset').addEventListener('click', function (e) {
      e.preventDefault(); if (!confirm('Reset all progress?')) return;
      ST = { framesDone: {}, gistPos: 0, gistAgain: [], gistSec: null, mocks: 0, day: {} }; save(); render();
    });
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

  /* ---- practice (mock): type or speak on the clock, count, copy for grading ---- */
  var M = { task: LS.get('mtask', 'any'), p: null, shown: false, en: false, end: 0, tick: 0, rec: null, recOn: false };
  var LIM = { E1: [60, 120], E2: [120, 150], E3: [120, 180] };
  var WRITE = { E1: 1, E2: 1, E3: 1 };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function countLow(s) { return (s || '').trim().split(/[\s  ]+/).filter(function (w) { return /[0-9A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]/.test(w); }).length; }
  function pick() {
    var P = D.mock.filter(function (p) { return M.task === 'any' || p.t === M.task; });
    var tot = P.reduce(function (a, p) { return a + p.w; }, 0), r = Math.random() * tot;
    for (var i = 0; i < P.length; i++) { r -= P[i].w; if (r <= 0) return P[i]; }
    return P[P.length - 1];
  }
  function stopTimer() { clearInterval(M.tick); M.tick = 0; stopRec(); }
  function stopRec() { M.recOn = false; if (M.rec) { try { M.rec.stop(); } catch (e) {} } }
  function draftKey(p, part) { return 'draft-' + p.t + '-' + p.n + (part ? '-' + part : ''); }
  function newPrompt() { stopTimer(); M.p = pick(); M.shown = false; M.en = false; M.end = Date.now() + BYT[M.p.t].clock * 1000; ST.mocks++; save(); render(); window.scrollTo(0, 0); }
  function boxes_() {
    if (M.p.t === 'E3') return [['1', 'Partie 1 · both views in your words', 40, 60], ['2', 'Partie 2 · your opinion', 80, 120]];
    return [['', WRITE[M.p.t] ? 'Your text' : 'What you said (mic, or type it)', 0, 0]];
  }
  function answerText() {
    return boxes_().map(function (b) {
      var v = LS.get(draftKey(M.p, b[0]), '');
      return M.p.t === 'E3' ? 'Partie ' + b[0] + '\n' + v : v;
    }).join('\n\n');
  }
  function counts() {
    var p = M.p, el = document.getElementById('cnt'); if (!el || !WRITE[p.t]) return;
    var parts = boxes_().map(function (b) { return countLow(LS.get(draftKey(p, b[0]), '')); });
    var tot = parts.reduce(function (a, n) { return a + n; }, 0), L = LIM[p.t];
    function tag(n, lo, hi) { return '<b style="color:var(' + (n >= lo && n <= hi ? '--ok' : '--bad') + ')">' + n + '</b>'; }
    el.innerHTML = (p.t === 'E3' ? 'Partie 1 ' + tag(parts[0], 40, 60) + ' (40–60) · Partie 2 ' + tag(parts[1], 80, 120) + ' (80–120) · ' : '') +
      'total ' + tag(tot, L[0], L[1]) + ' (' + L[0] + '–' + L[1] + ', aim ≤ ' + (L[1] - 10) + ')';
  }
  function gradeText() {
    var p = M.p, T = BYT[p.t], txt = answerText(), n = countLow(txt.replace(/^Partie [12]$/gm, ''));
    return 'Grade this TCF Canada ' + T.name + ' answer strictly. Target: NCLC 7 = 10–11/20 (the bottom half of B2).\n' +
      'Checklist (every item needed, and no disaster):\n' + (D.floor[p.t] || '') + '\n\n' +
      'Reply in English, short: 1) verdict: meets / close / below; 2) the items missing; 3) up to 3 fixes that matter most, each with the corrected French; 4) every French error, corrected.\n\n' +
      'Prompt:\n' + p.fr + '\n\n' +
      (WRITE[p.t] ? 'Answer (' + n + ' words by the TCF count):\n' : 'Answer (speech-to-text transcript of what I said; ignore punctuation and capitals):\n') + txt;
  }
  function mock() {
    var chips = '<div class="chips">' + ['any'].concat(TASKS.map(function (t) { return t.t; })).map(function (k) {
      return '<button class="' + (M.task === k ? 'on' : '') + '" data-mt="' + k + '">' + (k === 'any' ? 'Any task' : esc(BYT[k].name)) + '</button>';
    }).join('') + '</div>';
    if (!M.p || (M.task !== 'any' && M.p.t !== M.task)) {
      main.innerHTML = chips + '<div class="box"><h2>Practice</h2><p class="soft">A real prompt, picked by how often it is listed. Writing: type it on the clock and watch the count. Speaking: press 🎙 and talk. Then <b>Copy for grading</b> and paste it into Claude.</p>' +
        '<div class="row"><button class="big go" id="m-go">Give me a prompt</button></div><p class="soft">Done today: ' + ST.mocks + '</p></div>';
      wireChips(); document.getElementById('m-go').addEventListener('click', newPrompt);
      return;
    }
    var p = M.p, T = BYT[p.t], b = p.box ? BOX[p.box] : null, ans = D.answers[p.ans];
    var boxesHtml = boxes_().map(function (bx) {
      return '<div class="soft" style="margin-top:8px">' + esc(bx[1]) + '</div><textarea data-part="' + bx[0] + '" rows="' + (WRITE[p.t] ? 7 : 5) + '" spellcheck="false">' + esc(LS.get(draftKey(p, bx[0]), '')) + '</textarea>';
    }).join('');
    main.innerHTML = chips + '<div class="card"><div class="cue"><span class="lv">' + esc(p.t) + '</span>' + esc(T.name) + ' · n°' + p.n + ' · <span class="timer" id="clock"></span></div>' +
      '<div class="fr" style="white-space:pre-wrap">' + esc(p.fr).replace(/ (Document [12]) /g, '\n\n<b>$1</b>\n') + '</div>' + (M.en ? '<div class="en" style="white-space:pre-wrap">' + esc(p.en).replace(/ (Document [12]) /g, '\n\n<b>$1</b>\n') + '</div>' : '') +
      '<div class="chips"><button id="m-en">' + (M.en ? 'Hide' : 'Show') + ' English</button></div>' +
      boxesHtml + '<div class="soft" id="cnt"></div><span class="soft" id="interim"></span>' +
      '<div class="row">' + (!WRITE[p.t] && SR ? '<button class="big" id="m-mic">🎙 ' + (M.recOn ? 'Stop' : 'Speak') + '</button>' : '') +
      '<button class="big go" id="m-copy">Copy for grading</button></div></div>' +
      (M.shown ? '<div class="box"><h2>Gist</h2>' + (b ? '<div class="gist" style="margin:0">' + esc(b.gist) + '</div><div>' + b.keys.map(function (k) { return '<span class="key">' + esc(k) + '</span>'; }).join('') + '</div>'
          : '<div class="soft">' + (p.t === 'T2' ? 'Oral T2: ask about every topic the card lists.' : p.t === 'T1' ? 'Oral T1: your own facts, plus a reason or an example.' : 'No gist: simple content that answers the prompt.') + '</div>') + '</div>' +
        '<div class="box"><h2>Frame · ' + esc(T.name) + '</h2>' + readList(T).replace(/<div class="row">.*<\/div>$/, '') + '</div>' +
        (ans ? '<details class="box"><summary>Your exam answer' + (p.first !== p.n ? ' for this box (written for n°' + p.first + ')' : '') + '</summary>' +
          ans.map(function (q) { return '<div class="line"><div class="fr" style="font-size:16px">' + (q.who === 'examiner' ? '<i>Examinateur : </i>' : '') + esc(q.fr) + '</div><div class="en">' + esc(q.en) + '</div></div>'; }).join('') + '</details>' : '')
        : '') +
      '<div class="row">' + (M.shown ? '' : '<button class="big" id="m-show">Check: frame + gist</button>') + '<button class="big" id="m-next">Next prompt</button></div>';
    wireChips();
    document.getElementById('m-en').addEventListener('click', function () { M.en = !M.en; render(); });
    Array.prototype.forEach.call(main.querySelectorAll('textarea'), function (ta) {
      ta.addEventListener('input', function () { LS.set(draftKey(p, ta.getAttribute('data-part')), ta.value); counts(); });
    });
    counts();
    var e;
    if ((e = document.getElementById('m-show'))) e.addEventListener('click', function () { M.shown = true; stopRec(); render(); });
    document.getElementById('m-next').addEventListener('click', newPrompt);
    document.getElementById('m-copy').addEventListener('click', function () {
      var t = gradeText(), btn = this;
      function ok() { btn.textContent = 'Copied ✓ paste it into Claude'; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fallback); else fallback();
      function fallback() { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (x) {} ta.remove(); }
    });
    if ((e = document.getElementById('m-mic'))) e.addEventListener('click', function () { if (M.recOn) { stopRec(); render(); } else startRec(); });
    clearInterval(M.tick);
    var clock = document.getElementById('clock');
    function tick() { var s = Math.round((M.end - Date.now()) / 1000), a = Math.abs(s); clock.textContent = (s < 0 ? '+' : '') + Math.floor(a / 60) + ':' + ('0' + a % 60).slice(-2); clock.style.color = s < 0 ? 'var(--bad)' : ''; }
    tick(); M.tick = setInterval(tick, 500);
  }
  function wireChips() {
    Array.prototype.forEach.call(main.querySelectorAll('[data-mt]'), function (b) {
      b.addEventListener('click', function () { M.task = b.getAttribute('data-mt'); LS.set('mtask', M.task); stopTimer(); M.p = null; render(); });
    });
  }
  function startRec() {
    if (!SR) return;
    var p = M.p, key = draftKey(p, '');
    var rec = new SR(); rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (ev) {
      var fin = '', inter = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) { if (ev.results[i].isFinal) fin += ev.results[i][0].transcript; else inter += ev.results[i][0].transcript; }
      if (fin) { var v = (LS.get(key, '') + ' ' + fin).trim(); LS.set(key, v); var ta = main.querySelector('textarea'); if (ta) ta.value = v; }
      var it = document.getElementById('interim'); if (it) it.textContent = inter;
    };
    rec.onend = function () { if (M.recOn && M.p === p) { try { rec.start(); } catch (x) {} } };
    rec.onerror = function (ev) { if (ev.error === 'not-allowed') { M.recOn = false; alert('Microphone blocked: allow it for this site, or type what you said.'); render(); } };
    M.rec = rec; M.recOn = true;
    try { rec.start(); } catch (x) {}
    var btn = document.getElementById('m-mic'); if (btn) btn.textContent = '🎙 Stop';
  }

  render();
})();
