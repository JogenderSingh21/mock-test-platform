import { route, send } from './_lib/http.js';
import { getSession } from './_lib/auth.js';

export default route(['GET'], async (req, res) => {
  const s = getSession(req);
  send(res, 200, { user: s ? { uid: s.uid, username: s.username, isAdmin: s.isAdmin } : null });
});
