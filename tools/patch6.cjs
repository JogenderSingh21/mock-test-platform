const fs = require('fs');
let s = fs.readFileSync('public/app.js', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 70)); s = s.replace(a, b); };

// 1. data + images now come from the API
rep("const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' -> ' + r.status); return r.json(); });",
`class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }
async function api(path, { method = 'GET', body, keepalive } = {}) {
  const r = await fetch('/api/' + path, { method, credentials: 'same-origin', keepalive, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d.error || r.statusText, r.status);
  return d;
}
const getJSON = p => api('content?path=' + encodeURIComponent(p));`);
rep("const imgs = a => (a || []).map(u => `<img src=\"${esc(u)}\" class=\"fig\" alt=\"figure\">`).join('');",
    "const imgs = a => (a || []).map(u => `<img src=\"/api/asset?path=${encodeURIComponent(u)}\" class=\"fig\" alt=\"figure\">`).join('');");

// 2. replace localStorage keys/prune/read with the account state module
const a = s.indexOf('const KEY = (e, t)'), b = s.indexOf('async function route()');
s = s.slice(0, a) + `const secName = (cfg, id) => (cfg.sections.find(s => s.id === id) || { name: id }).name;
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
  box.innerHTML = \`<span class="uname" title="\${esc(user.email)}">\${esc(user.name)}</span>\${user.isAdmin ? '<a class="btn small" href="admin.html">Admin</a>' : ''}<button class="btn small ghost" onclick="logout()">Sign out</button>\`;
  return true;
}
async function logout() {
  await flush();
  await api('logout', { method: 'POST' }).catch(() => { });
  USER = null; STATE = { progress: {}, results: {} }; $('#user').innerHTML = ''; location.hash = '#/'; showAuth('login');
}
function showAuth(mode = 'login', msg = '') {
  const su = mode === 'signup';
  clearInterval(tick); timerEl.textContent = ''; timerEl.className = '';
  app.innerHTML = \`<div class="auth card"><div class="logo big-logo">M</div><h1>\${su ? 'Create your account' : 'Welcome back'}</h1>
    <p class="muted">\${su ? 'Your progress and results are saved to your account.' : 'Sign in to continue your practice.'}</p>
    <form id="authForm" onsubmit="return submitAuth(event, '\${mode}')">
      \${su ? '<label>Name<input name="name" autocomplete="name" required maxlength="60"></label>' : ''}
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Password<input name="password" type="password" autocomplete="\${su ? 'new-password' : 'current-password'}" required minlength="\${su ? 8 : 1}"></label>
      \${su ? '<label>Signup code <small class="muted">(only if you were given one)</small><input name="code" autocomplete="off"></label>' : ''}
      <div class="err" id="authErr">\${esc(msg)}</div>
      <button class="btn primary block" id="authBtn">\${su ? 'Create account' : 'Sign in'}</button></form>
    <p class="muted center">\${su ? 'Already have an account?' : 'New here?'} <a href="#" onclick="showAuth('\${su ? 'login' : 'signup'}');return false">\${su ? 'Sign in' : 'Create an account'}</a></p></div>\`;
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

` + s.slice(b);

// 3. route(): show the sign-in page when the session is missing
rep("  } catch (e) { app.innerHTML = `<div class=\"notice\">Something went wrong: ${esc(e.message)}</div>`; }\n  scrollTo(0, 0);",
    "  } catch (e) {\n    if (e.status === 401) { USER = null; $('#user').innerHTML = ''; showAuth('login', 'Please sign in to continue.'); }\n    else app.innerHTML = `<div class=\"notice\">Something went wrong: ${esc(e.message)}</div>`;\n  }\n  scrollTo(0, 0);");
rep("  const [, examId, testId] = location.hash.split('/');\n  try {", "  const [, examId, testId] = location.hash.split('/');\n  if (!USER) return showAuth('login');\n  try {");

// 4. loadExam path handling + viewTests
rep("const reg = await getJSON('data/exams.json'), e = reg.find(x => x.id === id);", "const reg = await getJSON('data/exams.json'), e = reg.find(x => x.id === id);");
rep("<p class=\"muted small\">Your progress and results are saved in this browser for 30 days.</p>", "<p class=\"muted small\">Your progress and results are saved to your account.</p>");
rep("const prog = read(KEY(id, t.id)), res = read(RKEY(id, t.id)), ai", "const prog = getProg(id, t.id), res = getRes(id, t.id), ai");

// 5. startTest
rep("const result = read(RKEY(examId, testId));", "const result = getRes(examId, testId);");
rep("S = { examId, testId, key: KEY(examId, testId), cfg, test, qs, sets, ans: result.ans || {}", "S = { examId, testId, cfg, test, qs, sets, ans: result.ans || {}");
rep("const saved = read(KEY(examId, testId));", "const saved = getProg(examId, testId);");
rep("S = { examId, testId, key: KEY(examId, testId), endAt,", "S = { examId, testId, endAt,");
rep("function save() { if (S && S.key && !S.done) localStorage.setItem(S.key, JSON.stringify({ at: Date.now(), endAt: S.endAt, cur: S.cur, ans: S.ans, mark: S.mark })); }",
    "function save() { if (S && !S.done) setProg(S.examId, S.testId, { endAt: S.endAt, cur: S.cur, ans: S.ans, mark: S.mark }); }");

// 6. submit / retake
rep("clearInterval(tick); S.done = true; localStorage.removeItem(S.key);", "clearInterval(tick); S.done = true;");
rep("localStorage.setItem(RKEY(S.examId, S.testId), JSON.stringify({ ans: S.ans, mark: S.mark, when: Date.now(), summary: `${+R.total.toFixed(2)}/${R.max}` }));",
    "delProg(S.examId, S.testId);\n  setRes(S.examId, S.testId, { ans: S.ans, mark: S.mark, summary: `${+R.total.toFixed(2)}/${R.max}` });");
rep("localStorage.removeItem(RKEY(S.examId, S.testId)); localStorage.removeItem(S.key); route();", "delProg(S.examId, S.testId); delRes(S.examId, S.testId); route();");

// 7. boot
rep("addEventListener('hashchange', route); route();", "addEventListener('hashchange', route);\n(async () => { try { await loadAccount(); } catch { } route(); })();");
fs.writeFileSync('public/app.js', s);
new Function(s);
console.log('ok');
