import { route, send, readJsonBody } from './_lib/http.js';
import { HttpError } from './_lib/store.js';
import { normEmail, userId, checkPassword, loadUser, startSession, isAdminEmail } from './_lib/auth.js';

export default route(['POST'], async (req, res) => {
  const b = await readJsonBody(req, 10_000);
  const email = normEmail(b.email), password = String(b.password || '');
  const user = email && password ? await loadUser(userId(email)) : null;
  // same message for "no such user" and "wrong password"
  if (!user || !checkPassword(password, user.pw)) throw new HttpError(401, 'Wrong email or password');
  startSession(res, user);
  send(res, 200, { user: { uid: user.uid, name: user.name, email: user.email, isAdmin: isAdminEmail(user.email) } });
});
