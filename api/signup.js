import { route, send, readJsonBody } from './_lib/http.js';
import { HttpError } from './_lib/store.js';
import { normEmail, userId, hashPassword, loadUser, saveUser, startSession, isAdminEmail } from './_lib/auth.js';

export default route(['POST'], async (req, res) => {
  const b = await readJsonBody(req, 10_000);
  const name = String(b.name || '').trim(), email = normEmail(b.email), password = String(b.password || '');
  if (name.length < 1 || name.length > 60) throw new HttpError(400, 'Please enter your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) throw new HttpError(400, 'Please enter a valid email');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters');
  // optional: set SIGNUP_CODE on the server to stop strangers creating accounts
  if (process.env.SIGNUP_CODE && String(b.code || '') !== process.env.SIGNUP_CODE) throw new HttpError(403, 'Invalid signup code');
  const uid = userId(email);
  if (await loadUser(uid)) throw new HttpError(409, 'An account with this email already exists');
  const user = { uid, name, email, pw: hashPassword(password), createdAt: Date.now() };
  await saveUser(user);
  startSession(res, user);
  send(res, 201, { user: { uid, name, email, isAdmin: isAdminEmail(email) } });
});
