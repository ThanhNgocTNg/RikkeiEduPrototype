'use strict';
// Mật khẩu băm bằng scrypt (có sẵn trong Node), phiên đăng nhập bằng cookie HttpOnly.
const crypto = require('crypto');

const SESSION_HOURS = 12;
const sessions = new Map(); // token -> { userId, exp }

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return 'scrypt$' + salt + '$' + hash;
}

function verifyPassword(pw, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [algo, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(String(pw), salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId, exp: Date.now() + SESSION_HOURS * 3600e3 });
  return token;
}

function getSession(token) {
  const s = token && sessions.get(token);
  if (!s) return null;
  if (s.exp < Date.now()) { sessions.delete(token); return null; }
  return s;
}

function destroySession(token) { sessions.delete(token); }
function destroyUserSessions(userId) { for (const [k, v] of sessions) if (v.userId === userId) sessions.delete(k); }

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

module.exports = { hashPassword, verifyPassword, createSession, getSession, destroySession, destroyUserSessions, parseCookies, SESSION_HOURS };
