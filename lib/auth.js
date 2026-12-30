'use strict';
const crypto = require('crypto');
const store = require('./store');

const SESSION_DAYS = 7;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return 'scrypt$' + salt.toString('hex') + '$' + h.toString('hex');
}
function verifyPassword(pw, stored) {
  try {
    const [, saltHex, hashHex] = stored.split('$');
    const h = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    return crypto.timingSafeEqual(h, Buffer.from(hashHex, 'hex'));
  } catch (e) { return false; }
}
function createSession(userId, meta = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  store.insert('sessions', { tokenHash: sha(token), userId, expires: Date.now() + SESSION_DAYS * 864e5, ...meta });
  return token;
}
function userFromToken(token) {
  if (!token) return null;
  const h = sha(token), s = store.find('sessions', (x) => x.tokenHash === h);
  if (!s) return null;
  if (s.expires < Date.now()) { store.remove('sessions', s.id); return null; }
  const u = store.get('users', s.userId);
  return u && u.status === 'active' ? u : null;
}
function destroySession(token) { if (token) { const h = sha(token); store.removeWhere('sessions', (x) => x.tokenHash === h); } }
function parseCookies(req) {
  const out = {}; (req.headers.cookie || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
// very small in-memory rate limiter
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(key, arr); return arr.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

const strongEnough = (pw) => typeof pw === 'string' && pw.length >= 10 && /[a-z]/i.test(pw) && /\d/.test(pw);
module.exports = { hashPassword, verifyPassword, createSession, userFromToken, destroySession, parseCookies, limited, strongEnough, SESSION_DAYS };
