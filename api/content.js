// GET /api/content?path=data/snap/exam.json  -> a paper / exam config (signed-in users only)
// Papers marked "hidden": true in their exam's tests list are invisible to normal users.
// The admin page passes &all=1 to see them too.
import { route, query } from './_lib/http.js';
import { requireUser } from './_lib/auth.js';
import { readContent, HttpError } from './_lib/store.js';

const asJSON = r => JSON.parse(r.buf.toString('utf8'));

export default route(['GET'], async (req, res) => {
  const user = requireUser(req), q = query(req), p = q.path || '';
  if (!/^data\/[a-zA-Z0-9._\-/]+\.json$/.test(p)) throw new HttpError(400, 'Bad path');
  const seeAll = user.isAdmin && q.all === '1';
  const r = await readContent(p);
  if (!r) throw new HttpError(404, 'Not found');
  let body = r.buf;

  const exam = /^data\/([a-z0-9-]+)\/exam\.json$/.exec(p);
  const paper = /^data\/([a-z0-9-]+)\/(tests\/[a-zA-Z0-9._\-]+\.json)$/.exec(p);
  if (exam && !seeAll) {                       // hide papers from the list
    const cfg = asJSON(r);
    cfg.tests = (cfg.tests || []).filter(t => !t.hidden);
    body = Buffer.from(JSON.stringify(cfg));
  } else if (paper && !seeAll) {               // and block direct access to a hidden paper
    const cfgRes = await readContent(`data/${paper[1]}/exam.json`);
    const entry = cfgRes && (asJSON(cfgRes).tests || []).find(t => t.file === paper[2]);
    if (entry && entry.hidden) throw new HttpError(404, 'Not found');
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=30');
  res.end(body);
});
