// GET /api/content?path=data/snap/exam.json  -> a paper / exam config (signed-in users only)
import { route, send, query } from './_lib/http.js';
import { requireUser } from './_lib/auth.js';
import { readContent, HttpError } from './_lib/store.js';

export default route(['GET'], async (req, res) => {
  requireUser(req);
  const p = query(req).path || '';
  if (!/^data\/[a-zA-Z0-9._\-/]+\.json$/.test(p)) throw new HttpError(400, 'Bad path');
  const r = await readContent(p);
  if (!r) throw new HttpError(404, 'Not found');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.end(r.buf);
});
