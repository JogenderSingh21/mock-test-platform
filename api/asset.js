// GET /api/asset?path=assets/snap-2020-test-1/q44.png  -> a figure image (signed-in users only)
import { route, query } from './_lib/http.js';
import { requireUser } from './_lib/auth.js';
import { readContent, HttpError } from './_lib/store.js';

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };

export default route(['GET'], async (req, res) => {
  requireUser(req);
  const p = query(req).path || '';
  const ext = (p.split('.').pop() || '').toLowerCase();
  if (!/^assets\/[a-zA-Z0-9._\-/]+$/.test(p) || !TYPES[ext]) throw new HttpError(400, 'Bad path');
  const r = await readContent(p);
  if (!r) throw new HttpError(404, 'Not found');
  res.statusCode = 200;
  res.setHeader('Content-Type', TYPES[ext]);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  if (ext === 'svg') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  res.end(r.buf);
});
