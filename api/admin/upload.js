// Admin-only content management (admin = the username in the ADMIN_EMAIL env var).
//   POST /api/admin/upload?kind=test&exam=snap          body: test JSON  -> saves paper + lists it in the exam
//   POST /api/admin/upload?kind=asset&path=assets/x/q1.png  body: raw image bytes
//   POST /api/admin/upload?kind=exam                    body: exam config JSON -> saves it + lists it on the home page
//   POST /api/admin/upload?kind=hide-test&exam=snap&id=snap-2020-test-1&hidden=1   -> hides (hidden=1) or shows (hidden=0) a paper; nothing is deleted
import { route, send, query, readBody } from '../_lib/http.js';
import { requireAdmin } from '../_lib/auth.js';
import { readContent, writeBuf, writeJSON, HttpError } from '../_lib/store.js';

const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;
const IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const jsonOf = async rel => { const r = await readContent(rel); return r ? JSON.parse(r.buf.toString('utf8')) : null; };
const parse = buf => { try { return JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'File is not valid JSON'); } };

export default route(['POST'], async (req, res) => {
  requireAdmin(req);
  const q = query(req);
  if (q.kind === 'asset') {
    const p = q.path || '', ext = (p.split('.').pop() || '').toLowerCase();
    if (!/^assets\/[a-zA-Z0-9._\-/]+$/.test(p) || p.includes('..') || !IMG[ext]) throw new HttpError(400, 'Path must look like assets/<test-id>/<file>.png');
    const buf = await readBody(req, 4 * 1024 * 1024);
    if (!buf.length) throw new HttpError(400, 'Empty file');
    await writeBuf('content/' + p, buf, IMG[ext]);
    return send(res, 200, { ok: true, path: p });
  }
  if (q.kind === 'test') {
    if (!ID.test(q.exam || '')) throw new HttpError(400, 'Bad exam id');
    const cfg = await jsonOf(`data/${q.exam}/exam.json`);
    if (!cfg) throw new HttpError(404, 'Unknown exam: create it first');
    const t = parse(await readBody(req));
    if (!ID.test(t.id || '') || !t.title || !Array.isArray(t.questions) || !t.questions.length) throw new HttpError(400, 'Test needs id, title and a non-empty questions array');
    const secs = new Set(cfg.sections.map(s => s.id));
    const bad = t.questions.find(x => !x.id || !x.text || !secs.has(x.sectionId));
    if (bad) throw new HttpError(400, `Question "${bad.id || '?'}" is missing id/text or has an unknown sectionId`);
    await writeJSON(`content/data/${q.exam}/tests/${t.id}.json`, t);
    const old = (cfg.tests || []).find(x => x.id === t.id);
    const entry = { id: t.id, title: t.title, year: t.year || null, file: `tests/${t.id}.json` };
    if (old && old.hidden) entry.hidden = true;           // re-uploading a hidden paper keeps it hidden
    cfg.tests = (cfg.tests || []).filter(x => x.id !== t.id).concat(entry);
    await writeJSON(`content/data/${q.exam}/exam.json`, cfg);
    return send(res, 200, { ok: true, test: entry, total: t.questions.length });
  }
  if (q.kind === 'exam') {
    const c = parse(await readBody(req));
    if (!ID.test(c.id || '') || !c.name || !c.durationMinutes || !c.marking || !Array.isArray(c.sections) || !c.sections.length) throw new HttpError(400, 'Exam needs id, name, durationMinutes, marking and sections');
    const prev = await jsonOf(`data/${c.id}/exam.json`);
    c.tests = c.tests && c.tests.length ? c.tests : (prev?.tests || []);
    await writeJSON(`content/data/${c.id}/exam.json`, c);
    const reg = (await jsonOf('data/exams.json')) || [];
    if (!reg.find(e => e.id === c.id)) reg.push({ id: c.id, name: c.name, path: `${c.id}/exam.json` });
    await writeJSON('content/data/exams.json', reg);
    return send(res, 200, { ok: true, exam: c.id });
  }
  if (q.kind === 'hide-test') {
    if (!ID.test(q.exam || '') || !ID.test(q.id || '')) throw new HttpError(400, 'Bad id');
    const cfg = await jsonOf(`data/${q.exam}/exam.json`);
    const t = cfg && (cfg.tests || []).find(x => x.id === q.id);
    if (!t) throw new HttpError(404, 'Unknown paper');
    if (q.hidden === '1') t.hidden = true; else delete t.hidden;
    await writeJSON(`content/data/${q.exam}/exam.json`, cfg);
    return send(res, 200, { ok: true, hidden: !!t.hidden });
  }
  throw new HttpError(400, 'Unknown kind');
});
