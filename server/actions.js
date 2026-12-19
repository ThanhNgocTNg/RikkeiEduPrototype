'use strict';
// Mọi thao tác thay đổi dữ liệu đi qua đây. Mỗi action tự kiểm tra quyền và dữ liệu đầu vào,
// vì không được tin giao diện (người dùng có thể gọi API trực tiếp).
const D = require('../shared/domain.js');
const { hashPassword, verifyPassword, destroyUserSessions } = require('./auth.js');
const crypto = require('crypto');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (m) => new HttpError(400, m);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const uid = (p) => p + crypto.randomBytes(5).toString('hex');
const fmt = (n) => Math.round(n || 0).toLocaleString('vi-VN');
const byId = (arr, id) => arr.find((x) => x.id === id);
const str = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const int = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : NaN; };

function ctx(S, me) {
  const perms = D.userPerms(S, me);
  return {
    S, me, perms,
    need(p) { if (!p.split('|').some((x) => perms[x])) throw new HttpError(403, 'Bạn không có quyền thực hiện thao tác này (' + p + ').'); },
    audit(text) { S.audit.unshift({ t: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), u: me.name, text }); S.audit = S.audit.slice(0, 2000); },
  };
}
function today(S) { return S.settings.today || new Date().toISOString().slice(0, 10); }
function enrollmentOf(c, id) {
  const en = byId(c.S.enrollments, id);
  if (!en || !D.visibleEnrollment(c.S, c.me, en)) throw new HttpError(404, 'Không tìm thấy ghi danh.');
  return en;
}
function studentName(S, en) { const s = byId(S.students, en.studentId); return s ? s.name : '?'; }
function activeAdmins(S) { return S.users.filter((u) => u.active && (u.roles || []).includes('admin')).length; }

const A = {};

/* ---------- Học viên ---------- */
A.enroll = (c, f) => {
  c.need('hv.enroll');
  const S = c.S;
  const cl = byId(S.classes, f.classId); if (!cl) throw bad('Lớp không tồn tại.');
  const p = byId(S.programs, cl.programId);
  if (!c.perms['hv.all']) { if (!c.me.empId) throw bad('Tài khoản chưa liên kết nhân sự.'); f.c1 = c.me.empId; }
  if (!byId(S.employees, f.c1)) throw bad('Chọn tư vấn viên.');
  const p1 = int(f.p1) || 0, p2 = f.c2 ? (int(f.p2) || 0) : 0;
  if (p1 + p2 !== 100 || p1 < 0 || p2 < 0) throw bad('Tổng tỷ lệ tư vấn viên phải = 100%.');
  if (f.c2 && (f.c2 === f.c1 || !byId(S.employees, f.c2))) throw bad('Tư vấn viên 2 không hợp lệ.');
  if (!D.PLANS[f.plan]) throw bad('Mẫu lịch thu không hợp lệ.');
  if (!['Đã đặt cọc', 'Đang học'].includes(f.status)) throw bad('Trạng thái không hợp lệ.');
  const date = DATE.test(f.date) ? f.date : today(S);
  let sid = f.sid;
  if (sid) {
    if (!byId(S.students, sid)) throw bad('Học viên không tồn tại.');
    if (!c.perms['hv.all'] && !S.enrollments.some((e) => e.studentId === sid && D.visibleEnrollment(S, c.me, e))) throw new HttpError(403, 'Bạn không phụ trách học viên này.');
  } else {
    const name = str(f.name, 120); if (!name) throw bad('Nhập họ tên học viên mới.');
    sid = uid('s');
    S.students.push({ id: sid, code: 'HV' + String(900 + S.students.length + 1).padStart(5, '0'), name, phone: str(f.phone, 20), email: '', source: str(f.source, 40) });
  }
  const disc = Math.min(100, Math.max(0, Number(f.disc) || 0));
  const payable = Math.round(p.price * (1 - disc / 100));
  const cons = [{ empId: f.c1, pct: p1 }]; if (f.c2) cons.push({ empId: f.c2, pct: p2 });
  S.enrollments.push({ id: uid('en'), studentId: sid, classId: cl.id, listPrice: p.price, discountPct: disc, payable, plan: f.plan, status: f.status, consultants: cons, created: date,
    installments: D.makeInstallments(payable, f.plan, cl.start > date ? cl.start : date), log: [{ date, by: c.me.name, text: 'Ghi danh lớp ' + cl.code + ', trạng thái: ' + f.status }] });
  c.audit('Ghi danh ' + byId(S.students, sid).name + ' vào lớp ' + cl.code);
  return { msg: 'Đã ghi danh', go: '#/hv/' + sid };
};
A.receipt = (c, f) => {
  c.need('hv.receipt');
  const en = enrollmentOf(c, f.id), amt = int(f.amount);
  if (!(amt > 0)) throw bad('Số tiền không hợp lệ.');
  const date = DATE.test(f.date) ? f.date : today(c.S), method = str(f.method, 40) || 'Chuyển khoản';
  if (D.isLocked(c.S, date)) throw bad('Kỳ kế toán ' + date.slice(0, 7) + ' đã khóa sổ, không lập phiếu thu vào kỳ này được.');
  c.S.receipts.push({ id: uid('r'), no: 'PT-' + String(c.S.receipts.length + 1).padStart(4, '0'), enrollmentId: en.id, date, amount: amt, method, kind: 'thu' });
  en.log.push({ date, by: c.me.name, text: 'Thu ' + fmt(amt) + ' ₫ (' + method + ')' });
  c.audit('Thu ' + fmt(amt) + ' ₫ của ' + studentName(c.S, en));
  return { msg: 'Đã lưu phiếu thu' };
};
A.refund = (c, f) => {
  c.need('hv.refund');
  const en = enrollmentOf(c, f.id), st = D.enrollmentState(c.S, en, today(c.S)), amt = int(f.amount);
  if (!(amt > 0) || amt > st.net) throw bad('Số tiền hoàn phải từ 1 đến ' + fmt(st.net) + '.');
  const reason = str(f.reason); if (!reason) throw bad('Nhập lý do hoàn phí.');
  const date = DATE.test(f.date) ? f.date : today(c.S);
  if (D.isLocked(c.S, date)) throw bad('Kỳ kế toán ' + date.slice(0, 7) + ' đã khóa sổ, không hoàn phí vào kỳ này được.');
  c.S.receipts.push({ id: uid('r'), no: 'PC-' + String(c.S.receipts.length + 1).padStart(4, '0'), enrollmentId: en.id, date, amount: amt, method: 'Chuyển khoản', kind: 'hoan' });
  en.log.push({ date, by: c.me.name, text: 'Hoàn ' + fmt(amt) + ' ₫ · ' + reason });
  if (f.quit && en.status !== 'Thôi học') {
    (en.hist || (en.hist = [])).push({ date, from: en.status, to: 'Thôi học', reason });
    en.quit = { date, reason: D.QUIT_REASONS.includes(f.quitReason) ? f.quitReason : 'Khác', note: reason };
    delete en.reserve; en.status = 'Thôi học'; en.log.push({ date, by: c.me.name, text: 'Chuyển trạng thái: Thôi học' });
  }
  c.audit('Hoàn ' + fmt(amt) + ' ₫ cho ' + studentName(c.S, en));
  return { msg: 'Đã ghi nhận hoàn phí' };
};
A.status = (c, f) => {
  c.need('hv.status');
  const en = enrollmentOf(c, f.id), S = c.S, from = en.status, to = f.status;
  if (!D.STATUSES.includes(to)) throw bad('Trạng thái không hợp lệ.');
  if (!(D.TRANSITIONS[from] || []).includes(to)) throw bad('Không chuyển được từ "' + from + '" sang "' + to + '".');
  const date = DATE.test(f.date) ? f.date : today(S);
  let reason = str(f.reason);
  if (to === 'Thôi học') {
    if (!D.QUIT_REASONS.includes(f.quitReason)) throw bad('Chọn lý do thôi học.');
    reason = f.quitReason + (reason ? ' – ' + reason : '');
  }
  if (!reason) throw bad('Nhập lý do.');
  let extra = '';
  if (to === 'Bảo lưu') {
    if (!DATE.test(f.until) || f.until <= date) throw bad('Ngày dự kiến quay lại học phải sau ngày bảo lưu.');
    if (f.until > D.addMonths(date, 12)) throw bad('Bảo lưu tối đa 12 tháng.');
    en.reserve = { from: date, until: f.until, reason };
    extra = ' (đến ' + f.until + ')';
  }
  if (from === 'Bảo lưu' && to === 'Đang học') {
    // Quay lại học: dời hạn các đợt chưa đóng đủ theo số ngày đã bảo lưu, có thể chuyển sang lớp mới cùng chương trình
    const r = en.reserve || { from: date }, days = Math.max(0, D.daysBetween(r.from, date));
    const st = D.enrollmentState(S, en, date);
    if (days) {
      en.installments.forEach((i, k) => {
        if (st.inst[k].rest > 0) { const d = new Date(i.due + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); i.due = d.toISOString().slice(0, 10); }
      });
      extra += ' · dời hạn các đợt chưa đóng thêm ' + days + ' ngày';
    }
    if (f.classId && f.classId !== en.classId) {
      const nc = byId(S.classes, f.classId), oc = byId(S.classes, en.classId);
      if (!nc || nc.programId !== oc.programId) throw bad('Lớp mới phải cùng chương trình.');
      extra += ' · chuyển từ lớp ' + oc.code + ' sang ' + nc.code; en.classId = nc.id;
    }
    en.lastReserve = r; delete en.reserve;
  }
  if (to === 'Thôi học') en.quit = { date, reason: f.quitReason, note: str(f.reason) };
  if (from === 'Thôi học') delete en.quit;
  (en.hist || (en.hist = [])).push({ date, from, to, reason });
  en.log.push({ date, by: c.me.name, text: 'Trạng thái: ' + from + ' → ' + to + ' · ' + reason + extra });
  c.audit('Đổi trạng thái ' + studentName(S, en) + ': ' + from + ' → ' + to);
  en.status = to;
  return { msg: 'Đã đổi trạng thái' };
};
A.comApprove = (c, f) => {
  c.need('hh.approve'); if (!MONTH.test(f.month)) throw bad('Kỳ không hợp lệ.');
  c.S.commissionApprovals[f.month] = !!f.approve;
  c.audit((f.approve ? 'Duyệt' : 'Bỏ duyệt') + ' hoa hồng ' + f.month);
  return { msg: f.approve ? 'Đã duyệt hoa hồng ' + f.month : 'Đã bỏ duyệt' };
};

/* ---------- Nhân sự & lương ---------- */
A.emp = (c, f) => {
  c.need('ns.edit');
  if (!D.BLOCKS[f.block]) throw bad('Khối lương không hợp lệ.');
  const name = str(f.name, 120); if (!name) throw bad('Nhập họ tên.');
  const e = f.id ? byId(c.S.employees, f.id) : { id: uid('e') }; if (!e) throw bad('Nhân sự không tồn tại.');
  Object.assign(e, { name, dept: str(f.dept, 80), block: f.block, defaultRank: /^L[1-5]$/.test(f.defaultRank) ? f.defaultRank : 'L3', dependents: Math.max(0, int(f.dependents) || 0), boSalary: Math.max(0, int(f.boSalary) || 0) });
  if (!f.id) c.S.employees.push(e);
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' nhân sự ' + name);
  return { msg: 'Đã lưu nhân sự' };
};
A.rankSet = (c, f) => {
  c.need('ph.edit');
  const S = c.S; if (!MONTH.test(f.month)) throw bad('Kỳ không hợp lệ.');
  const e = byId(S.employees, f.empId); if (!e) throw bad('Nhân sự không tồn tại.');
  if (c.me.blockScope && !c.perms['ns.view'] && e.block !== c.me.blockScope) throw new HttpError(403, 'Bạn chỉ được phân hạng khối ' + D.BLOCKS[c.me.blockScope] + '.');
  S.rankings[f.month] = S.rankings[f.month] || { locked: false, rows: {} };
  if (S.rankings[f.month].locked) throw bad('Phân hạng kỳ này đã chốt.');
  const row = S.rankings[f.month].rows[e.id] = S.rankings[f.month].rows[e.id] || {};
  if (f.field === 'kpi' || f.field === 'cost') { row[f.field] = f.value === '' || f.value == null ? undefined : Number(f.value); if (f.field === 'kpi') delete row.final; }
  else if (f.field === 'final') { if (!/^L[1-5]$/.test(f.value)) throw bad('Hạng không hợp lệ.'); row.final = f.value; }
  else if (f.field === 'reason') row.reason = str(f.value);
  else throw bad('Trường không hợp lệ.');
  if (f.field !== 'reason') c.audit('Phân hạng ' + f.month + ': ' + e.name + ' · ' + f.field + ' = ' + f.value);
  return {};
};
A.rankLock = (c, f) => {
  c.need('ph.lock');
  const S = c.S, m = f.month; if (!MONTH.test(m)) throw bad('Kỳ không hợp lệ.');
  S.rankings[m] = S.rankings[m] || { locked: false, rows: {} };
  if (f.lock) {
    const miss = S.employees.filter((e) => { const r = D.rankRow(S, m, e); return r.changed && !r.reason; });
    if (miss.length) throw bad('Thiếu lý do điều chỉnh: ' + miss.map((e) => e.name).join(', '));
    S.employees.forEach((e) => { const row = S.rankings[m].rows[e.id] = S.rankings[m].rows[e.id] || {}; row.final = D.rankRow(S, m, e).final; });
  }
  S.rankings[m].locked = !!f.lock;
  c.audit((f.lock ? 'Chốt' : 'Mở lại') + ' phân hạng ' + m);
  return { msg: f.lock ? 'Đã chốt phân hạng ' + m : 'Đã mở lại' };
};
A.bonusCreate = (c, f) => {
  c.need('p3.create');
  const name = str(f.name, 120); if (!name) throw bad('Nhập tên đợt.');
  if (!D.BONUS_TYPES.includes(f.type) || !MONTH.test(f.month)) throw bad('Dữ liệu không hợp lệ.');
  const lines = c.S.employees.map((e) => ({ empId: e.id, amount: Math.max(0, int(f['amt_' + e.id]) || 0) })).filter((l) => l.amount > 0);
  if (!lines.length) throw bad('Nhập số tiền cho ít nhất 1 người.');
  c.S.bonuses.push({ id: uid('b'), name, type: f.type, month: f.month, status: 'Chờ duyệt', by: c.me.name, lines });
  c.audit('Tạo đợt P3 "' + name + '"');
  return { msg: 'Đã tạo đợt P3, chờ BGĐ duyệt' };
};
A.bonusApprove = (c, f) => {
  c.need('p3.approve'); const b = byId(c.S.bonuses, f.id); if (!b) throw bad('Không tìm thấy đợt.');
  b.status = 'Đã duyệt'; b.approvedBy = c.me.name; c.audit('Duyệt đợt P3 "' + b.name + '"');
  return { msg: 'Đã duyệt đợt thưởng' };
};
A.bonusDel = (c, f) => {
  c.need('p3.create'); const b = byId(c.S.bonuses, f.id); if (!b) throw bad('Không tìm thấy đợt.');
  if (b.status === 'Đã duyệt') throw bad('Đợt đã duyệt, không xóa được.');
  c.S.bonuses = c.S.bonuses.filter((x) => x.id !== f.id); c.audit('Xóa đợt P3 "' + b.name + '"');
  return { msg: 'Đã xóa' };
};
A.penCreate = (c, f) => {
  c.need('p3.create');
  const e = byId(c.S.employees, f.empId), amt = int(f.amount), reason = str(f.reason);
  if (!e || !MONTH.test(f.month) || !(amt > 0) || !reason) throw bad('Dữ liệu không hợp lệ.');
  c.S.penalties.push({ id: uid('pn'), empId: e.id, month: f.month, amount: amt, reason });
  c.audit('Ghi phạt ' + e.name + ' ' + fmt(amt) + ' ₫'); return { msg: 'Đã ghi phạt' };
};
A.penDel = (c, f) => { c.need('p3.create'); c.S.penalties = c.S.penalties.filter((p) => p.id !== f.id); c.audit('Xóa khoản phạt'); return { msg: 'Đã xóa' }; };

A.polClone = (c, f) => {
  c.need('cc.edit');
  const src = byId(c.S.policies, f.fromId); if (!src) throw bad('Không tìm thấy phiên bản gốc.');
  const id = str(f.id, 30); if (!id) throw bad('Nhập tên phiên bản.');
  if (byId(c.S.policies, id)) throw bad('Tên phiên bản đã tồn tại.');
  const p = JSON.parse(JSON.stringify(src)); Object.assign(p, { id, status: 'draft', from: '', note: 'Nhân bản từ ' + src.id + ' bởi ' + c.me.name });
  c.S.policies.push(p); c.audit('Tạo bản nháp cơ chế lương ' + id);
  return { msg: 'Đã tạo bản nháp ' + id, polId: id };
};
function draftOf(c, id) { const p = byId(c.S.policies, id); if (!p) throw bad('Không tìm thấy phiên bản.'); if (p.status !== 'draft') throw bad('Phiên bản đã hiệu lực, không sửa được.'); return p; }
A.polSet = (c, f) => {
  c.need('cc.edit');
  const p = draftOf(c, f.polId), cfg = p.blocks[f.block]; if (!cfg) throw bad('Khối không hợp lệ.');
  const v = Number(f.value); if (!Number.isFinite(v)) throw bad('Giá trị không hợp lệ.');
  if (f.field === 'rank') { if (!(f.key in cfg.ranks)) throw bad('Hạng không hợp lệ.'); cfg.ranks[f.key] = Math.round(v); }
  else if (f.field === 'base') cfg.p2.base = Math.round(v);
  else if (f.field === 't0' || f.field === 't1') { const row = cfg.p2.table && cfg.p2.table[int(f.index)]; if (!row) throw bad('Dòng không hợp lệ.'); row[f.field === 't0' ? 0 : 1] = v; }
  else throw bad('Trường không hợp lệ.');
  return {};
};
A.polActivate = (c, f) => {
  c.need('cc.activate'); const p = draftOf(c, f.polId);
  if (!MONTH.test(f.from)) throw bad('Kỳ áp dụng phải có dạng YYYY-MM.');
  p.status = 'active'; p.from = f.from; p.note = (p.note || '') + ' · ' + c.me.name + ' duyệt ' + today(c.S);
  c.audit('Kích hoạt cơ chế lương ' + p.id + ' từ ' + f.from);
  return { msg: 'Đã kích hoạt ' + p.id + ' từ kỳ ' + f.from };
};
A.polDel = (c, f) => { c.need('cc.edit'); draftOf(c, f.polId); c.S.policies = c.S.policies.filter((p) => p.id !== f.polId); c.audit('Xóa bản nháp ' + f.polId); return { msg: 'Đã xóa bản nháp' }; };

/* ---------- Tài chính – Kế toán (theo cách làm của MISA: lập chứng từ → ghi sổ → cuối kỳ → khóa sổ) ---------- */
function openPeriod(c, date) {
  if (date < c.S.acct.start) throw bad('Ngày hạch toán trước ngày bắt đầu sử dụng phần mềm (' + c.S.acct.start + ').');
  if (D.isLocked(c.S, date)) throw bad('Kỳ ' + date.slice(0, 7) + ' đã khóa sổ. Kế toán trưởng cần mở khóa trước khi sửa.');
}
function parsePartner(S, v) {
  const m = /^(nv|ncc|kh|hv):(.+)$/.exec(String(v || '')); if (!m) return null;
  const p = { k: m[1], id: m[2] }; if (D.partnerName(S, p) === '?') throw bad('Đối tượng không tồn tại.');
  return p;
}
function leafAcc(S, no, label) { if (!D.isLeaf(S, String(no || ''))) throw bad((label || 'Tài khoản') + ' "' + (no || '') + '" không hợp lệ (phải là tài khoản chi tiết).'); return String(no); }
function bankOf(S, id) { if (!S.acct.banks.some((b) => b.id === id)) throw bad('Chọn tài khoản ngân hàng.'); return id; }
function checkMoney(S) { const m = D.negativeMoney(S); if (m) throw bad(m + ' Không thể ghi sổ.'); }

A.ktVoucherSave = (c, f) => {
  c.need('kt.voucher'); const S = c.S, T = D.VTYPES[f.type];
  if (!T) throw bad('Loại chứng từ không hợp lệ.');
  const date = DATE.test(f.date) ? f.date : today(S); openPeriod(c, date);
  let old = null;
  if (f.id) { old = byId(S.acct.vouchers, f.id); if (!old || old.source) throw bad('Không sửa được chứng từ này.'); if (old.posted) throw bad('Chứng từ đã ghi sổ. Bỏ ghi trước khi sửa.'); openPeriod(c, old.date); }
  const p = parsePartner(S, f.partner);
  const bank = (T.money === '1121' || f.type === 'CTNB') ? bankOf(S, f.bank) : (S.acct.banks.some((b) => b.id === f.bank) ? f.bank : '');
  const desc = str(f.desc, 300), reason = str(f.reason, 120) || D.REASONS[f.type][0][0];
  const lines = [];
  if (f.type === 'CTNB') {
    const to = bankOf(S, f.bank2); if (to === bank) throw bad('Tài khoản chuyển đi và nhận phải khác nhau.');
    const amt = int(f.l0_amt); if (!(amt > 0)) throw bad('Số tiền không hợp lệ.');
    lines.push({ desc: desc || 'Chuyển tiền nội bộ', dr: '1121', drB: to, cr: '1121', crB: bank, amt });
  } else {
    for (let i = 0; i < 30; i++) {
      const raw = f['l' + i + '_amt']; if (raw === undefined || raw === '' || raw === null) continue;
      const amt = int(raw); if (!(amt > 0)) throw bad('Dòng ' + (i + 1) + ': số tiền phải lớn hơn 0.');
      const ld = str(f['l' + i + '_desc'], 200) || desc || reason;
      const cls = byId(S.classes, f['l' + i + '_cls']) ? f['l' + i + '_cls'] : '';
      let l;
      if (f.type === 'NVK') {
        l = { dr: leafAcc(S, f['l' + i + '_dr'], 'TK Nợ'), cr: leafAcc(S, f['l' + i + '_cr'], 'TK Có'), amt, desc: ld };
        if (/^11[12]/.test(l.dr) || /^11[12]/.test(l.cr)) throw bad('Nghiệp vụ có tiền mặt / tiền gửi hãy lập ở phân hệ Quỹ hoặc Ngân hàng.');
      } else {
        const acc = leafAcc(S, f['l' + i + '_acc'], 'Tài khoản dòng ' + (i + 1));
        const fixed = T.money || T.fixed;
        if (acc === fixed) throw bad('Dòng ' + (i + 1) + ': tài khoản đối ứng trùng tài khoản của chứng từ.');
        if (T.fixed && /^11[12]/.test(acc)) throw bad('Dòng ' + (i + 1) + ': không dùng tài khoản tiền ở chứng từ mua / bán.');
        l = T.side === 'dr' ? { dr: fixed, cr: acc, amt, desc: ld } : { dr: acc, cr: fixed, amt, desc: ld };
        if (T.money === '1121') l[T.side === 'dr' ? 'drB' : 'crB'] = bank;
        if (acc === '1121') { if (!bank) throw bad('Chọn tài khoản ngân hàng.'); l[T.side === 'dr' ? 'crB' : 'drB'] = bank; }
        if (T.vat) { const vr = Number(f['l' + i + '_vat']) || 0; if (vr < 0 || vr > 20) throw bad('Thuế suất GTGT không hợp lệ.');
          if (vr > 0) { lines.push(cls ? Object.assign(l, { cls }) : l); const va = Math.round(amt * vr / 100); l = T.side === 'dr' ? { dr: fixed, cr: T.vat, amt: va, desc: 'Thuế GTGT ' + vr + '%' } : { dr: T.vat, cr: fixed, amt: va, desc: 'Thuế GTGT ' + vr + '%' }; } }
      }
      if (cls) l.cls = cls;
      lines.push(l);
    }
  }
  if (!lines.length) throw bad('Nhập ít nhất một dòng hạch toán.');
  const need = lines.map((l) => D.partnerReq(l.dr) || D.partnerReq(l.cr)).find(Boolean);
  if (need && !p) throw bad('Chứng từ có tài khoản công nợ / tạm ứng / lương: hãy chọn đối tượng (' + D.PARTNER_KINDS[need] + ').');
  const v = old || { id: uid('v'), type: f.type, no: D.nextNo(S, f.type), by: c.me.name, created: today(S) };
  Object.assign(v, { date, reason, p, desc: desc || reason, bank, lines, posted: !!f.post && !!c.perms['kt.post'] });
  if (!old) S.acct.vouchers.push(v);
  if (v.posted) checkMoney(S);
  c.audit((old ? 'Sửa' : 'Lập') + ' ' + T.name.toLowerCase() + ' ' + v.no + ' · ' + fmt(D.voucherTotal(v)) + ' ₫' + (v.posted ? ' · ghi sổ' : ''));
  return { msg: (old ? 'Đã sửa ' : 'Đã lập ') + v.no + (v.posted ? ' và ghi sổ' : ' (chưa ghi sổ)'), vid: v.id };
};
A.ktPost = (c, f) => {
  c.need('kt.post'); const v = byId(c.S.acct.vouchers, f.id);
  if (!v) throw bad('Không tìm thấy chứng từ (chứng từ học phí tự sinh luôn được ghi sổ).');
  openPeriod(c, v.date);
  if (!v.no) v.no = D.nextNo(c.S, v.type);
  v.posted = !!f.post; if (v.posted) checkMoney(c.S);
  c.audit((v.posted ? 'Ghi sổ ' : 'Bỏ ghi ') + v.no);
  return { msg: (v.posted ? 'Đã ghi sổ ' : 'Đã bỏ ghi ') + v.no };
};
A.ktDelete = (c, f) => {
  const v = byId(c.S.acct.vouchers, f.id); if (!v) throw bad('Không tìm thấy chứng từ.');
  c.need(v.source && v.source !== 'salarypay' ? 'kt.close' : 'kt.voucher');
  openPeriod(c, v.date);
  if (v.posted && !(v.source && v.source !== 'salarypay')) throw bad('Chứng từ đã ghi sổ. Bỏ ghi trước khi xóa.');
  c.S.acct.vouchers = c.S.acct.vouchers.filter((x) => x.id !== v.id);
  c.audit('Xóa chứng từ ' + (v.no || v.desc)); return { msg: 'Đã xóa chứng từ' };
};
A.ktRun = (c, f) => {
  c.need('kt.close'); const S = c.S, m = f.month; if (!MONTH.test(m)) throw bad('Kỳ không hợp lệ.');
  openPeriod(c, D.monthEnd(m));
  let v;
  if (f.kind === 'alloc') {
    if (S.acct.vouchers.some((x) => x.source === 'alloc' && x.period > m)) throw bad('Đã phân bổ tháng sau. Xóa phân bổ các tháng sau trước khi chạy lại tháng này.');
    v = D.putSystemVoucher(S, D.buildAllocation(S, m));
  } else if (f.kind === 'payroll') {
    if (!(S.rankings[m] && S.rankings[m].locked)) throw bad('Phân hạng ' + m + ' chưa chốt nên bảng lương chưa khóa. HCNS chốt phân hạng trước.');
    v = D.putSystemVoucher(S, D.buildPayrollVoucher(S, m));
  } else if (f.kind === 'close') {
    v = D.putSystemVoucher(S, D.buildClosing(S, m));
  } else if (f.kind === 'salarypay') {
    if (!D.sysVoucher(S, 'payroll', m)) throw bad('Chưa hạch toán lương tháng ' + m + '.');
    const old = D.sysVoucher(S, 'salarypay', m); if (old && old.posted) throw bad('Ủy nhiệm chi trả lương tháng này đã ghi sổ.');
    const date = DATE.test(f.date) ? f.date : today(S); openPeriod(c, date);
    v = D.buildSalaryPayment(S, m, bankOf(S, f.bank || S.acct.banks[0].id), date); v.no = old ? old.no : D.nextNo(S, 'UNC'); v.by = c.me.name;
    D.putSystemVoucher(S, v);
  } else throw bad('Nghiệp vụ không hợp lệ.');
  const total = D.voucherTotal(v);
  c.audit(D.SYS_SOURCES[f.kind] + ' ' + m + ' · ' + fmt(total) + ' ₫');
  return { msg: D.SYS_SOURCES[f.kind] + ' ' + m + (v.lines.length ? ': ' + v.lines.length + ' dòng, ' + fmt(total) + ' ₫' : ': không có phát sinh') };
};
A.ktLock = (c, f) => {
  c.need('kt.lock'); const S = c.S, m = f.month; if (!MONTH.test(m)) throw bad('Kỳ không hợp lệ.');
  if (f.lock) {
    if (S.acct.lockedTo && m <= S.acct.lockedTo) throw bad('Kỳ ' + m + ' đã khóa.');
    const end = D.monthEnd(m), un = S.acct.vouchers.filter((v) => !v.posted && v.date <= end);
    if (un.length) throw bad('Còn ' + un.length + ' chứng từ chưa ghi sổ đến hết kỳ ' + m + ' (' + un.slice(0, 3).map((v) => v.no || v.desc).join(', ') + '…).');
    if (!D.sysVoucher(S, 'close', m)) throw bad('Chưa kết chuyển lãi lỗ tháng ' + m + '.');
    S.acct.lockedTo = m;
  } else {
    if (!S.acct.lockedTo || m > S.acct.lockedTo) throw bad('Kỳ ' + m + ' chưa khóa.');
    S.acct.lockedTo = D.prevMonth(m) < S.acct.start.slice(0, 7) ? '' : D.prevMonth(m);
  }
  c.audit((f.lock ? 'Khóa sổ đến hết ' : 'Mở khóa sổ từ ') + m);
  return { msg: f.lock ? 'Đã khóa sổ đến hết tháng ' + m : 'Đã mở khóa sổ từ tháng ' + m };
};
A.ktCatalog = (c, f) => {
  c.need('kt.catalog'); const S = c.S, a = S.acct;
  if (f.kind === 'account') {
    const parent = String(f.parent || ''), no = String(f.no || '').trim(), name = str(f.name, 120);
    if (!D.acctOf(S, parent)) throw bad('Tài khoản cha không tồn tại.');
    if (!/^\d{4,6}$/.test(no) || no.indexOf(parent) !== 0 || no === parent) throw bad('Số tài khoản con phải bắt đầu bằng ' + parent + ' và dài hơn.');
    if (D.acctOf(S, no)) throw bad('Số tài khoản đã tồn tại.'); if (!name) throw bad('Nhập tên tài khoản.');
    if (D.isLeaf(S, parent) && D.allVouchers(S).some((v) => v.lines.some((l) => l.dr === parent || l.cr === parent))) throw bad('Tài khoản ' + parent + ' đã có phát sinh, không mở thêm tài khoản con được.');
    a.accounts.push({ no, name, parent }); a.accounts.sort((x, y) => (x.no < y.no ? -1 : 1));
    c.audit('Thêm tài khoản ' + no + ' ' + name); return { msg: 'Đã thêm tài khoản ' + no };
  }
  const name = str(f.name, 160); if (!name) throw bad('Nhập tên.');
  if (f.kind === 'bank') { a.banks.push({ id: uid('bk'), name, no: str(f.no, 40) }); }
  else if (f.kind === 'supplier' || f.kind === 'customer') {
    const tax = str(f.tax, 14); if (tax && !/^\d{10}(-\d{3})?$/.test(tax)) throw bad('Mã số thuế phải có 10 số (hoặc 10 số-3 số).');
    (f.kind === 'supplier' ? a.suppliers : a.customers).push({ id: uid(f.kind === 'supplier' ? 'ncc' : 'kh'), name, tax, note: str(f.note, 120) });
  } else throw bad('Danh mục không hợp lệ.');
  c.audit('Thêm danh mục ' + f.kind + ': ' + name); return { msg: 'Đã thêm ' + name };
};

/* ---------- Hệ thống ---------- */
A.settings = (c, f) => {
  c.need('sys.settings'); const s = c.S.settings;
  ['commissionRate', 'bhRate', 'selfDeduct', 'depDeduct'].forEach((k) => { const v = Number(f[k]); if (!Number.isFinite(v) || v < 0) throw bad('Giá trị ' + k + ' không hợp lệ.'); s[k] = v; });
  s.today = DATE.test(f.today) ? f.today : '';
  if (/^#[0-9a-fA-F]{6}$/.test(f.brand || '')) s.brand = f.brand;
  s.demoMode = !!f.demoMode;
  c.audit('Sửa tham số hệ thống'); return { msg: 'Đã lưu tham số' };
};
A.userSave = (c, f) => {
  c.need('sys.users'); const S = c.S;
  const roles = Object.keys(S.roles).filter((r) => f['role_' + r]); if (!roles.length) throw bad('Chọn ít nhất 1 vai trò.');
  const email = str(f.email, 120).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Email không hợp lệ.');
  if (S.users.some((u) => u.email.toLowerCase() === email && u.id !== f.id)) throw bad('Email đã được dùng.');
  if (roles.includes('tvv') && !f.empId) throw bad('Tư vấn viên cần liên kết với một nhân sự.');
  if (f.empId && !byId(S.employees, f.empId)) throw bad('Nhân sự không tồn tại.');
  const u = f.id ? byId(S.users, f.id) : { id: uid('u'), active: true }; if (!u) throw bad('Tài khoản không tồn tại.');
  if (f.id && (u.roles || []).includes('admin') && !roles.includes('admin') && activeAdmins(S) < 2) throw bad('Phải còn ít nhất 1 Quản trị viên.');
  if (!f.id && !f.password) throw bad('Đặt mật khẩu cho tài khoản mới.');
  if (f.password) { if (String(f.password).length < 8) throw bad('Mật khẩu tối thiểu 8 ký tự.'); u.passwordHash = hashPassword(f.password); u.mustChangePassword = true; destroyUserSessions(u.id); }
  Object.assign(u, { name: str(f.name, 120) || email, email, roles, empId: f.empId || '', blockScope: D.BLOCKS[f.blockScope] ? f.blockScope : '' });
  if (!f.id) S.users.push(u);
  c.audit((f.id ? 'Sửa' : 'Tạo') + ' tài khoản ' + email + ' · vai trò: ' + roles.map((r) => S.roles[r].name).join(', ') + (f.password ? ' · đặt lại mật khẩu' : ''));
  return { msg: 'Đã lưu tài khoản' };
};
A.userToggle = (c, f) => {
  c.need('sys.users'); const u = byId(c.S.users, f.id); if (!u) throw bad('Không tìm thấy tài khoản.');
  if (u.id === c.me.id) throw bad('Không tự khóa tài khoản của mình.');
  if (u.active && (u.roles || []).includes('admin') && activeAdmins(c.S) < 2) throw bad('Phải còn ít nhất 1 Quản trị viên hoạt động.');
  u.active = !u.active; if (!u.active) destroyUserSessions(u.id);
  c.audit((u.active ? 'Mở khóa' : 'Khóa') + ' tài khoản ' + u.email); return { msg: u.active ? 'Đã mở khóa' : 'Đã khóa' };
};
A.rolePerm = (c, f) => {
  c.need('sys.users'); const R = c.S.roles[f.role]; if (!R) throw bad('Vai trò không tồn tại.');
  if (R.locked) throw bad('Không sửa được vai trò Quản trị viên.');
  if (!D.allPerms().includes(f.perm)) throw bad('Quyền không hợp lệ.');
  const i = R.perms.indexOf(f.perm); if (f.on && i < 0) R.perms.push(f.perm); if (!f.on && i >= 0) R.perms.splice(i, 1);
  c.audit((f.on ? 'Cấp' : 'Thu hồi') + ' quyền ' + f.perm + ' cho vai trò ' + R.name); return { msg: 'Đã cập nhật quyền của ' + R.name };
};
A.roleAdd = (c, f) => {
  c.need('sys.users'); const name = str(f.name, 60); if (!name) throw bad('Nhập tên vai trò.');
  c.S.roles['r' + crypto.randomBytes(3).toString('hex')] = { name, desc: 'Vai trò tùy chỉnh', perms: [] };
  c.audit('Thêm vai trò ' + name); return { msg: 'Đã thêm vai trò' };
};
A.changePassword = (c, f) => {
  const u = byId(c.S.users, c.me.id);
  if (!verifyPassword(f.old, u.passwordHash)) throw bad('Mật khẩu hiện tại không đúng.');
  if (String(f.new || '').length < 8) throw bad('Mật khẩu mới tối thiểu 8 ký tự.');
  if (f.new !== f.new2) throw bad('Nhập lại mật khẩu mới không khớp.');
  u.passwordHash = hashPassword(f.new); u.mustChangePassword = false;
  c.audit('Đổi mật khẩu'); return { msg: 'Đã đổi mật khẩu' };
};
A.exportLog = (c, f) => { c.need('bl.export'); c.audit('Xuất bảng lương ' + str(f.month, 7)); return {}; };
const KEEP = ['users', 'roles', 'audit'];
A.dataImport = (c, f) => {
  c.need('sys.data'); const d = f.data;
  if (!d || !Array.isArray(d.employees) || !Array.isArray(d.enrollments) || !Array.isArray(d.receipts)) throw bad('File dữ liệu không hợp lệ.');
  Object.keys(d).forEach((k) => { if (!KEEP.includes(k)) c.S[k] = d[k]; });
  c.audit('Nhập dữ liệu từ file JSON (giữ nguyên tài khoản & phân quyền)'); return { msg: 'Đã nhập dữ liệu' };
};
A.dataReset = (c) => {
  c.need('sys.data'); const fresh = D.seed();
  Object.keys(fresh).forEach((k) => { if (!KEEP.includes(k)) c.S[k] = fresh[k]; });
  c.audit('Khôi phục dữ liệu mẫu (giữ nguyên tài khoản & phân quyền)'); return { msg: 'Đã khôi phục dữ liệu mẫu' };
};

function run(S, me, type, payload) {
  const fn = Object.prototype.hasOwnProperty.call(A, type) ? A[type] : null;
  if (!fn) throw new HttpError(400, 'Thao tác không tồn tại: ' + type);
  return fn(ctx(S, me), payload || {}) || {};
}

module.exports = { run, HttpError, actions: Object.keys(A) };
