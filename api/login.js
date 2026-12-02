import { route, send, readJsonBody } from './_lib/http.js';
import { HttpError } from './_lib/store.js';
import { normUser, userId, checkPassword, loadUser, startSession, isAdminUser } from './_lib/auth.js';

export default route(['POST'], async (req, res) => {
  const b = await readJsonBody(req, 10_000);
  const username = normUser(b.username), password = String(b.password || '');
  const user = username && password ? await loadUser(userId(username)) : null;
  // same message for "no such user" and "wrong password"
  if (!user || !checkPassword(password, user.pw)) throw new HttpError(401, 'Wrong username or password');
  startSession(res, user);
  send(res, 200, { user: { uid: user.uid, username: user.username, isAdmin: isAdminUser(user.username) } });
});
