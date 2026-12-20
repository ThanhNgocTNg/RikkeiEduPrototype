'use strict';
// Máy chủ web: chỉ dùng thư viện có sẵn của Node.js (không cần npm install).
// Chạy:  node server/server.js   (hoặc npm start)  → mở http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');
const D = require('../shared/domain.js');
const store = require('./store.js');
const auth = require('./auth.js');
const { run, HttpError } = require('./actions.js');
const connectors = require('./connectors.js');
const { viewFor, publicUser } = require('./view.js');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const DEMO_PASSWORD = 'Rikkei@2026';
const COOKIE = 'rk_sid';

/* ---------- dữ liệu ---------- */
let S = store.load();
if (!S) {
  S = D.seed();
  S.settings.demoMode = true;
  S.users.forEach((u) => { u.passwordHash = auth.hashPassword(DEMO_PASSWORD); u.mustChangePassword = false; });
  store.save(S);
  console.log('Đã tạo dữ liệu mẫu tại ' + store.DB_FILE + ' · mật khẩu demo: ' + DEMO_PASSWORD);
}
if (!S.audit) S.audit = [];
// Nâng cấp dữ liệu cũ (trước v0.4.0): thêm phân hệ kế toán, thời lượng khóa học, quyền kế toán.
(function migrate() {
  let changed = false;
  if (S.roles.admin) { const all = D.allPerms(); if (all.some((k) => !S.roles.admin.perms.includes(k))) { S.roles.admin.perms = all; changed = true; } }
  if (S.settings && S.settings.brand === '#D7192D') { S.settings.brand = '#0E7C66'; changed = true; } // v0.5.2: bỏ màu đỏ
  if (!S.acct) {
    const fresh = D.seedAuth({}).roles;
    ['bgd', 'ktt', 'kt'].forEach((r) => { if (S.roles[r]) fresh[r].perms.filter((k) => k.startsWith('kt.')).forEach((k) => { if (!S.roles[r].perms.includes(k)) S.roles[r].perms.push(k); }); });
    const months = { p1: 6, p2: 9, p3: 6, p4: 4, p5: 5, p6: 3 };
    S.programs.forEach((p) => { if (!p.months) p.months = months[p.id] || 6; });
    D.seedAcct(S); changed = true;
    console.log('Đã nâng cấp dữ liệu: thêm phân hệ Tài chính – Kế toán (v0.4.0).');
  }
  if (!S.hc) { // v0.7.0: phân hệ Hành chính + hệ đào tạo
    const fresh = D.seedAuth({});
    Object.keys(fresh.roles).forEach((r) => { if (!S.roles[r]) { S.roles[r] = fresh.roles[r]; return; } fresh.roles[r].perms.filter((k) => k.startsWith('hc.') || k === 'ct.edit').forEach((k) => { if (!S.roles[r].perms.includes(k)) S.roles[r].perms.push(k); }); });
    S.programs.forEach((p) => { const sp = D.PROGRAMS_SEED.find((x) => x.id === p.id); if (sp) Object.keys(sp).forEach((k) => { if (p[k] === undefined || k === 'he' || k === 'group' || k === 'name') p[k] = sp[k]; }); else if (!p.he) p.he = p.type === 'Dài hạn' ? 'dh' : 'nh'; });
    D.PROGRAMS_SEED.forEach((sp) => { if (!S.programs.some((p) => p.id === sp.id)) S.programs.push(Object.assign({}, sp)); });
    if (S.acct) { ['ncc4', 'ncc5', 'ncc6', 'ncc7', 'ncc8', 'ncc9', 'ncc10'].forEach((id) => { const x = D.seed().acct.suppliers.find((s) => s.id === id); if (x && !S.acct.suppliers.some((s) => s.id === id)) S.acct.suppliers.push(x); }); }
    D.seedHC(S);
    if (S.acct) { const O = D.hcOpening(S, S.acct.start); let tot = 0; Object.keys(O).forEach((k) => { S.acct.opening[k] = (S.acct.opening[k] || 0) + O[k]; tot += O[k]; }); S.acct.opening['4111'] = (S.acct.opening['4111'] || 0) - tot; S.hc.assets.forEach((a) => { if (a.buyDate >= S.acct.start) a.inBooks = false; }); }
    changed = true; console.log('Đã nâng cấp dữ liệu: thêm phân hệ Hành chính, hệ đào tạo dài hạn / ngắn hạn (v0.7.0).');
  }
  if (D.migrateRoles(S)) { changed = true; console.log('Đã nâng cấp phân quyền: trưởng phòng chỉ thấy chức năng phòng mình (v0.10.0).'); }
  if (D.ensureCatalog(S)) {
    ['admin', 'ktt', 'kt'].forEach((r) => { if (S.roles[r] && !S.roles[r].perms.includes('hv.import')) S.roles[r].perms.push('hv.import'); });
    changed = true; console.log('Đã nâng cấp dữ liệu: danh mục hệ đào tạo tùy chỉnh, kết nối dữ liệu học viên (v0.8.0).');
  }
  if (changed) store.save(S);
})();

/* ---------- tiện ích HTTP ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, SEC, headers || {}));
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Dữ liệu gửi lên quá lớn.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new HttpError(400, 'JSON không hợp lệ.')); } });
    req.on('error', reject);
  });
}
function currentUser(req) {
  const tok = auth.parseCookies(req.headers.cookie)[COOKIE];
  const s = auth.getSession(tok); if (!s) return null;
  const u = S.users.find((x) => x.id === s.userId && x.active);
  return u ? { user: u, token: tok } : null;
}
function serveStatic(req, res, urlPath) {
  let file;
  if (urlPath === '/shared/domain.js') file = path.join(ROOT, 'shared', 'domain.js');
  else file = path.join(PUBLIC, urlPath === '/' ? 'index.html' : decodeURIComponent(urlPath));
  if (!file.startsWith(PUBLIC) && !file.startsWith(path.join(ROOT, 'shared'))) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) {
      if (!path.extname(urlPath)) return serveStatic(req, res, '/'); // SPA
      return send(res, 404, { error: 'Không tìm thấy' });
    }
    send(res, 200, buf, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  });
}
function meta() {
  const m = { app: VERSION.app, version: VERSION.version, stage: VERSION.stage, stageDetail: VERSION.stageDetail };
  if (S.settings.demoMode) m.demo = { password: DEMO_PASSWORD, accounts: S.users.filter((u) => u.active).map((u) => ({ email: u.email, name: u.name, roles: u.roles.map((r) => (S.roles[r] || {}).name || r) })) };
  return m;
}

/* ---------- định tuyến ---------- */
async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  if (!p.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
    return serveStatic(req, res, p);
  }
  if (req.method === 'POST' && !String(req.headers['content-type'] || '').includes('application/json')) throw new HttpError(415, 'Cần gửi JSON.');

  if (p === '/api/meta' && req.method === 'GET') return send(res, 200, meta());

  if (p === '/api/login' && req.method === 'POST') {
    const b = await readJson(req, 10e3);
    const u = S.users.find((x) => x.email.toLowerCase() === String(b.email || '').trim().toLowerCase());
    if (!u || !u.active || !auth.verifyPassword(b.password, u.passwordHash)) { await new Promise((r) => setTimeout(r, 400)); throw new HttpError(401, 'Email hoặc mật khẩu không đúng.'); }
    const tok = auth.createSession(u.id);
    S.audit.unshift({ t: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), u: u.name, text: 'Đăng nhập' }); store.save(S);
    return send(res, 200, { ok: true }, { 'Set-Cookie': COOKIE + '=' + tok + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + auth.SESSION_HOURS * 3600 });
  }

  const cu = currentUser(req);
  if (!cu) throw new HttpError(401, 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại.');
  const me = cu.user;

  if (p === '/api/logout' && req.method === 'POST') {
    auth.destroySession(cu.token);
    return send(res, 200, { ok: true }, { 'Set-Cookie': COOKIE + '=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
  }
  if (p === '/api/state' && req.method === 'GET') return send(res, 200, { me: publicUser(me), state: viewFor(S, me) });

  if (p === '/api/action' && req.method === 'POST') {
    const b = await readJson(req, 20e6);
    const draft = JSON.parse(JSON.stringify(S)); // chạy trên bản nháp: lỗi giữa chừng không làm hỏng dữ liệu
    const meDraft = draft.users.find((u) => u.id === me.id);
    const r = run(draft, meDraft, String(b.type || ''), b.payload);
    S = draft; store.save(S);
    const me2 = S.users.find((u) => u.id === me.id);
    return send(res, 200, Object.assign({ ok: true }, r, { me: publicUser(me2), state: viewFor(S, me2) }));
  }
  if (p === '/api/connector/pull' && req.method === 'POST') {
    // Lấy dữ liệu từ LMS / Lark Base, trả về để người dùng xem trước. Chưa ghi gì vào dữ liệu.
    if (!D.userPerms(S, me)['hv.import']) throw new HttpError(403, 'Bạn không có quyền nhập học viên.');
    const b = await readJson(req, 10e3); D.ensureCatalog(S);
    const src = S.integrations.sources.find((x) => x.id === b.sourceId); if (!src) throw new HttpError(400, 'Không tìm thấy nguồn dữ liệu.');
    let raw; try { raw = await connectors.pull(S, src); } catch (e) { throw new HttpError(e.status || 502, e.message); }
    return send(res, 200, { sourceId: src.id, demo: !!src.demo, rows: D.normalizeRows(src.map, raw).slice(0, 2000), total: raw.length, fields: raw.length ? Object.keys(raw[0]) : [] });
  }
  if (p === '/api/export' && req.method === 'GET') {
    if (!D.userPerms(S, me)['sys.data']) throw new HttpError(403, 'Bạn không có quyền xuất dữ liệu.');
    const copy = JSON.parse(JSON.stringify(S)); copy.users.forEach((u) => { delete u.passwordHash; });
    return send(res, 200, JSON.stringify(copy, null, 1), { 'Content-Disposition': 'attachment; filename="rikkei-du-lieu.json"' });
  }
  throw new HttpError(404, 'API không tồn tại.');
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    send(res, status, { error: status === 500 ? 'Lỗi máy chủ.' : e.message });
  });
});

if (require.main === module) {
  server.listen(PORT, HOST, () => console.log(VERSION.app + ' v' + VERSION.version + ' (' + VERSION.stage + ') đang chạy: http://' + (HOST === '0.0.0.0' ? 'localhost' : HOST) + ':' + PORT));
}
module.exports = { server };
