'use strict';
const test = require('node:test');
const assert = require('node:assert');
const D = require('../shared/domain.js');

test('thuế TNCN lũy tiến 5 bậc', () => {
  assert.strictEqual(D.pitTax(0), 0);
  assert.strictEqual(D.pitTax(-5e6), 0);
  assert.strictEqual(D.pitTax(10e6), 500000);
  assert.strictEqual(D.pitTax(40e6), 500000 + 2000000 + 2000000);
  assert.strictEqual(D.pitTax(120e6), 500000 + 2000000 + 6000000 + 12000000 + 7000000);
});

test('lịch thu chia đợt cộng đúng tổng', () => {
  const inst = D.makeInstallments(45000000, 'd3', '2026-08-05');
  assert.deepStrictEqual(inst.map((i) => i.amount), [13500000, 13500000, 18000000]);
  assert.deepStrictEqual(inst.map((i) => i.due), ['2026-08-05', '2026-09-05', '2026-10-05']);
  assert.strictEqual(D.makeInstallments(33333333, 'd3', '2026-01-31').reduce((a, i) => a + i.amount, 0), 33333333);
});

test('công nợ và quá hạn', () => {
  const S = D.seed();
  const en = S.enrollments.find((e) => e.id === 'en1'); // Phạm Minh Khang
  const st = D.enrollmentState(S, en, '2026-12-07');
  assert.strictEqual(st.paid, 27000000);
  assert.strictEqual(st.debt, 18000000);
  assert.strictEqual(st.overdueAmt, 18000000);
  assert.strictEqual(st.overdueDays, 63);
  const quit = D.enrollmentState(S, S.enrollments.find((e) => e.id === 'en11'), '2026-12-07');
  assert.strictEqual(quit.debt, 0);
  assert.strictEqual(quit.refunded, 4200000);
});

test('hoa hồng chia theo tỷ lệ, hoàn phí thu hồi âm', () => {
  const S = D.seed();
  const nov = D.commissions(S).filter((c) => c.month === '2026-11');
  const sum = (id) => nov.filter((c) => c.empId === id).reduce((a, c) => a + c.amount, 0);
  assert.strictEqual(sum('e2'), 200000 + 320000 + 720000);
  assert.strictEqual(sum('e1'), 320000);
  assert.strictEqual(sum('e4'), -168000);
});

test('bảng lương 3P: P1 theo hạng, P2 theo khối, thuế', () => {
  const S = D.seed();
  S.commissionApprovals['2026-11'] = true;
  const pr = D.payroll(S, '2026-11');
  const row = (id) => pr.rows.find((r) => r.emp.id === id);
  assert.strictEqual(row('e1').p1, 10000000);          // KPI 137% → L1 khối Kinh doanh
  assert.strictEqual(row('e1').p2, 320000);            // COM
  assert.strictEqual(row('e1').p3, 2000000);           // đợt P3 đã duyệt
  assert.strictEqual(row('e3').rank, 'L2');            // điều chỉnh tay có lý do
  assert.strictEqual(row('e6').p2, 3000000);           // Đào tạo L3 15tr × 20% (KPI 98%)
  assert.strictEqual(row('e6').p3, 0);                 // đợt chờ duyệt chưa tính
  assert.strictEqual(row('e7').tax, 255500);
  assert.strictEqual(row('e11').p1, 12000000);         // BO lương cứng
  assert.strictEqual(pr.tot.net, pr.tot.gross - pr.tot.bh - pr.tot.tax);
});

test('phạm vi dữ liệu tư vấn viên', () => {
  const S = D.seed();
  const mai = S.users.find((u) => u.id === 'u7');
  const visible = S.enrollments.filter((e) => D.visibleEnrollment(S, mai, e));
  assert.ok(visible.length > 0);
  assert.ok(visible.every((e) => e.consultants.some((c) => c.empId === 'e2')));
  assert.ok(!D.userPerms(S, mai)['hv.receipt']);
});

test('kế toán: dữ liệu mẫu cân Nợ = Có, quỹ không âm, phân bổ không vượt số đã thu', () => {
  const S = D.seed();
  const B = D.balances(S, '2026-11-01', '2026-11-30');
  let dr = 0, cr = 0;
  S.acct.accounts.filter((a) => D.isLeaf(S, a.no)).forEach((a) => { const c = B[a.no].close; if (c > 0) dr += c; else cr -= c; });
  assert.strictEqual(dr, cr);
  assert.strictEqual(D.negativeMoney(S), '');
  D.revenueSchedule(S, '2026-11').forEach((r) => assert.ok(r.target <= r.received, r.student.name));
  const pv = D.buildPayrollVoucher(S, '2026-10'), pr = D.payroll(S, '2026-10');
  const net3341 = pv.lines.reduce((a, l) => a + (l.cr === '3341' ? l.amt : 0) - (l.dr === '3341' ? l.amt : 0), 0);
  assert.strictEqual(net3341, pr.tot.net, 'phải trả NLĐ sau khấu trừ = tổng thực nhận');
});

test('theo dõi học viên: đếm trạng thái, bảo lưu, thôi học, tuổi nợ', () => {
  const S = D.seed(), today = '2026-12-19';
  const st = D.studentStats(S, today, ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.strictEqual(st.total, S.enrollments.length);
  assert.strictEqual(Object.values(st.by).reduce((a, b) => a + b, 0), st.total);
  assert.strictEqual(st.reserve.length, st.by['Bảo lưu']);
  assert.ok(st.reserve.every((r) => r.until && r.from));
  assert.strictEqual(st.quit.length, st.by['Thôi học']);
  assert.ok(st.lost > 0, 'có học phí bỏ dở');
  assert.strictEqual(st.flow['2026-10']['Thôi học'], 1);
  // Tuổi nợ cộng lại = tổng công nợ (trừ thôi học)
  const ag = D.receivableAging(S, today); let t = 0; D.AGING.forEach((a) => { t += ag[a[0]].amt; });
  const debt = S.enrollments.filter((e) => e.status !== 'Thôi học').reduce((a, e) => a + D.enrollmentState(S, e, today).debt, 0);
  assert.strictEqual(t, debt);
  assert.ok(ag.a90p.amt > 0 && ag.bl.amt > 0);
  // Hoàn thành mà chưa đóng đủ vẫn còn nợ
  const en = S.enrollments.find((e) => e.status === 'Đang học'); en.status = 'Hoàn thành';
  assert.ok(D.enrollmentState(S, en, today).debt > 0);
});

test('dashboard tài chính: lãi lỗ khớp báo cáo, dòng tiền khớp số dư', () => {
  const S = D.seed(), ms = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
  const T = D.financeTrend(S, ms), is = D.incomeStatement(S, '2026-01', '2026-11');
  assert.strictEqual(T.reduce((a, r) => a + r.profit, 0), is.c60);
  const open = S.acct.opening['1111'] + S.acct.opening['1121'];
  assert.strictEqual(open + T.reduce((a, r) => a + r.cin - r.cout, 0), T[T.length - 1].cash);
  assert.ok(D.expenseMix(S, '2026-01', '2026-11').length > 0);
  assert.ok(D.collectedByProgram(S, '2026-01', '2026-11').every((r) => r.amt > 0));
});

test('chương trình chia hệ: dài hạn là PTIT, còn lại ngắn hạn', () => {
  const S = D.seed();
  const dh = S.programs.filter((p) => D.programHe(p) === 'dh'), nh = S.programs.filter((p) => D.programHe(p) === 'nh');
  assert.ok(dh.length >= 2 && dh.every((p) => /PTIT/.test(p.name)));
  assert.ok(nh.length >= 10);
  assert.ok(S.classes.every((c) => S.programs.some((p) => p.id === c.programId)));
});

test('hành chính: khấu hao đủ nguyên giá, bút toán cuối kỳ cân, ngưỡng duyệt, trùng lịch phòng', () => {
  const S = D.seed();
  S.hc.assets.filter((a) => !a.disposed).forEach((a) => { const s = D.depSchedule(a); assert.strictEqual(s[s.length - 1].acc, a.cost, a.code); });
  const v = D.buildHcVoucher(S, '2026-11');
  assert.ok(v.lines.length > 0 && v.lines.every((l) => l.amt > 0 && l.dr && l.cr && l.dr !== l.cr));
  assert.strictEqual(D.approvalLevels(S, 4999999), 1);
  assert.strictEqual(D.approvalLevels(S, 5000000), 2);
  assert.strictEqual(D.approvalLevels(S, 50000000), 2);
  assert.strictEqual(D.approvalLevels(S, 50000001), 3);
  S.hc.branches.forEach((b) => Object.values(D.stock(S, b)).forEach((q) => assert.ok(q >= 0, b)));
  const cls = D.classSessions(S, '2026-12-14', '2026-12-20')[0];
  assert.ok(cls, 'có buổi học trong tuần');
  assert.ok(D.bookingConflicts(S, { id: 'x', roomId: cls.roomId, date: cls.date, from: cls.from, to: cls.to }).length > 0);
});

test('hệ đào tạo là danh mục cấu hình; đọc bảng dán từ Excel; so khớp khi nhập học viên', () => {
  const S = D.seed();
  assert.deepStrictEqual(D.heList(S).map((h) => h.id), ['dh', 'nh']);
  S.heSystems.push({ id: 'dn', name: 'Hệ doanh nghiệp', short: 'Doanh nghiệp', unit: 'khóa', groups: [], active: false });
  assert.strictEqual(D.heList(S).length, 2); assert.strictEqual(D.heList(S, true).length, 3);
  const t = D.parseTable('Họ và tên\tSĐT\tEmail\n"Trần, An"\t+84 909 000 117\tAN@X.VN\n\t\t\n');
  assert.strictEqual(t.rows.length, 1);
  const map = D.guessMap(t.headers); assert.deepStrictEqual(map, { name: 'Họ và tên', email: 'Email', phone: 'SĐT' });
  const r = D.normalizeRows(map, t.rows)[0];
  assert.strictEqual(r.name, 'Trần, An'); assert.strictEqual(r.phone, '0909000117'); assert.strictEqual(r.email, 'an@x.vn');
  const known = S.students[0];
  const plan = D.importPlan(S, 'csv', [r, { _i: 1, name: 'X', phone: D.normPhone(known.phone), email: '', extId: '', classCode: '', dob: '', lmsLast: '', lmsProgress: '', note: '' }, { _i: 2, name: '', email: 'sai', phone: '', extId: '', classCode: '', dob: '', lmsLast: '', lmsProgress: '', note: '' }]);
  assert.deepStrictEqual(plan.map((x) => x.act), ['new', 'same', 'error']);
  assert.strictEqual(plan[1].sid, known.id);
  assert.strictEqual(D.flatVal([{ text: 'a@b.vn', type: 'text' }]), 'a@b.vn');
});

test('MISA: đọc sổ nhật ký chung (dạng 2 dòng Nợ/Có), số dư đầu kỳ, đối chiếu học phí', () => {
  const S = D.seed();
  assert.strictEqual(D.parseMoney('1.234.567'), 1234567); assert.strictEqual(D.parseMoney('1,234,567.00'), 1234567); assert.strictEqual(D.parseMoney('(5.000)'), -5000);
  assert.strictEqual(D.misaAcc(S, '11211'), '1121');
  const P = D.misaPlan(S, D.misaSample(S, '2026-11'));
  assert.strictEqual(P.kind, 'journal'); assert.deepStrictEqual(P.errors, []);
  const thue = P.vouchers.find((v) => v.lines.length === 2); assert.ok(thue && thue.type === 'UNC' && thue.total === 93500000);
  assert.ok(P.vouchers.every((v) => v.lines.every((l) => l.amt > 0)));
  const O = D.misaPlan(S, 'BẢNG CÂN ĐỐI\nSố tài khoản\tDư Nợ đầu kỳ\tDư Có đầu kỳ\n111\t50.000.000\t\n1111\t50.000.000\t\n4111\t\t50.000.000');
  assert.deepStrictEqual(O.opening, { '1111': 50000000, '4111': -50000000 });
  assert.strictEqual(D.misaPlan(S, 'abc\tdef').kind, '');
});

test('chấm dứt hợp đồng: quyết toán còn phải thu / phải hoàn, gợi ý theo thời gian đã học', () => {
  const S = D.seed(), en = S.enrollments.find((e) => e.status === 'Đang học'), net = D.netPaid(S, en);
  const sg = D.termSuggest(S, en, '2026-12-01'); assert.ok(sg.frac > 0 && sg.frac <= 1 && sg.studied <= en.payable);
  en.status = 'Chấm dứt HĐ'; en.term = { date: '2026-12-01', reason: 'Thỏa thuận hai bên', by: 'Hai bên', studied: net + 3000000, penalty: 0, keep: net + 3000000 };
  let st = D.enrollmentState(S, en, '2026-12-20'); assert.strictEqual(st.debt, 3000000); assert.strictEqual(st.refundDue, 0); assert.strictEqual(st.overdueAmt, 0);
  en.term.keep = net - 2000000; st = D.enrollmentState(S, en, '2026-12-20'); assert.strictEqual(st.debt, 0); assert.strictEqual(st.refundDue, 2000000);
  assert.deepStrictEqual(D.TRANSITIONS['Chấm dứt HĐ'], []);
  const ss = D.studentStats(S, '2026-12-20', ['2026-12']); assert.strictEqual(ss.term.length, 1);
});

test('phân quyền theo phòng ban: trưởng phòng chỉ thấy phòng mình, kế toán trưởng thấy hết', () => {
  const S = D.seed(), R = S.roles, has = (r, k) => R[r].perms.includes(k);
  const views = D.allPerms().filter((k) => /\.view$/.test(k));
  views.forEach((k) => assert.ok(has('ktt', k), 'kế toán trưởng phải xem được ' + k));
  ['dash.view', 'hv.view', 'hh.view', 'kt.view', 'kt.report'].forEach((k) => assert.ok(!has('hcns', k), 'HCNS không thấy ' + k));
  ['ns.view', 'bl.view', 'kt.view', 'hc.view', 'cc.view'].forEach((k) => assert.ok(!has('tpkd', k), 'Kinh doanh không thấy ' + k));
  ['ns.view', 'bl.view', 'kt.view', 'hc.view', 'hh.view', 'dash.view'].forEach((k) => assert.ok(!has('tpdt', k), 'Đào tạo không thấy ' + k));
  assert.deepStrictEqual(D.scopeBlocks(S.users.find((u) => u.id === 'u10')), ['dt', 'tg']);
  const old = JSON.parse(JSON.stringify(S)); delete old.migr; delete old.roles.tpkd; old.roles.hcns.perms.push('dash.view', 'hh.all');
  assert.ok(D.migrateRoles(old)); assert.ok(old.roles.tpkd && !old.roles.hcns.perms.includes('dash.view')); assert.ok(!D.migrateRoles(old));
});
