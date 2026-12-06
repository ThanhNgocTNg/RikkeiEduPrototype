'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-test-'));
const { server } = require('../server/server.js');

let base;
test.before(() => new Promise((r) => server.listen(0, '127.0.0.1', () => { base = 'http://127.0.0.1:' + server.address().port; r(); })));
test.after(() => { server.close(); fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }); });

async function login(email) {
  const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Rikkei@2026' }) });
  assert.strictEqual(r.status, 200);
  return r.headers.get('set-cookie').split(';')[0];
}
const call = (cookie, type, payload) => fetch(base + '/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ type, payload }) });

test('chưa đăng nhập thì không lấy được dữ liệu', async () => {
  assert.strictEqual((await fetch(base + '/api/state')).status, 401);
});

test('sai mật khẩu bị từ chối', async () => {
  const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@rikkei.edu.vn', password: 'sai' }) });
  assert.strictEqual(r.status, 401);
});

test('tư vấn viên chỉ nhận dữ liệu của mình và bị chặn thao tác ngoài quyền', async () => {
  const ck = await login('mai.tt@rikkei.edu.vn');
  const { state, me } = await (await fetch(base + '/api/state', { headers: { Cookie: ck } })).json();
  assert.strictEqual(me.email, 'mai.tt@rikkei.edu.vn');
  assert.ok(state.enrollments.every((e) => e.consultants.some((c) => c.empId === 'e2')));
  assert.strictEqual(state.policies.length, 0);
  assert.ok(state.users.every((u) => !('passwordHash' in u)));
  assert.strictEqual((await call(ck, 'receipt', { id: 'en1', amount: 1000 })).status, 403);
  assert.strictEqual((await call(ck, 'comApprove', { month: '2026-11', approve: true })).status, 403);
});

test('kế toán viên thu tiền → công nợ giảm, có nhật ký', async () => {
  const ck = await login('oanh.k@rikkei.edu.vn');
  const r = await call(ck, 'receipt', { id: 'en7', amount: 10800000, date: '2026-12-01', method: 'Tiền mặt' });
  assert.strictEqual(r.status, 200);
  const body = await r.json();
  assert.ok(body.state.receipts.some((x) => x.enrollmentId === 'en7' && x.amount === 10800000));
  const admin = await login('admin@rikkei.edu.vn');
  const s = await (await fetch(base + '/api/state', { headers: { Cookie: admin } })).json();
  assert.ok(s.state.audit.some((a) => a.u === 'Kim Oanh' && a.text.startsWith('Thu 10.800.000')));
});

test('dữ liệu sai không làm hỏng trạng thái', async () => {
  const ck = await login('oanh.k@rikkei.edu.vn');
  const r = await call(ck, 'receipt', { id: 'en7', amount: -5 });
  assert.strictEqual(r.status, 400);
});

test('trưởng khối chỉ phân hạng khối của mình', async () => {
  const ck = await login('bao.tq@rikkei.edu.vn');
  assert.strictEqual((await call(ck, 'rankSet', { month: '2026-11', empId: 'e5', field: 'kpi', value: 90 })).status, 200);
  assert.strictEqual((await call(ck, 'rankSet', { month: '2026-11', empId: 'e6', field: 'kpi', value: 90 })).status, 403);
  assert.strictEqual((await call(ck, 'rankLock', { month: '2026-11', lock: true })).status, 403);
});

test('cơ chế lương: HCNS soạn nháp, chỉ BGĐ kích hoạt', async () => {
  const hc = await login('ha.dt@rikkei.edu.vn');
  assert.strictEqual((await call(hc, 'polClone', { fromId: 'v2025.11', id: 'vTest' })).status, 200);
  assert.strictEqual((await call(hc, 'polSet', { polId: 'vTest', block: 'kd', field: 'rank', key: 'L3', value: 8500000 })).status, 200);
  assert.strictEqual((await call(hc, 'polActivate', { polId: 'vTest', from: '2027-01' })).status, 403);
  const bgd = await login('bgd@rikkei.edu.vn');
  assert.strictEqual((await call(bgd, 'polActivate', { polId: 'vTest', from: '2027-01' })).status, 200);
  assert.strictEqual((await call(hc, 'polSet', { polId: 'vTest', block: 'kd', field: 'rank', key: 'L3', value: 1 })).status, 400);
});
