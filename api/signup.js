import { route, send, query, readJsonBody } from './_lib/http.js';
import { HttpError } from './_lib/store.js';
import { normUser, validUser, userId, hashPassword, loadUser, saveUser, startSession, isAdminUser } from './_lib/auth.js';

const RULE = 'Username: 3-24 characters, lowercase letters, numbers, dot, dash or underscore';

export default route(['GET', 'POST'], async (req, res) => {
  if (req.method === 'GET') {            // /api/signup?username=abc  -> is it free?
    const u = normUser(query(req).username);
    if (!validUser(u)) return send(res, 200, { available: false, reason: RULE });
    const taken = !!(await loadUser(userId(u)));
    return send(res, 200, { available: !taken, reason: taken ? 'Username is already taken' : '' });
  }
  const b = await readJsonBody(req, 10_000);
  const username = normUser(b.username), password = String(b.password || '');
  if (!validUser(username)) throw new HttpError(400, RULE);
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters');
  // optional: set SIGNUP_CODE on the server to stop strangers creating accounts
  if (process.env.SIGNUP_CODE && String(b.code || '') !== process.env.SIGNUP_CODE) throw new HttpError(403, 'Invalid signup code');
  const uid = userId(username);
  if (await loadUser(uid)) throw new HttpError(409, 'Username is already taken');
  const user = { uid, username, pw: hashPassword(password), createdAt: Date.now() };
  await saveUser(user);
  startSession(res, user);
  send(res, 201, { user: { uid, username, isAdmin: isAdminUser(username) } });
});
