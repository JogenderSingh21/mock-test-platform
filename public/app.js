const $ = s => document.querySelector(s), app = $('#app'), timerEl = $('#timer');
class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }
async function api(path, { method = 'GET', body, keepalive } = {}) {
  const r = await fetch('/api/' + path, { method, credentials: 'same-origin', keepalive, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d.error || r.statusText, r.status);
  return d;
}
const getJSON = p => api('content?path=' + encodeURIComponent(p));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// text with newlines + simple markdown tables (| a | b |)
function rich(s) {
  const lines = String(s ?? '').split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|.*\|\s*$/.test(lines[i])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().slice(1, -1).split('|').map(c => esc(c.trim())));
        i++;
      }
      i--;
      out.push('<table class="grid">' + rows.map((r, n) => '<tr>' + r.map(c => n ? `<td>${c}</td>` : `<th>${c}</th>`).join('') + '</tr>').join('') + '</table>');
    } else out.push(esc(lines[i]) + '<br>');
  }
  return out.join('');
}
const imgs = a => (a || []).map(u => `<img src="/api/asset?path=${encodeURIComponent(u)}" class="fig" alt="figure">`).join('');
const L = 'ABCDEF';
function renderMath(tries = 0) {
  if (window.renderMathInElement) renderMathInElement(app, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false });
  else if (tries < 50) setTimeout(() => renderMath(tries + 1), 100);
}
let S = null, tick = null;
const secName = (cfg, id) => (cfg.sections.find(s => s.id === id) || { name: id }).name;
const secShort = s => s.short || s.name.split(/[,&]/)[0].trim();

/* ---------- account + synced state ----------
   STATE = { progress: { "exam:test": {...} }, results: { "exam:test": {...} } }
   It is mirrored in localStorage (so a refresh never loses an answer) and synced to the server
   every few minutes, when the tab is hidden, and immediately on submit / retake. Newest entry wins. */
let USER = null, STATE = { progress: {}, results: {} }, dirty = false, syncTimer = null;
const SYNC_MS = 3 * 60 * 1000, KEEP_MS = 30 * 24 * 3600 * 1000;
const PK = (e, t) => e + ':' + t;
const stamp = x => (x && (x.when || x.at)) || 0;
const live = x => (x && !x.deleted ? x : null);
const getProg = (e, t) => live(STATE.progress[PK(e, t)]);
const getRes = (e, t) => live(STATE.results[PK(e, t)]);
function mergeState(a, b) {
  for (const sec of ['progress', 'results']) {
    for (const [k, v] of Object.entries((b && b[sec]) || {})) if (!a[sec][k] || stamp(v) >= stamp(a[sec][k])) a[sec][k] = v;
    for (const [k, v] of Object.entries(a[sec])) if (Date.now() - stamp(v) > KEEP_MS && (sec === 'progress' || v.deleted)) delete a[sec][k];
  }
  return a;
}
const LS = () => 'state:' + USER.uid;
function persistLocal() { try { localStorage.setItem(LS(), JSON.stringify(STATE)); } catch { } }
function markDirty(urgent) {
  persistLocal(); dirty = true;
  if (urgent) return flush();
  if (!syncTimer) syncTimer = setTimeout(flush, SYNC_MS);
}
async function flush(keepalive) {
  clearTimeout(syncTimer); syncTimer = null;
  if (!dirty || !USER) return;
  dirty = false;
  try { STATE = mergeState({ progress: {}, results: {} }, await api('state', { method: 'POST', body: STATE, keepalive })); persistLocal(); }
  catch (e) { dirty = true; if (e.status === 401) { USER = null; } }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
addEventListener('pagehide', () => flush(true));
function setProg(e, t, o) { STATE.progress[PK(e, t)] = { ...o, at: Date.now() }; markDirty(false); }
function setRes(e, t, o, urgent = true) { STATE.results[PK(e, t)] = { ...o, when: Date.now() }; markDirty(urgent); }
function delProg(e, t) { STATE.progress[PK(e, t)] = { deleted: true, at: Date.now() }; markDirty(false); }
function delRes(e, t) { STATE.results[PK(e, t)] = { deleted: true, when: Date.now() }; markDirty(true); }

async function loadAccount() {
  const { user } = await api('me');
  USER = user;
  const box = $('#user');
  if (!user) { box.innerHTML = ''; return false; }
  let local = { progress: {}, results: {} };
  try { local = JSON.parse(localStorage.getItem(LS())) || local; } catch { }
  let server = { progress: {}, results: {} };
  try { server = await api('state'); } catch { }
  STATE = mergeState(mergeState({ progress: {}, results: {} }, server), local);
  persistLocal();
  dirty = true; markDirty(false);   // push anything only this browser has
  box.innerHTML = `<span class="uname">${esc(user.username)}</span>${user.isAdmin ? '<a class="btn small" href="admin.html">Admin</a>' : ''}<button class="btn small ghost" onclick="logout()">Sign out</button>`;
  return true;
}
async function logout() {
  await flush();
  await api('logout', { method: 'POST' }).catch(() => { });
  USER = null; STATE = { progress: {}, results: {} }; $('#user').innerHTML = ''; location.hash = '#/'; showAuth('login'); toast('Signed out · session closed');
}
const LOGO = '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="18" fill="#F7F5F0"/><circle cx="16.5" cy="8.5" r="4.5" fill="#D9381E"/><rect x="13" y="15" width="8" height="6" fill="#F7F5F0"/></svg>';
function showAuth(mode = 'login', msg = '') {
  const su = mode === 'signup';
  clearInterval(tick); timerEl.textContent = ''; timerEl.className = '';
  document.body.classList.add('auth-on');
  app.innerHTML = `<div class="auth-split"><div class="auth-l">
    <div class="mh"><span class="brand"><span class="logo">${LOGO}</span><b>Mock Test Practice</b></span><small>VOL. IV · PAST-PAPER PREP</small></div>
    <div><span class="tagv">EXAMINATION CHRONOGRAPH</span><h1>80 Seconds Per Question. Zero Margin for Hesitation.</h1>
      <p class="lead">Timed mock tests from past papers with negative marking, an OMR-style answer sheet and a full question-by-question analysis, built to feel like exam day.</p>
      <div class="tele"><div class="th"><span>SNAP at a glance</span><span>60 items · 80 min</span></div><div class="tg"><div><b>60</b><span class="l">Total items</span></div><div><b>80</b><span class="l">Minutes</span></div><div><b>−0.25</b><span class="l">Penalty / miss</span></div></div></div></div>
    <div class="col"><span>KEYBOARD SHORTCUTS: [A–D] · [←/→] · [M]</span><span>PROGRESS SAVED TO YOUR ACCOUNT</span></div></div>
  <div class="auth-r"><div class="auth card">
    <div class="slip"><div><span class="kick">Candidate credential slip</span><h1>${su ? 'Register desk pass' : 'Sign in to desk'}</h1></div></div>
    <div class="seg"><button type="button" class="${su ? '' : 'on'}" onclick="showAuth('login')">Sign in</button><button type="button" class="${su ? 'on' : ''}" onclick="showAuth('signup')">Create account</button></div>
    <form id="authForm" onsubmit="return submitAuth(event, '${mode}')">
      <label>Username<input name="username" autocomplete="username" required maxlength="24" autocapitalize="none" spellcheck="false" oninput="this.value=this.value.toLowerCase().replace(/[^a-z0-9_.-]/g,'')" ${su ? 'onblur="checkUser(this.value)"' : ''}></label>${su ? '<div class="uhint" id="uhint">3-24 characters: a-z, 0-9, dot, dash, underscore</div>' : ''}
      <label>Password<input name="password" type="password" autocomplete="${su ? 'new-password' : 'current-password'}" required minlength="${su ? 8 : 1}"></label>
      ${su ? '<label>Signup code <small>(only if you were given one)</small><input name="code" autocomplete="off"></label>' : ''}
      <div class="err" id="authErr">${esc(msg)}</div>
      <button class="btn primary block" id="authBtn" style="margin-top:0">${su ? 'Create account' : 'Authenticate & enter'} →</button></form>
  </div></div></div>`;
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
// themed confirm dialog; resolves true / false
function ask({ kick = 'Confirmation', title, body = '', stats = [], ok = 'Confirm', cancel = 'Cancel', cls = 'danger' }) {
  return new Promise(res => {
    const m = $('#modal'), done = v => { m.hidden = true; removeEventListener('keydown', esc_, true); res(v); }, esc_ = e => { if (e.key === 'Escape') done(false); };
    m.innerHTML = `<div class="card dlg"><span class="kick">${esc(kick)}</span><h2>${esc(title)}</h2><p>${esc(body)}</p>
      ${stats.length ? `<div class="ds">${stats.map(s => `<div><b>${s[1]}</b><span>${esc(s[0])}</span></div>`).join('')}</div>` : ''}
      <div class="da"><button class="btn" id="dNo">${esc(cancel)}</button><button class="btn ${cls}" id="dYes">${esc(ok)}</button></div></div>`;
    m.hidden = false; addEventListener('keydown', esc_, true);
    $('#dNo').onclick = () => done(false); $('#dYes').onclick = () => done(true); m.onclick = e => { if (e.target === m) done(false); }; $('#dYes').focus();
  });
}
// live "is this username free?" check (one cheap read, only when leaving the field)
async function checkUser(v) {
  const h = $('#uhint'); v = v.trim().toLowerCase(); if (!v || !h) return;
  try { const r = await api('signup?username=' + encodeURIComponent(v)); h.textContent = r.available ? '✔ ' + v + ' is available' : '✘ ' + r.reason; h.className = 'uhint ' + (r.available ? 'ok' : 'no'); } catch { }
}
async function submitAuth(ev, mode) {
  ev.preventDefault();
  const f = new FormData(ev.target), btn = $('#authBtn');
  btn.disabled = true;
  try {
    await api(mode, { method: 'POST', body: Object.fromEntries(f) });
    await loadAccount(); await route();
  } catch (e) { $('#authErr').textContent = e.message; btn.disabled = false; }
  return false;
}

async function route() {
  clearInterval(tick); timerEl.className = ''; timerEl.textContent = ''; S = null; document.title = 'Mock Test Practice'; document.body.classList.remove('auth-on');
  const [, examId, testId] = location.hash.split('/');
  if (!USER) return showAuth('login');
  try {
    if (!examId) await viewExams();
    else if (!testId) await viewTests(examId);
    else await startTest(examId, testId);
  } catch (e) {
    if (e.status === 401) { USER = null; $('#user').innerHTML = ''; showAuth('login', 'Please sign in to continue.'); }
    else app.innerHTML = `<div class="notice">Something went wrong: ${esc(e.message)}</div>`;
  }
  scrollTo(0, 0);
}
const loadExam = async id => {
  const reg = await getJSON('data/exams.json'), e = reg.find(x => x.id === id);
  if (!e) throw new Error('Unknown exam ' + id);
  const cfg = await getJSON('data/' + e.path);
  cfg._dir = 'data/' + e.path.replace(/[^/]+$/, '');
  return cfg;
};

/* ---------- home / test list ---------- */
async function viewExams() {
  const reg = await getJSON('data/exams.json');
  const cards = await Promise.all(reg.map(async e => { const c = await loadExam(e.id); return { e, c }; }));
  const done = Object.values(STATE.results).filter(live), taken = done.length;
  const best = done.reduce((b, r) => Math.max(b, parseFloat(r.summary) || 0), 0);
  const inprog = Object.values(STATE.progress).filter(live).length;
  app.innerHTML = `<section class="mast"><div><div><span class="kicker-tag">Candidate desk</span><h1>Practice like it's exam day.</h1><p>Timed mock tests from past papers, with instant scoring, an OMR-style answer sheet and a full question-by-question analysis.</p></div>
    <div class="ready"><div><span>Tests taken</span><b>${String(taken).padStart(2, '0')}</b></div><div><span>Best score</span><b class="g">${best ? +best.toFixed(2) : '—'}</b></div><div><span>In progress</span><b class="v">${String(inprog).padStart(2, '0')}</b></div></div></div></section>
  <div class="sect-h"><span>Featured examination dossier</span><span>Active desk · ${String(cards.length).padStart(2, '0')}</span></div>
  <div class="dossiers">${cards.map(({ e, c }) => {
    const ai = c.tests.filter(t => /AI/.test(t.title)).length, past = c.tests.length - ai, m = c.marking.mcq;
    const inc = [past ? `${past} official past paper${past > 1 ? 's' : ''}` : '', ai ? `${ai} AI-assisted practice set${ai > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
    return `<a class="dossier" href="#/${e.id}"><div class="d-main">
      <div class="d-id"><div class="exam-logo">${esc(c.name.slice(0, 2))}</div><div><div class="d-title"><h3>${esc(c.name)}</h3><span class="open-tag">Open for practice</span></div>
        <p class="muted" style="margin:2px 0 0">${esc(c.fullName || '')}${c.institute ? ' · ' + esc(c.institute) : ''}</p></div></div>
      <hr class="dash"><div class="d-secs">${c.sections.map((s, i) => `<div class="d-sec"><span>${esc(secShort(s))}</span><b class="s${i % 3}">${s.questionCount} Qs</b></div>`).join('')}</div></div>
      <div class="d-side"><div class="chips"><span class="chip">${c.tests.length} Papers</span><span class="chip">${c.durationMinutes} Min</span><span class="chip red">+${m.correct} / ${m.incorrect}</span></div>
        <p class="muted small" style="margin:12px 0 0">${inc ? 'Includes ' + inc + '.' : ''}</p><span class="d-cta">Open test suite →</span></div></a>`;
  }).join('')}</div>`;
}
async function viewTests(id) {
  const cfg = await loadExam(id), m = cfg.marking.mcq;
  const total = cfg.sections.reduce((t, s) => t + s.questionCount, 0);
  app.innerHTML = `<a class="back" href="#/">← All exams</a>
  <section class="page-head"><div><span class="kick">${esc(cfg.fullName || cfg.name)} · archive ledger</span><h1>${esc(cfg.name)}${cfg.institute ? ' — ' + esc(cfg.institute) : ''}</h1></div>
  <div class="chips"><span class="chip">${total} questions</span><span class="chip">${cfg.durationMinutes} min${cfg.sectionTimed ? ' (sectional)' : ''}</span><span class="chip">+${m.correct} / ${m.incorrect}</span></div></section>
  <div class="ledger"><span class="up">Syllabus ledger &amp; sectional allocation</span><div class="secs">${cfg.sections.map((s, i) => `<div class="sec-pill s${i % 3}"><div><small>SECTION ${String(i + 1).padStart(2, '0')}</small>${esc(s.name)}</div><b>${s.questionCount}</b></div>`).join('')}</div></div>
  <div class="sect-h"><span>${cfg.tests.length} papers</span><span>Progress saved to your account</span></div>
  <div class="grid-cards">${cfg.tests.map((t, ti) => {
    const prog = getProg(id, t.id), res = getRes(id, t.id), ai = /AI/.test(t.title);
    const state = res ? `<span class="badge done">Completed · ${esc(res.summary || '')}</span>` : prog ? `<span class="badge prog">In progress · ${Object.keys(prog.ans || {}).length} answered</span>` : '';
    return `<a class="test-card" href="#/${id}/${t.id}"><div class="tc-top"><span class="chip year">${t.year || ''}</span>${ai ? '<span class="chip ai">AI-assisted</span>' : '<span class="chip">Past paper</span>'}<span class="no">NO. ${String(ti + 1).padStart(2, '0')}</span></div>
      <h3>${esc(t.title.replace(/\s*\(.*\)$/, ''))}</h3><div class="meta">${total} Qs · ${cfg.durationMinutes} min</div>${state}
      <span class="cta">${res ? 'View analysis →' : prog ? 'Resume →' : 'Start test →'}</span></a>`;
  }).join('') || '<div class="notice">No tests yet.</div>'}</div>`;
}

/* ---------- test session ---------- */
async function startTest(examId, testId) {
  const cfg = await loadExam(examId), meta = cfg.tests.find(t => t.id === testId);
  if (!meta) throw new Error('Unknown test ' + testId);
  const test = await getJSON(cfg._dir + meta.file);
  test.questions.forEach(q => { q.alt = (test.altAnswers && test.altAnswers[q.id]) || []; });
  if (test.answers) test.questions.forEach(q => { if (q.answer == null && test.answers[q.id] != null) q.answer = test.answers[q.id]; });
  const order = cfg.sections.map(s => s.id);
  const qs = test.questions.map((q, i) => ({ q, i })).sort((a, b) => order.indexOf(a.q.sectionId) - order.indexOf(b.q.sectionId) || a.i - b.i).map(x => x.q);
  const sets = Object.fromEntries((test.sets || []).map(s => [s.id, s]));
  document.title = meta.title;
  const result = getRes(examId, testId);
  if (result) { S = { examId, testId, cfg, test, qs, sets, ans: result.ans || {}, mark: result.mark || {}, done: true }; return showResults(); }
  const saved = getProg(examId, testId);
  const endAt = saved && saved.endAt ? saved.endAt : Date.now() + cfg.durationMinutes * 60000;
  S = { examId, testId, endAt, cfg, test, qs, sets, cur: Math.min(saved?.cur || 0, qs.length - 1), ans: saved?.ans || {}, mark: saved?.mark || {}, left: 0, done: false };
  save();
  const update = () => { S.left = Math.ceil((S.endAt - Date.now()) / 1000); paintTimer(); if (S.left <= 0) submit(); };
  update();
  if (S.left > 0) { tick = setInterval(update, 1000); render(); }
}
function save() { if (S && !S.done) setProg(S.examId, S.testId, { endAt: S.endAt, cur: S.cur, ans: S.ans, mark: S.mark }); }
const mmss = s => { s = Math.max(0, s); const h = Math.floor(s / 3600); return (h ? String(h).padStart(2, '0') + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function paintTimer() { timerEl.textContent = mmss(S.left); timerEl.className = 'timer ' + (S.left <= 60 ? 'danger' : S.left <= 300 ? 'warn' : ''); }
const isAns = id => S.ans[id] != null && S.ans[id] !== '';

function qBody(q, n, label = true) {
  const set = q.setId && S.sets[q.setId];
  return `${set ? `<div class="passage">${rich(set.content)}${imgs(set.images)}</div>` : ''}<div class="qtext">${rich(q.text)}</div>${imgs(q.images)}`;
}

function render() {
  paintTimer();
  const { cfg, qs, cur } = S, q = qs[cur], n = cur + 1;
  const answered = qs.filter(x => isAns(x.id)).length, marked = qs.filter(x => S.mark[x.id]).length;
  const tabs = cfg.sections.map(s => {
    const idx = qs.map((x, i) => x.sectionId === s.id ? i : -1).filter(i => i >= 0);
    if (!idx.length) return '';
    const a = idx.filter(i => isAns(qs[i].id)).length;
    return `<button class="tab ${q.sectionId === s.id ? 'on' : ''}" onclick="go(${idx[0]})">${esc(secShort(s))}<small>${a}/${idx.length}</small></button>`;
  }).join('');
  const pal = cfg.sections.map(s => {
    const idx = qs.map((x, i) => x.sectionId === s.id ? i : -1).filter(i => i >= 0);
    if (!idx.length) return '';
    return `<div class="pal-sec">${esc(secShort(s))}</div><div class="pal">${idx.map(i => { const x = qs[i]; return `<button class="${isAns(x.id) ? 'ans' : ''} ${S.mark[x.id] ? 'mark' : ''} ${i === cur ? 'cur' : ''}" onclick="go(${i})">${i + 1}</button>`; }).join('')}</div>`;
  }).join('');
  const input = isNum(q) ? numpad(q)
    : q.type === 'tita' || !q.options.length
    ? `<input class="tita" type="text" placeholder="Type your answer" value="${esc(S.ans[q.id] ?? '')}" oninput="typed(this.value)">`
    : q.options.map((o, i) => `<label class="opt ${S.ans[q.id] === L[i] ? 'sel' : ''}"><input type="radio" name="o" ${S.ans[q.id] === L[i] ? 'checked' : ''} onchange="pick('${L[i]}')"><span class="bubble">${L[i]}</span><span class="otext">${esc(o)}</span><kbd>[${L[i]}]</kbd></label>`).join('');
  const mm = cfg.marking[q.type] || cfg.marking.mcq;
  app.innerHTML = `<div class="test">
  <div class="main"><div class="tabs">${tabs}</div>
  <div class="card qcard"><div class="qhead"><span class="qno">Question ${String(n).padStart(2, '0')} <small>of ${qs.length}</small></span><span class="sec-tag">${esc(secName(cfg, q.sectionId))}</span>${S.mark[q.id] ? '<span class="flag">★ Marked</span>' : ''}<span class="mk">+${mm.correct} / ${mm.incorrect}</span></div>
    ${qBody(q, n)}<div class="opts">${input}</div></div>
  <div class="navbar"><button class="btn" onclick="go(${cur - 1})" ${cur ? '' : 'disabled'}>← Previous</button>
    <div class="mid"><button class="btn ghost" onclick="clr()">Clear</button><button class="btn ghost ${S.mark[q.id] ? 'cob' : ''}" onclick="mk()">${S.mark[q.id] ? '⚑ Unmark' : '⚐ Mark for review'}</button></div>
    <button class="btn primary" onclick="go(${cur + 1})" ${cur < qs.length - 1 ? '' : 'disabled'}>Next →</button></div>
  <p class="hint">Shortcuts: A–D select · ← → move · M mark</p></div>
  <aside class="side card"><div class="omr"><b>OMR ANSWER SHEET</b><span>FORM ${qs.length}-B</span></div><div class="stats"><div><b>${answered}</b><span>Answered</span></div><div><b>${qs.length - answered}</b><span>Left</span></div><div><b>${marked}</b><span>Marked</span></div></div>
    <div class="bar"><i style="width:${Math.round(answered / qs.length * 100)}%"></i></div><div class="palbox">${pal}</div>
    <div class="legend"><span><i class="d ans"></i>Answered</span><span><i class="d mark"></i>Marked</span><span><i class="d"></i>Not visited</span></div>
    <button class="btn danger block" onclick="askSubmit()">Submit test</button></aside></div>`;
  renderMath();
}
// Number-answer (type-in) questions use an on-screen keypad instead of the device keyboard.
// A question counts as numeric when it sets "numeric": true, or (if not set) when its answer looks like a number / fraction.
const isNum = q => (q.type === 'tita' || !q.options.length) && (q.numeric ?? /^-?[\d.,/]+$/.test(String(q.answer ?? '')));
function numpad(q) {
  const key = k => `<button type="button" class="nk ${k === '⌫' || k === 'C' ? 'fn' : ''}" onclick="numKey('${k}')">${k}</button>`;
  return `<div class="numwrap"><input class="tita num" type="text" readonly inputmode="none" aria-label="Your answer" placeholder="Tap the keypad" value="${esc(S.ans[q.id] ?? '')}">
    <div class="numpad">${['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '±', '0', '.', '/', '-'].map(key).join('')}</div></div>`;
}
function numKey(k) {
  if (!S || S.done) return;
  const id = S.qs[S.cur].id; let v = String(S.ans[id] ?? '');
  if (k === '⌫') v = v.slice(0, -1);
  else if (k === 'C') v = '';
  else if (k === '±') v = v.startsWith('-') ? v.slice(1) : '-' + v;
  else if (k === '-') { if (!v) v = '-'; }
  else if (k === '.') { if (!v.split('/').pop().includes('.')) v += (v === '' || v === '-' || v.endsWith('/') ? '0.' : '.'); }
  else if (k === '/') { if (v && !v.includes('/') && /\d$/.test(v)) v += '/'; }
  else if (v.length < 12) v += k;
  if (v) S.ans[id] = v; else delete S.ans[id];
  save(); render();
}
const go = i => { if (S && !S.done && i >= 0 && i < S.qs.length) { S.cur = i; save(); render(); } };
const pick = l => { S.ans[S.qs[S.cur].id] = l; save(); render(); };
const typed = v => { S.ans[S.qs[S.cur].id] = v.trim(); save(); };
const clr = () => { delete S.ans[S.qs[S.cur].id]; save(); render(); };
const mk = () => { const id = S.qs[S.cur].id; S.mark[id] = !S.mark[id]; save(); render(); };
async function askSubmit() {
  const left = S.qs.filter(x => !isAns(x.id)).length, m = S.qs.filter(x => S.mark[x.id]).length;
  if (await ask({ kick: 'Dispatch confirmation', title: 'Submit answer sheet?', body: left ? `${left} question(s) are still unanswered. Once submitted, your responses are locked and scored.` : 'Once submitted, your responses are locked and scored.',
    stats: [['Answered', S.qs.length - left], ['Marked', m], ['Left', left]], ok: 'Confirm & grade', cancel: 'Return to desk' })) { submit(); toast('Diagnostic dossier generated'); }
}
addEventListener('keydown', e => {
  if (!S || S.done || !$('#modal').hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type === 'text' && !document.activeElement.readOnly) return;
  const q = S.qs[S.cur], k = e.key.toLowerCase();
  if (isNum(q)) { if (/^[0-9./]$/.test(e.key)) return numKey(e.key); if (e.key === 'Backspace') return numKey('⌫'); if (e.key === 'Delete') return numKey('C'); if (e.key === '-') return numKey('-'); }
  if (k === 'arrowright') go(S.cur + 1); else if (k === 'arrowleft') go(S.cur - 1); else if (k === 'm') mk();
  else if (q.options.length && 'abcdef'.includes(k) && k.length === 1 && L.indexOf(k.toUpperCase()) < q.options.length) pick(k.toUpperCase());
});

/* ---------- results + analysis ---------- */
function analyse() {
  const rows = {}; S.cfg.sections.forEach(s => rows[s.id] = { name: s.name, short: secShort(s), c: 0, w: 0, u: 0, n: 0, score: 0, max: 0, total: 0 });
  let max = 0;
  const items = S.qs.map((q, i) => {
    const r = rows[q.sectionId] || (rows[q.sectionId] = { name: q.sectionId, short: q.sectionId, c: 0, w: 0, u: 0, n: 0, score: 0, max: 0, total: 0 });
    const m = S.cfg.marking[q.type] || S.cfg.marking.mcq, a = S.ans[q.id]; let status;
    r.total++;
    if (q.answer == null) { status = 'ungraded'; r.n++; }
    else {
      max += m.correct; r.max += m.correct;
      if (!isAns(q.id)) { status = 'skipped'; r.u++; }
      else if ([q.answer, ...q.alt].some(x => String(x).trim().toLowerCase() === String(a).trim().toLowerCase())) { status = 'correct'; r.c++; r.score += m.correct; }
      else { status = 'wrong'; r.w++; r.score += m.incorrect; }
    }
    return { q, n: i + 1, a, status };
  });
  const list = Object.values(rows).filter(r => r.total), total = list.reduce((t, r) => t + r.score, 0);
  const cnt = k => items.filter(x => x.status === k).length;
  return { list, total, max, items, correct: cnt('correct'), wrong: cnt('wrong'), skipped: cnt('skipped'), ungraded: cnt('ungraded') };
}
function submit() {
  if (!S || S.done) return;
  clearInterval(tick); S.done = true;
  const R = analyse();
  delProg(S.examId, S.testId);
  setRes(S.examId, S.testId, { ans: S.ans, mark: S.mark, summary: `${+R.total.toFixed(2)}/${R.max}` });
  timerEl.textContent = ''; timerEl.className = '';
  showResults();
}
const fmt = n => +n.toFixed(2);
function showResults() {
  const R = analyse(), { cfg, test } = S;
  const pct = R.max ? Math.max(0, R.total / R.max) : 0, attempted = R.correct + R.wrong, acc = attempted ? Math.round(R.correct / attempted * 100) : 0;
  const circ = 2 * Math.PI * 52;
  const review = R.items.map(({ q, n, a, status }) => {
    const label = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped', ungraded: 'No answer key' }[status];
    const body = q.options.length
      ? `<div class="opts">${q.options.map((o, i) => { const right = L[i] === q.answer, mine = L[i] === a;
        return `<div class="opt ${right ? 'right' : mine ? 'wrong' : ''}"><span class="bubble">${L[i]}</span><span class="otext">${esc(o)}</span>${right ? '<em class="tag g">Correct answer</em>' : ''}${mine ? `<em class="tag ${right ? 'g' : 'r'}">Your answer</em>` : ''}</div>`; }).join('')}</div>`
      : `<div class="tita-res"><div>Your answer <b>${esc(a || '—')}</b></div><div>Correct answer <b>${esc(q.answer ?? 'not available')}</b></div></div>`;
    const flags = [q.generated ? 'AI-generated question' : '', test.lowConfidence && test.lowConfidence.includes(q.id) ? 'AI-solved answer · low confidence' : '', q.converted ? 'Edited from extracted source' : ''].filter(Boolean);
    return `<article class="rq ${status}" data-status="${status}" data-mark="${S.mark[q.id] ? 1 : 0}"><header><span class="qn">Q${n}</span><span class="sec-tag">${esc(secName(cfg, q.sectionId))}</span>${S.mark[q.id] ? '<span class="flag">⚑ Marked</span>' : ''}<span class="badge ${status}">${label}</span></header>
      ${qBody(q, n)}${body}${flags.length ? `<div class="flags">${flags.map(f => `<span>${f}</span>`).join('')}</div>` : ''}${q.explanation ? `<div class="expl"><b>Explanation</b>${rich(q.explanation)}</div>` : ''}</article>`;
  }).join('');
  const pill = (k, label, n) => `<button class="pill ${k === 'all' ? 'on' : ''}" data-f="${k}" onclick="filt('${k}')">${label} <b>${n}</b></button>`;
  app.innerHTML = `<div class="results" id="report">
  <section class="hero-res"><div class="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="trk"/><circle cx="60" cy="60" r="52" class="val" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 60 60)"/></svg><div class="dtxt"><b>${fmt(R.total)}</b><span>/ ${R.max}</span></div></div>
    <div class="hr-info"><div class="muted up">Test analysis</div><h1>${esc(test.title)}</h1>
      <div class="kpis"><div class="kpi g"><b>${R.correct}</b><span>Correct</span></div><div class="kpi r"><b>${R.wrong}</b><span>Wrong</span></div><div class="kpi y"><b>${R.skipped}</b><span>Skipped</span></div><div class="kpi b"><b>${acc}%</b><span>Accuracy</span></div><div class="kpi"><b>${Math.round(pct * 100)}%</b><span>Score</span></div></div>
      <div class="actions noprint"><button class="btn primary" onclick="downloadPdf()">⬇ Download PDF</button><a class="btn" href="#/${S.examId}">← Back to tests</a><button class="btn ghost" onclick="retake()">↻ Retake</button></div></div></section>
  ${test.completionNote ? `<div class="notice">${esc(test.completionNote)}</div>` : ''}${R.ungraded ? `<div class="notice">${R.ungraded} question(s) have no answer key and are not scored.</div>` : ''}
  <section class="card"><h2>Section-wise performance</h2><div class="sec-rows">${R.list.map(r => { const w = r.max ? Math.max(0, r.score / r.max * 100) : 0; return `<div class="sec-row"><div class="sr-top"><b>${esc(r.name)}</b><span>${fmt(r.score)} / ${r.max}</span></div><div class="bar"><i style="width:${w.toFixed(0)}%"></i></div><div class="sr-sub"><span class="g">${r.c} correct</span><span class="r">${r.w} wrong</span><span class="y">${r.u} skipped</span>${r.n ? `<span>${r.n} ungraded</span>` : ''}</div></div>`; }).join('')}</div></section>
  <section><div class="rev-head"><h2>Question-by-question review</h2><div class="pills noprint">${pill('all', 'All', R.items.length)}${pill('wrong', 'Wrong', R.wrong)}${pill('skipped', 'Skipped', R.skipped)}${pill('correct', 'Correct', R.correct)}${pill('marked', 'Marked', R.items.filter(x => S.mark[x.q.id]).length)}</div></div>
  <div class="rlist" data-f="all">${review}</div></section></div>`;
  renderMath();
}
function filt(f) {
  document.querySelector('.rlist').dataset.f = f;
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('on', p.dataset.f === f));
}
async function retake() {
  if (!await ask({ kick: 'Retake', title: 'Start a fresh attempt?', body: 'This discards your current result for this paper.', ok: 'Discard & retake', cls: 'primary' })) return;
  delProg(S.examId, S.testId); delRes(S.examId, S.testId); route();
}
// Builds the PDF in the page and downloads it as <test-id>-analysis.pdf (e.g. snap-2020-test-1-analysis.pdf).
// Each block (summary, section card, every question) is rendered separately and placed on A4 pages without splitting a question.
async function buildPdf(onProgress) {
  filt('all');
  const blocks = [...document.querySelectorAll('#report .hero-res, #report .notice, #report section.card, #report .rev-head h2, #report .rq')];
  // every block is wrapped in .pdfmode so the compact print styles apply to it
  const wrap = el => {
    const w = document.createElement('div'); w.className = 'pdfmode'; const c = el.cloneNode(true); w.appendChild(c);
    // the score ring is an SVG styled by CSS; turn it into a self-contained image so html2canvas draws it correctly
    c.querySelectorAll('.donut svg').forEach(svg => {
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 110); svg.setAttribute('height', 110);
      svg.querySelectorAll('circle').forEach(ci => { const v = ci.classList.contains('val'); ci.setAttribute('fill', 'none'); ci.setAttribute('stroke', v ? '#D9381E' : '#d6d3cd'); ci.setAttribute('stroke-width', 10); });
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)); img.style.cssText = 'width:110px;height:110px;display:block'; svg.replaceWith(img);
    });
    return w;
  };
  const opt = { margin: [10, 8, 12, 8], image: { type: 'jpeg', quality: 0.9 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    html2canvas: { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 } };
  const shot = el => html2pdf().set(opt).from(wrap(el)).toCanvas().get('canvas');
  const W = 194, MAXY = 285, MAXH = 272;
  let c = await shot(blocks[0]), pdf = await html2pdf().set(opt).from(c, 'canvas').toPdf().get('pdf'), y = 10 + c.height * W / c.width + 3;
  for (let k = 1; k < blocks.length; k++) {
    onProgress && onProgress(k, blocks.length);
    c = await shot(blocks[k]);
    let w = W, h = c.height * W / c.width;
    if (h > MAXH) { w = W * MAXH / h; h = MAXH; }   // very tall block: shrink to fit one page
    if (y + h > MAXY) { pdf.addPage(); y = 10; }
    pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 8, y, w, h);
    y += h + 3;
  }
  const n = pdf.getNumberOfPages();
  for (let p = 1; p <= n; p++) { pdf.setPage(p); pdf.setFontSize(8); pdf.setTextColor(140); pdf.text(S.test.title + '  ·  page ' + p + ' of ' + n, 105, 291, { align: 'center' }); }
  return pdf;
}
async function downloadPdf() {
  const btn = document.querySelector('.actions .primary'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Preparing PDF…';
  try {
    const pdf = await buildPdf((k, n) => { btn.textContent = 'Preparing PDF… ' + Math.round(k / n * 100) + '%'; });
    pdf.save(S.testId + '-analysis.pdf');
  } catch (e) { alert('Could not create the PDF: ' + e.message); }
  btn.disabled = false; btn.textContent = label;
}
addEventListener('hashchange', route);
(async () => { try { await loadAccount(); } catch { } route(); })();
