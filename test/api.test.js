'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-test-'));
const { server } = require('../server/server.js');
const D = require('../shared/domain.js');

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

test('kế toán: kế toán viên lập phiếu chi chưa ghi sổ, kế toán trưởng ghi sổ', async () => {
  const kt = await login('oanh.k@rikkei.edu.vn');
  let r = await call(kt, 'ktVoucherSave', { type: 'PC', date: '2026-12-02', reason: 'Tạm ứng cho nhân viên', partner: 'nv:e7', l0_acc: '141', l0_amt: 3000000, post: true });
  assert.strictEqual(r.status, 200);
  const body = await r.json();
  const v = body.state.acct.vouchers.find((x) => x.id === body.vid);
  assert.strictEqual(v.posted, false, 'kế toán viên không có quyền ghi sổ');
  assert.deepStrictEqual([v.lines[0].dr, v.lines[0].cr], ['141', '1111']);
  assert.strictEqual((await call(kt, 'ktPost', { id: v.id, post: true })).status, 403);
  const ktt = await login('long.nv@rikkei.edu.vn');
  assert.strictEqual((await call(ktt, 'ktPost', { id: v.id, post: true })).status, 200);
});

test('kế toán: thiếu đối tượng, quỹ âm, kỳ đã khóa đều bị chặn', async () => {
  const ktt = await login('long.nv@rikkei.edu.vn');
  assert.strictEqual((await call(ktt, 'ktVoucherSave', { type: 'PC', date: '2026-12-02', reason: 'Trả tiền nhà cung cấp', l0_acc: '331', l0_amt: 1000 })).status, 400);
  assert.strictEqual((await call(ktt, 'ktVoucherSave', { type: 'PC', date: '2026-12-02', reason: 'Chi khác', l0_acc: '6428', l0_amt: 9e9, post: true })).status, 400);
  assert.strictEqual((await call(ktt, 'ktVoucherSave', { type: 'PC', date: '2026-08-02', reason: 'Chi khác', l0_acc: '6428', l0_amt: 1000 })).status, 400);
  const kt = await login('oanh.k@rikkei.edu.vn');
  assert.strictEqual((await call(kt, 'receipt', { id: 'en7', amount: 1000, date: '2026-09-15' })).status, 400);
});

test('kế toán: cuối kỳ phân bổ, kết chuyển rồi khóa sổ; sổ luôn cân', async () => {
  const ktt = await login('long.nv@rikkei.edu.vn');
  const pending = (await (await fetch(base + '/api/state', { headers: { Cookie: ktt } })).json()).state.acct.vouchers.filter((v) => !v.posted && v.date <= '2026-11-30');
  for (const v of pending) assert.strictEqual((await call(ktt, 'ktPost', { id: v.id, post: true })).status, 200);
  assert.strictEqual((await call(ktt, 'ktRun', { kind: 'alloc', month: '2026-11' })).status, 200);
  assert.strictEqual((await call(ktt, 'ktLock', { month: '2026-11', lock: true })).status, 400, 'chưa kết chuyển thì chưa khóa được');
  assert.strictEqual((await call(ktt, 'ktRun', { kind: 'close', month: '2026-11' })).status, 200);
  const r = await call(ktt, 'ktLock', { month: '2026-11', lock: true });
  assert.strictEqual(r.status, 200);
  const S = (await r.json()).state;
  assert.strictEqual(S.acct.lockedTo, '2026-11');
  const D = require('../shared/domain.js');
  const B = D.balances(S, '2026-01-01', '2026-11-30');
  let dr = 0, cr = 0;
  S.acct.accounts.filter((a) => D.isLeaf(S, a.no)).forEach((a) => { const c = B[a.no].close; if (c > 0) dr += c; else cr -= c; });
  assert.strictEqual(dr, cr);
  assert.strictEqual(B['911'].close, 0);
  const bgd = await login('bgd@rikkei.edu.vn');
  assert.strictEqual((await call(bgd, 'ktVoucherSave', { type: 'NVK', date: '2026-12-02', l0_dr: '6428', l0_cr: '3388', l0_amt: 1000 })).status, 403);
});

test('tư vấn viên không nhận dữ liệu kế toán', async () => {
  const ck = await login('mai.tt@rikkei.edu.vn');
  const { state } = await (await fetch(base + '/api/state', { headers: { Cookie: ck } })).json();
  assert.strictEqual(state.acct, undefined);
});

test('đổi trạng thái: chặn chuyển sai, bảo lưu cần ngày hẹn, quay lại thì dời hạn đợt chưa đóng', async () => {
  const ck = await login('admin@rikkei.edu.vn');
  assert.strictEqual((await call(ck, 'status', { id: 'en12', status: 'Đang học', reason: 'x' })).status, 400, 'Hoàn thành không đổi được');
  assert.strictEqual((await call(ck, 'status', { id: 'en1', status: 'Bảo lưu', reason: 'Ốm', date: '2026-12-01' })).status, 400, 'thiếu ngày hẹn');
  assert.strictEqual((await call(ck, 'status', { id: 'en1', status: 'Bảo lưu', reason: 'Ốm', date: '2026-12-01', until: '2027-02-01' })).status, 200);
  let s = (await (await fetch(base + '/api/state', { headers: { Cookie: ck } })).json()).state;
  const before = s.enrollments.find((e) => e.id === 'en1');
  assert.strictEqual(before.reserve.until, '2027-02-01');
  const r = await call(ck, 'status', { id: 'en1', status: 'Đang học', reason: 'Khỏe lại', date: '2026-12-31', classId: 'c2' });
  assert.strictEqual(r.status, 200);
  const after = (await r.json()).state.enrollments.find((e) => e.id === 'en1');
  assert.strictEqual(after.classId, 'c2');
  assert.ok(!after.reserve);
  const last = before.installments[2], moved = after.installments[2];
  assert.strictEqual(D.daysBetween(last.due, moved.due), 30, 'đợt chưa đóng lùi 30 ngày');
  assert.strictEqual(after.installments[0].due, before.installments[0].due, 'đợt đã đóng giữ nguyên');
  assert.strictEqual((await call(ck, 'status', { id: 'en1', status: 'Thôi học', reason: '', quitReason: 'Sai' })).status, 400);
  assert.strictEqual((await call(ck, 'status', { id: 'en1', status: 'Thôi học', quitReason: 'Khó khăn tài chính' })).status, 200);
});

test('hành chính: đề xuất mua > 50 triệu qua 3 cấp duyệt, nhận hàng sinh chứng từ chưa ghi sổ', async () => {
  const tvv = await login('mai.tt@rikkei.edu.vn');
  let r = await call(tvv, 'hcPur', { title: 'Máy chủ lab', branch: 'Hà Nội – Cầu Giấy', l0_kind: 'tscd', l0_name: 'Máy chủ', l0_qty: 1, l0_price: 60000000 });
  assert.strictEqual(r.status, 200, await r.clone().text());
  const p = (await r.json()).state.hc.purchases.slice(-1)[0];
  assert.strictEqual(p.need, 3);
  assert.strictEqual((await call(tvv, 'hcPurAct', { id: p.id, act: 'approve' })).status, 403);
  const hcns = await login('ha.dt@rikkei.edu.vn'), bgd = await login('bgd@rikkei.edu.vn');
  assert.strictEqual((await call(hcns, 'hcPurAct', { id: p.id, act: 'approve' })).status, 200);
  assert.strictEqual((await call(hcns, 'hcPurAct', { id: p.id, act: 'approve' })).status, 200);
  assert.strictEqual((await call(hcns, 'hcPurAct', { id: p.id, act: 'approve' })).status, 403, 'cấp 3 chỉ BGĐ');
  assert.strictEqual((await call(bgd, 'hcPurAct', { id: p.id, act: 'approve' })).status, 200);
  assert.strictEqual((await call(hcns, 'hcPurAct', { id: p.id, act: 'quote', supplier: 'ncc4', amount: 58000000 })).status, 200);
  assert.strictEqual((await call(hcns, 'hcPurAct', { id: p.id, act: 'order', quote: 0 })).status, 200);
  r = await call(hcns, 'hcPurAct', { id: p.id, act: 'receive', date: '2026-12-10' });
  assert.strictEqual(r.status, 200, await r.clone().text());
  assert.strictEqual((await r.json()).state.acct, undefined, 'HCNS không nhận sổ kế toán');
  const S = (await (await fetch(base + '/api/state', { headers: { Cookie: await login('admin@rikkei.edu.vn') } })).json()).state, q = S.hc.purchases.find((x) => x.id === p.id);
  assert.strictEqual(q.status, 'Chờ thanh toán');
  assert.ok(S.hc.assets.some((a) => a.buyDate === '2026-12-10' && a.cost === 58000000));
  const v = S.acct.vouchers.find((x) => x.id === q.voucherId);
  assert.ok(v && !v.posted && v.lines.some((l) => l.cr === '331'));
});

test('hành chính: nhân viên chỉ đặt được phòng họp, trùng lịch bị chặn', async () => {
  const tvv = await login('mai.tt@rikkei.edu.vn');
  assert.strictEqual((await call(tvv, 'hcBook', { roomId: 'r1', date: '2026-12-22', from: '09:00', to: '10:00', title: 'Họp' })).status, 400);
  assert.strictEqual((await call(tvv, 'hcBook', { roomId: 'r4', date: '2026-12-22', from: '09:00', to: '10:00', title: 'Họp nhóm' })).status, 200);
  assert.strictEqual((await call(tvv, 'hcBook', { roomId: 'r4', date: '2026-12-22', from: '09:30', to: '10:30', title: 'Họp khác' })).status, 400);
});

test('hệ đào tạo: thêm được hệ mới, không xóa hệ đang có chương trình', async () => {
  const ktt = await login('long.nv@rikkei.edu.vn');
  let r = await call(ktt, 'ctHe', { name: 'Hệ doanh nghiệp', unit: 'khóa', groups: 'Upskill AI\nĐào tạo nội bộ' });
  assert.strictEqual(r.status, 200);
  const he = (await r.json()).state.heSystems.find((h) => h.name === 'Hệ doanh nghiệp');
  assert.deepStrictEqual(he.groups, ['Upskill AI', 'Đào tạo nội bộ']);
  assert.strictEqual((await call(ktt, 'ctProgram', { name: 'AI cho văn phòng', he: he.id, months: 2, price: 9000000 })).status, 200);
  assert.strictEqual((await call(ktt, 'ctProgram', { name: 'Sai hệ', he: 'khong-co', months: 2, price: 1 })).status, 400);
  assert.strictEqual((await call(ktt, 'ctHe', { act: 'del', id: he.id })).status, 400);
  assert.strictEqual((await call(await login('mai.tt@rikkei.edu.vn'), 'ctHe', { name: 'Hệ lạ' })).status, 403);
});

test('kết nối dữ liệu: lấy từ nguồn mẫu, nhập có chọn dòng, không lộ token', async () => {
  const admin = await login('admin@rikkei.edu.vn');
  let r = await call(admin, 'intSource', { id: 'src1', kind: 'moodle', name: 'Moodle thật', url: 'https://lms.example.vn', courses: '3', token: 'bi-mat-123' });
  assert.strictEqual(r.status, 200);
  const st = await r.json(); const src = st.state.integrations.sources.find((x) => x.id === 'src1');
  assert.strictEqual(src.cfg.token, undefined); assert.strictEqual(src.cfg.has_token, true);
  assert.ok(!JSON.stringify(st).includes('bi-mat-123'));
  const kt = await login('oanh.k@rikkei.edu.vn');
  const pull = await fetch(base + '/api/connector/pull', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: kt }, body: JSON.stringify({ sourceId: 'src2' }) });
  assert.strictEqual(pull.status, 200);
  const { rows } = await pull.json(); assert.ok(rows.length >= 4);
  const before = (await (await fetch(base + '/api/state', { headers: { Cookie: kt } })).json()).state.students.length;
  r = await call(kt, 'intImport', { sourceId: 'src2', rows, pick: rows.map((x) => x._i).filter((i) => rows[i].name !== 'Đặng Thảo Vy') });
  assert.strictEqual(r.status, 200, await r.clone().text());
  const S = (await r.json()).state;
  assert.strictEqual(S.students.length, before + 1, 'chỉ 1 học viên mới vì bỏ chọn 1 dòng');
  assert.ok(S.students.some((s) => s.name === 'Phan Minh Khôi' && s.ext.src2 === 'rec21' && s.phone === '0912004771'));
  assert.strictEqual(S.integrations.runs[0].errors, 1);
  const tvv = await login('mai.tt@rikkei.edu.vn');
  assert.strictEqual((await fetch(base + '/api/connector/pull', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: tvv }, body: JSON.stringify({ sourceId: 'src2' }) })).status, 403);
  assert.strictEqual((await call(tvv, 'intImport', { sourceId: 'src2', rows })).status, 403);
});

test('MISA: bật chế độ lấy sổ từ MISA, nhập 2 lần không trùng, học phí không ghi trùng', async () => {
  const ktt = await login('long.nv@rikkei.edu.vn'), kt = await login('oanh.k@rikkei.edu.vn');
  const st0 = (await (await fetch(base + '/api/state', { headers: { Cookie: ktt } })).json()).state;
  const m = '2026-12', text = D.misaSample(st0, m);
  assert.strictEqual((await call(kt, 'misaSet', { mode: 'misa', from: m })).status, 403);
  let r = await call(ktt, 'misaSet', { mode: 'misa', from: m, force: true }); assert.strictEqual(r.status, 200, await r.clone().text());
  assert.strictEqual((await call(kt, 'misaImport', { text })).status, 403, 'kế toán viên không có quyền ghi sổ');
  r = await call(ktt, 'misaImport', { text, fileName: 'snkc.xlsx' }); assert.strictEqual(r.status, 200, await r.clone().text());
  let S = (await r.json()).state; const n = S.acct.vouchers.filter((v) => v.source === 'misa').length; assert.ok(n >= 6);
  r = await call(ktt, 'misaImport', { text }); S = (await r.json()).state;
  assert.strictEqual(S.acct.vouchers.filter((v) => v.source === 'misa').length, n, 'nhập lại không sinh trùng');
  assert.ok(D.autoVouchers(S).every((v) => v.date < m + '-01'), 'phiếu thu học phí từ tháng MISA không tự lên sổ');
  assert.ok(S.acct.suppliers.some((x) => x.name === 'Công ty TNHH Vệ sinh Công nghiệp Ánh Sao'), 'tạo NCC mới khi hạch toán 331');
  const B = D.balances(S, '2026-01-01', '2026-12-31'); let dr = 0, cr = 0;
  S.acct.accounts.filter((a) => D.isLeaf(S, a.no)).forEach((a) => { const c = B[a.no].close; if (c > 0) dr += c; else cr -= c; }); assert.strictEqual(dr, cr);
  assert.strictEqual((await call(ktt, 'ktRun', { kind: 'alloc', month: m })).status, 400, 'cuối kỳ làm trên MISA');
  assert.strictEqual((await call(ktt, 'misaSet', { mode: 'native' })).status, 200);
});

test('chấm dứt HĐ: bắt buộc lý do, lưu quyết toán, không đổi lại được', async () => {
  const kt = await login('oanh.k@rikkei.edu.vn');
  const S0 = (await (await fetch(base + '/api/state', { headers: { Cookie: kt } })).json()).state;
  const en = S0.enrollments.find((e) => e.status === 'Đang học');
  assert.strictEqual((await call(kt, 'status', { id: en.id, status: 'Chấm dứt HĐ', keep: 1000 })).status, 400);
  assert.strictEqual((await call(kt, 'status', { id: en.id, status: 'Chấm dứt HĐ', termReason: 'Thỏa thuận hai bên', keep: en.payable + 1 })).status, 400);
  const r = await call(kt, 'status', { id: en.id, status: 'Chấm dứt HĐ', termReason: 'Thỏa thuận hai bên', termBy: 'Hai bên', keep: 5000000, penalty: 500000, date: '2026-12-15' });
  assert.strictEqual(r.status, 200, await r.clone().text());
  const e2 = (await r.json()).state.enrollments.find((x) => x.id === en.id);
  assert.strictEqual(e2.term.keep, 5500000); assert.strictEqual(e2.status, 'Chấm dứt HĐ');
  assert.strictEqual((await call(kt, 'status', { id: en.id, status: 'Đang học', reason: 'x' })).status, 400);
});

test('trưởng phòng HCNS: không nhận dữ liệu học viên / kế toán nhưng bảng lương vẫn đủ hoa hồng P2', async () => {
  const ck = await login('ha.dt@rikkei.edu.vn');
  const { state } = await (await fetch(base + '/api/state', { headers: { Cookie: ck } })).json();
  assert.strictEqual(state.acct, undefined); assert.strictEqual(state.enrollments.length, 0);
  const admin = await login('admin@rikkei.edu.vn'), full = (await (await fetch(base + '/api/state', { headers: { Cookie: admin } })).json()).state;
  assert.strictEqual(D.payroll(state, '2026-10').tot.p2, D.payroll(full, '2026-10').tot.p2);
  const td = await login('toan.pd@rikkei.edu.vn');
  assert.strictEqual((await call(td, 'rankSet', { month: '2026-12', empId: 'e8', field: 'kpi', value: 95 })).status, 200, 'trợ giảng thuộc phạm vi Đào tạo');
  assert.strictEqual((await call(td, 'rankSet', { month: '2026-12', empId: 'e1', field: 'kpi', value: 95 })).status, 403);
});
