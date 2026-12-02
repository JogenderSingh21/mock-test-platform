// Accounts: name + email + password. Users live in Blob (users/<id>.json); sessions are signed cookies.
import crypto from 'node:crypto';
import { readJSON, writeJSON, HttpError } from './store.js';

const DAYS = 30;
const secret = () => {
  const s = process.env.SESSION_SECRET || (process.env.VERCEL ? '' : 'dev-only-secret-change-me');
  if (!s) throw new HttpError(500, 'SESSION_SECRET is not set on the server');
  return s;
};
const b64 = b => Buffer.from(b).toString('base64url');
const hmac = data => crypto.createHmac('sha256', secret()).update(data).digest('base64url');

export const normEmail = e => String(e || '').trim().toLowerCase();
export const userId = email => crypto.createHash('sha256').update(normEmail(email)).digest('hex').slice(0, 32);
export const isAdminEmail = email => !!process.env.ADMIN_EMAIL && normEmail(process.env.ADMIN_EMAIL) === normEmail(email);

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
export function checkPassword(pw, stored) {
  const [alg, salt, hash] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const a = Buffer.from(hash, 'hex'), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const loadUser = uid => readJSON(`users/${uid}.json`);
export const saveUser = u => writeJSON(`users/${u.uid}.json`, u);

const cookieFlags = () => `; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${process.env.VERCEL ? '; Secure' : ''}`;
export function startSession(res, user) {
  const payload = b64(JSON.stringify({ uid: user.uid, name: user.name, email: user.email, exp: Date.now() + DAYS * 86400000 }));
  res.setHeader('Set-Cookie', `sid=${payload}.${hmac(payload)}${cookieFlags()}`);
}
export function endSession(res) {
  res.setHeader('Set-Cookie', `sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.VERCEL ? '; Secure' : ''}`);
}

export function getSession(req) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const good = hmac(payload);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return s.exp > Date.now() ? { ...s, isAdmin: isAdminEmail(s.email) } : null;
  } catch { return null; }
}
export function requireUser(req) {
  const s = getSession(req);
  if (!s) throw new HttpError(401, 'Please sign in');
  return s;
}
export function requireAdmin(req) {
  const s = requireUser(req);
  if (!s.isAdmin) throw new HttpError(403, 'Admin only');
  return s;
}
