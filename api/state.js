// Per-user progress + results, one small JSON blob per user (state/<uid>.json).
//   GET  -> { progress: {...}, results: {...} }
//   POST -> merge what the browser has, newest entry wins per key, returns the merged state
// Blob writes are "advanced operations" (2,000/month on Hobby), so the browser syncs sparingly.
import { route, send, readJsonBody } from './_lib/http.js';
import { requireUser } from './_lib/auth.js';
import { readJSON, writeJSON } from './_lib/store.js';

const KEEP_MS = 30 * 24 * 3600 * 1000;
const stamp = x => (x && (x.when || x.at)) || 0;
const empty = () => ({ progress: {}, results: {} });

function clean(o) {                 // accept only { "exam:test": { ... } } objects
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (/^[\w-]{1,60}:[\w-]{1,80}$/.test(k) && v && typeof v === 'object') out[k] = v;
  return out;
}
export function merge(cur, inc) {
  for (const sec of ['progress', 'results']) {
    const a = cur[sec] || (cur[sec] = {}), b = clean(inc[sec]);
    for (const [k, v] of Object.entries(b)) if (!a[k] || stamp(v) >= stamp(a[k])) a[k] = v;
    for (const [k, v] of Object.entries(a)) {   // drop stale progress and old tombstones
      const old = Date.now() - stamp(v) > KEEP_MS;
      if ((sec === 'progress' && old) || (v.deleted && old)) delete a[k];
    }
  }
  return cur;
}

export default route(['GET', 'POST'], async (req, res) => {
  const u = requireUser(req), path = `state/${u.uid}.json`;
  const cur = (await readJSON(path)) || empty();
  if (req.method === 'GET') return send(res, 200, { progress: cur.progress || {}, results: cur.results || {} });
  const body = await readJsonBody(req, 1024 * 1024);
  const merged = merge(cur, body);
  await writeJSON(path, merged);
  send(res, 200, merged);
});
