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
  if (f.quit && en.status !== 'Thôi học' && en.status !== 'Chấm dứt HĐ') {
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
  let reason = str(f.reason), extra = '';
  if (to === 'Thôi học') {
    if (!D.QUIT_REASONS.includes(f.quitReason)) throw bad('Chọn lý do thôi học.');
    reason = f.quitReason + (reason ? ' – ' + reason : '');
  }
  let term = null;
  if (to === 'Chấm dứt HĐ') {
    if (!D.TERM_REASONS.includes(f.termReason)) throw bad('Chọn lý do chấm dứt hợp đồng.');
    const studied = int(f.keep), pen = f.penalty === '' || f.penalty == null ? 0 : int(f.penalty);
    if (!(studied >= 0) || studied > en.payable) throw bad('Học phí theo thời gian đã học phải từ 0 đến ' + en.payable + ' ₫.');
    if (!(pen >= 0)) throw bad('Phí phạt / bồi thường không hợp lệ.');
    const net = D.netPaid(S, en);
    term = { date, reason: f.termReason, by: D.TERM_BY.includes(f.termBy) ? f.termBy : 'Hai bên', studied, penalty: pen, keep: studied + pen, note: str(f.reason, 300), contractNo: str(f.contractNo, 40), netAtTerm: net };
    reason = f.termReason + (reason ? ' – ' + reason : '');
    extra = ' · thanh lý: học viên chịu ' + (studied + pen).toLocaleString('vi-VN') + ' ₫, đã đóng ' + net.toLocaleString('vi-VN') + ' ₫ → ' + (net > studied + pen ? 'phải hoàn ' + (net - studied - pen).toLocaleString('vi-VN') : net < studied + pen ? 'còn phải thu ' + (studied + pen - net).toLocaleString('vi-VN') : 'đã đủ') + ' ₫';
  }
  if (!reason) throw bad('Nhập lý do.');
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
  if (term) { en.term = term; delete en.reserve; }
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
  Object.assign(e, { name, dept: str(f.dept, 80), block: f.block, defaultRank: /^L[1-5]$/.test(f.defaultRank) ? f.defaultRank : 'L3', dependents: Math.max(0, int(f.dependents) || 0), boSalary: Math.max(0, int(f.boSalary) || 0), leftDate: DATE.test(f.leftDate) ? f.leftDate : '' });
  if (!f.id) c.S.employees.push(e);
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' nhân sự ' + name);
  return { msg: 'Đã lưu nhân sự' };
};
A.rankSet = (c, f) => {
  c.need('ph.edit');
  const S = c.S; if (!MONTH.test(f.month)) throw bad('Kỳ không hợp lệ.');
  const e = byId(S.employees, f.empId); if (!e) throw bad('Nhân sự không tồn tại.');
  const sc = D.scopeBlocks(c.me); if (sc.length && !c.perms['ns.view'] && !sc.includes(e.block)) throw new HttpError(403, 'Bạn chỉ được phân hạng khối ' + sc.map((k) => D.BLOCKS[k]).join(', ') + '.');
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
  if (f.post && v.source !== 'misa' && inMisa(c.S, v.date)) throw bad('Từ ' + c.S.acct.misa.from + ' sổ kế toán lấy từ MISA. Hãy lập chứng từ này trên MISA rồi nhập sang, tránh ghi trùng.');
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
  if (inMisa(S, D.monthEnd(m))) throw bad('Kỳ ' + m + ' lấy sổ từ MISA: phân bổ doanh thu, hạch toán lương, khấu hao và kết chuyển đã làm trên MISA.');
  let v;
  if (f.kind === 'alloc') {
    if (S.acct.vouchers.some((x) => x.source === 'alloc' && x.period > m)) throw bad('Đã phân bổ tháng sau. Xóa phân bổ các tháng sau trước khi chạy lại tháng này.');
    v = D.putSystemVoucher(S, D.buildAllocation(S, m));
  } else if (f.kind === 'payroll') {
    if (!(S.rankings[m] && S.rankings[m].locked)) throw bad('Phân hạng ' + m + ' chưa chốt nên bảng lương chưa khóa. HCNS chốt phân hạng trước.');
    v = D.putSystemVoucher(S, D.buildPayrollVoucher(S, m));
  } else if (f.kind === 'hc') {
    if (!S.hc) throw bad('Chưa có dữ liệu Hành chính.');
    v = D.putSystemVoucher(S, D.buildHcVoucher(S, m));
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
    const end = D.monthEnd(m), misa = inMisa(S, end), un = S.acct.vouchers.filter((v) => !v.posted && v.date <= end && !(misa && v.date >= S.acct.misa.from));
    if (misa && !S.acct.vouchers.some((v) => v.source === 'misa' && v.date.slice(0, 7) === m)) throw bad('Chưa nhập dữ liệu MISA của tháng ' + m + '.');
    if (un.length) throw bad('Còn ' + un.length + ' chứng từ chưa ghi sổ đến hết kỳ ' + m + ' (' + un.slice(0, 3).map((v) => v.no || v.desc).join(', ') + '…).');
    if (!misa && !D.sysVoucher(S, 'close', m)) throw bad('Chưa kết chuyển lãi lỗ tháng ' + m + '.');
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
  Object.assign(u, { name: str(f.name, 120) || email, email, roles, empId: f.empId || '', blockScope: D.SCOPE_OPTS.some((o) => o[0] === f.blockScope) ? f.blockScope : '' });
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

/* ====================== HÀNH CHÍNH (GĐ3) ====================== */
const HC = (c) => { if (!c.S.hc) throw bad('Chưa có dữ liệu Hành chính.'); return c.S.hc; };
const money = (v, label) => { const n = int(v); if (!(n >= 0)) throw bad(label + ' không hợp lệ.'); return n; };
const dateOr = (v, S) => (DATE.test(v) ? v : today(S));
const branchOk = (H, b) => { if (!H.branches.includes(b)) throw bad('Chi nhánh không hợp lệ.'); return b; };
function supplierOf(S, id) { const s = S.acct && byId(S.acct.suppliers, id); if (!s) throw bad('Chọn nhà cung cấp.'); return s; }
/* Đẩy chứng từ (chưa ghi sổ) sang kế toán */
function pushVoucher(c, v) {
  const S = c.S; if (!S.acct) throw bad('Chưa có phân hệ kế toán.');
  if (D.isLocked(S, v.date)) throw bad('Kỳ ' + v.date.slice(0, 7) + ' đã khóa sổ, chọn ngày khác.');
  v.id = uid('v'); v.no = D.nextNo(S, v.type); v.by = c.me.name; S.acct.vouchers.push(v); return v;
}
function assetOf(c, id) { const a = byId(HC(c).assets, id); if (!a) throw bad('Không tìm thấy tài sản.'); return a; }
function empName(S, id) { const e = byId(S.employees, id); return e ? e.name : ''; }
function parseLines(f, keys) { // l{i}_<key>
  const out = []; for (let i = 0; i < 30; i++) { if (f['l' + i + '_' + keys[0]] === undefined) continue; const o = {}; keys.forEach((k) => { o[k] = f['l' + i + '_' + k]; }); out.push(o); } return out;
}

A.hcAsset = (c, f) => {
  c.need('hc.asset'); const S = c.S, H = HC(c);
  const name = str(f.name, 120); if (!name) throw bad('Nhập tên tài sản.');
  const cost = money(f.cost, 'Nguyên giá'), months = int(f.months); if (!(months >= 1 && months <= 600)) throw bad('Số tháng khấu hao / phân bổ từ 1 đến 600.');
  if (!DATE.test(f.buyDate)) throw bad('Nhập ngày mua.');
  const kind = f.kind === 'TSCĐ' || f.kind === 'CCDC' ? f.kind : (cost >= H.settings.tscdMin ? 'TSCĐ' : 'CCDC');
  const a = f.id ? assetOf(c, f.id) : { id: uid('a'), log: [], status: 'Trong kho' };
  if (f.id && (a.cost !== cost || a.months !== months || a.buyDate !== f.buyDate) && S.acct && S.acct.lockedTo && a.buyDate.slice(0, 7) <= S.acct.lockedTo) throw bad('Tài sản đã khấu hao trong kỳ đã khóa sổ, không sửa nguyên giá / thời gian được.');
  Object.assign(a, { name, kind, group: D.ASSET_GROUPS.includes(f.group) ? f.group : 'Khác', serial: str(f.serial, 60), supplier: str(f.supplier, 20), buyDate: f.buyDate, cost, months,
    warrantyTo: DATE.test(f.warrantyTo) ? f.warrantyTo : '', branch: branchOk(H, f.branch), maintEvery: Math.max(0, int(f.maintEvery) || 0) });
  if (!f.id) { a.code = (kind === 'TSCĐ' ? 'TS' : 'CC') + '-' + String(H.assets.length + 1).padStart(4, '0'); a.roomId = ''; a.holder = ''; a.log.push({ date: f.buyDate, by: c.me.name, text: 'Ghi tăng ' + kind + ' – ' + a.branch }); H.assets.push(a); }
  else a.log.push({ date: today(S), by: c.me.name, text: 'Sửa thông tin tài sản' });
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' tài sản ' + a.code + ' ' + name);
  return { msg: 'Đã lưu tài sản ' + a.code };
};
A.hcAssetOp = (c, f) => {
  c.need('hc.asset'); const S = c.S, H = HC(c), a = assetOf(c, f.id), date = dateOr(f.date, S), note = str(f.note, 300);
  if (['Đã thanh lý', 'Mất'].includes(a.status)) throw bad('Tài sản đã ' + a.status.toLowerCase() + '.');
  let text = '';
  switch (f.op) {
    case 'assign': {
      if (f.holder) { if (!byId(S.employees, f.holder)) throw bad('Nhân viên không tồn tại.'); a.holder = f.holder; a.roomId = ''; text = 'Cấp phát cho ' + empName(S, f.holder); }
      else if (f.roomId) { const r = D.hcRoom(S, f.roomId); if (!r || r.branch !== a.branch) throw bad('Phòng phải thuộc chi nhánh ' + a.branch + '.'); a.roomId = r.id; a.holder = ''; text = 'Cấp phát cho phòng ' + r.name; }
      else throw bad('Chọn người nhận hoặc phòng.');
      a.status = 'Đang dùng'; break;
    }
    case 'recall': { const k = H.rooms.find((r) => r.branch === a.branch && r.type === 'Kho'); text = 'Thu hồi' + (a.holder ? ' từ ' + empName(S, a.holder) : '') + ' về kho'; a.holder = ''; a.roomId = k ? k.id : ''; a.status = 'Trong kho'; break; }
    case 'transfer': { const b = branchOk(H, f.branch); if (b === a.branch) throw bad('Chọn chi nhánh khác.'); text = 'Điều chuyển ' + a.branch + ' → ' + b; a.branch = b; a.holder = ''; const k = H.rooms.find((r) => r.branch === b && r.type === 'Kho'); a.roomId = k ? k.id : ''; a.status = 'Trong kho'; break; }
    case 'repair': a.status = 'Đang sửa'; text = 'Gửi sửa chữa'; break;
    case 'broken': a.status = 'Hỏng'; text = 'Báo hỏng'; break;
    case 'repaired': case 'maint': {
      const cost = f.cost ? money(f.cost, 'Chi phí') : 0;
      if (f.op === 'repaired') { a.status = a.holder || a.roomId ? 'Đang dùng' : 'Trong kho'; text = 'Sửa xong'; } else { a.lastMaint = date; text = 'Bảo trì định kỳ'; }
      H.maint.push({ id: uid('bt'), assetId: a.id, kind: f.op === 'maint' ? 'Bảo trì định kỳ' : 'Sửa chữa', date, cost, supplier: f.supplier || '', note, by: c.me.name });
      if (cost > 0) { supplierOf(S, f.supplier); const v = pushVoucher(c, { type: 'MDV', date, reason: 'Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)', p: { k: 'ncc', id: f.supplier }, desc: text + ' ' + a.code + ' ' + a.name, posted: false, from: 'hc', ref: a.id, lines: [{ dr: '6427', cr: '331', amt: cost, desc: text + ' ' + a.code }] }); text += ' · chi phí ' + fmt(cost) + ' ₫ (chứng từ ' + v.no + ' chờ kế toán ghi sổ)'; }
      break;
    }
    case 'dispose': case 'lost': {
      if (S.acct && D.isLocked(S, date)) throw bad('Kỳ ' + date.slice(0, 7) + ' đã khóa sổ.');
      a.disposed = { date, kind: f.op === 'lost' ? 'Mất' : 'Thanh lý', note }; a.status = f.op === 'lost' ? 'Mất' : 'Đã thanh lý'; a.holder = ''; text = a.disposed.kind; break;
    }
    default: throw bad('Thao tác không hợp lệ.');
  }
  a.log.push({ date, by: c.me.name, text: text + (note ? ' · ' + note : '') });
  c.audit(a.code + ': ' + text);
  return { msg: a.code + ': ' + text };
};

A.hcItem = (c, f) => {
  c.need('hc.stock'); const H = HC(c), name = str(f.name, 120); if (!name) throw bad('Nhập tên vật tư.');
  const it = f.id ? byId(H.items, f.id) : { id: uid('i'), code: 'VT-' + String(H.items.length + 1).padStart(3, '0') }; if (!it) throw bad('Không tìm thấy vật tư.');
  Object.assign(it, { name, unit: str(f.unit, 30) || 'cái', min: Math.max(0, int(f.min) || 0), price: money(f.price || 0, 'Đơn giá') });
  if (!f.id) H.items.push(it); c.audit((f.id ? 'Sửa' : 'Thêm') + ' vật tư ' + name); return { msg: 'Đã lưu vật tư' };
};
function moveLines(S, f, needPrice) {
  const ls = parseLines(f, ['item', 'qty', 'price']).filter((l) => l.item && int(l.qty) > 0).map((l) => {
    const it = D.hcItem(S, l.item); if (!it) throw bad('Vật tư không tồn tại.');
    return { itemId: it.id, qty: int(l.qty), price: needPrice ? money(l.price || it.price, 'Đơn giá') : undefined };
  });
  if (!ls.length) throw bad('Nhập ít nhất một dòng vật tư có số lượng.'); return ls;
}
function checkStock(S, branch, lines, date) {
  const st = D.stock(S, branch); lines.forEach((l) => { if (st[l.itemId] < l.qty) throw bad(D.hcItem(S, l.itemId).name + ': tồn kho ' + branch + ' chỉ còn ' + st[l.itemId] + '.'); });
}
A.hcMove = (c, f) => {
  c.need('hc.stock'); const S = c.S, H = HC(c), type = f.type; if (!['nhap', 'xuat', 'chuyen'].includes(type)) throw bad('Loại phiếu không hợp lệ.');
  const date = dateOr(f.date, S); if (S.acct && D.isLocked(S, date)) throw bad('Kỳ ' + date.slice(0, 7) + ' đã khóa sổ.');
  const m = { id: uid('mv'), type, date, branch: branchOk(H, f.branch), by: c.me.name, ref: str(f.ref, 120), lines: moveLines(S, f, type === 'nhap') };
  if (type === 'xuat') { m.dept = str(f.dept, 60); if (!m.dept) throw bad('Chọn phòng ban nhận.'); }
  if (type === 'chuyen') { m.toBranch = branchOk(H, f.toBranch); if (m.toBranch === m.branch) throw bad('Kho nhận phải khác kho xuất.'); }
  if (type !== 'nhap') checkStock(S, m.branch, m.lines, date);
  if (type === 'xuat') m.lines.forEach((l) => { l.price = D.avgPrice(S, l.itemId, date); });
  m.no = D.hcNo(S, type === 'nhap' ? 'PN' : type === 'xuat' ? 'PX' : 'PCK'); H.moves.push(m);
  c.audit('Lập ' + m.no + ' (' + m.lines.length + ' dòng)'); return { msg: 'Đã lập phiếu ' + m.no };
};
A.hcQuota = (c, f) => {
  c.need('hc.stock'); const H = HC(c), dept = str(f.dept, 60); if (!dept) throw bad('Chọn phòng ban.');
  H.quotas[dept] = money(f.quota, 'Định mức'); c.audit('Định mức VPP ' + dept + ': ' + fmt(H.quotas[dept]) + ' ₫/tháng'); return { msg: 'Đã lưu định mức' };
};
A.hcReq = (c, f) => {
  c.need('hc.request'); const S = c.S, H = HC(c);
  const lines = parseLines(f, ['item', 'qty']).filter((l) => l.item && int(l.qty) > 0).map((l) => { if (!D.hcItem(S, l.item)) throw bad('Vật tư không tồn tại.'); return { itemId: l.item, qty: int(l.qty) }; });
  if (!lines.length) throw bad('Chọn ít nhất một vật tư.');
  const e = byId(S.employees, c.me.empId), dept = str(f.dept, 60) || (e && e.dept) || ''; if (!dept) throw bad('Chọn phòng ban.');
  const r = { id: uid('rq'), no: D.hcNo(S, 'DN'), date: today(S), by: c.me.id, byName: c.me.name, empId: c.me.empId || '', dept, branch: branchOk(H, f.branch), note: str(f.note, 300), lines, status: 'Chờ duyệt' };
  H.requests.push(r); c.audit('Gửi đề nghị cấp phát ' + r.no); return { msg: 'Đã gửi đề nghị ' + r.no + ', chờ trưởng bộ phận duyệt' };
};
A.hcReqAct = (c, f) => {
  const S = c.S, H = HC(c), r = byId(H.requests, f.id); if (!r) throw bad('Không tìm thấy đề nghị.'); const d = today(S);
  if (f.act === 'approve' || f.act === 'reject') {
    c.need('hc.approve1'); if (r.status !== 'Chờ duyệt') throw bad('Đề nghị không ở trạng thái chờ duyệt.');
    r.status = f.act === 'approve' ? 'Đã duyệt' : 'Từ chối'; r.approvedBy = c.me.name; r.approvedAt = d; r.reason = str(f.reason, 200);
  } else if (f.act === 'issue') {
    c.need('hc.stock'); if (r.status !== 'Đã duyệt') throw bad('Chỉ xuất kho đề nghị đã duyệt.');
    if (S.acct && D.isLocked(S, d)) throw bad('Kỳ hiện tại đã khóa sổ.');
    checkStock(S, r.branch, r.lines, d);
    const m = { id: uid('mv'), no: D.hcNo(S, 'PX'), type: 'xuat', date: d, branch: r.branch, dept: r.dept, by: c.me.name, ref: 'Đề nghị ' + r.no, lines: r.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, price: D.avgPrice(S, l.itemId, d) })) };
    H.moves.push(m); r.status = 'Đã xuất'; r.moveId = m.id; r.issuedAt = d;
  } else if (f.act === 'cancel') {
    if (r.by !== c.me.id) c.need('hc.stock'); if (r.status !== 'Chờ duyệt') throw bad('Chỉ hủy được đề nghị đang chờ duyệt.'); r.status = 'Đã hủy';
  } else throw bad('Thao tác không hợp lệ.');
  c.audit('Đề nghị ' + r.no + ': ' + r.status); return { msg: 'Đề nghị ' + r.no + ': ' + r.status };
};

A.hcRoom = (c, f) => {
  c.need('hc.room'); const H = HC(c), name = str(f.name, 60); if (!name) throw bad('Nhập tên phòng.');
  const r = f.id ? byId(H.rooms, f.id) : { id: uid('r') }; if (!r) throw bad('Không tìm thấy phòng.');
  Object.assign(r, { name, branch: branchOk(H, f.branch), floor: str(f.floor, 30), type: D.ROOM_TYPES.includes(f.type) ? f.type : 'Phòng học', cap: Math.max(0, int(f.cap) || 0) });
  if (!f.id) H.rooms.push(r); c.audit((f.id ? 'Sửa' : 'Thêm') + ' phòng ' + name); return { msg: 'Đã lưu phòng' };
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
A.hcBook = (c, f) => {
  const S = c.S, H = HC(c), r = D.hcRoom(S, f.roomId); if (!r) throw bad('Chọn phòng.');
  if (!c.perms['hc.room']) { c.need('hc.request'); if (r.type !== 'Phòng họp') throw bad('Bạn chỉ đặt được phòng họp. Phòng học do Hành chính xếp.'); }
  if (!DATE.test(f.date) || !TIME.test(f.from) || !TIME.test(f.to) || f.from >= f.to) throw bad('Ngày, giờ bắt đầu / kết thúc không hợp lệ.');
  const title = str(f.title, 120); if (!title) throw bad('Nhập nội dung sử dụng phòng.');
  const bk = { id: uid('bk'), roomId: r.id, date: f.date, from: f.from, to: f.to, title, by: c.me.id };
  const cf = D.bookingConflicts(S, bk); if (cf.length) throw bad('Trùng lịch ' + r.name + ': ' + cf.map((x) => x.title + ' ' + x.from + '–' + x.to).join(', ') + '.');
  H.bookings.push(bk); c.audit('Đặt ' + r.name + ' ' + f.date + ' ' + f.from + '–' + f.to); return { msg: 'Đã đặt ' + r.name };
};
A.hcBookDel = (c, f) => {
  const H = HC(c), b = byId(H.bookings, f.id); if (!b) throw bad('Không tìm thấy lịch đặt.');
  if (b.by !== c.me.id) c.need('hc.room'); H.bookings = H.bookings.filter((x) => x.id !== b.id); c.audit('Hủy đặt phòng ' + b.title); return { msg: 'Đã hủy lịch đặt' };
};

A.hcContract = (c, f) => {
  c.need('hc.contract'); const S = c.S, H = HC(c), name = str(f.name, 150); if (!name) throw bad('Nhập tên hợp đồng.'); supplierOf(S, f.supplier);
  if (!DATE.test(f.start)) throw bad('Nhập ngày bắt đầu.'); if (f.end && (!DATE.test(f.end) || f.end < f.start)) throw bad('Ngày kết thúc không hợp lệ.');
  const k = f.id ? byId(H.contracts, f.id) : { id: uid('hd'), payments: [] }; if (!k) throw bad('Không tìm thấy hợp đồng.');
  Object.assign(k, { name, no: str(f.no, 40), supplier: f.supplier, type: D.CONTRACT_TYPES.includes(f.type) ? f.type : 'Khác', branch: branchOk(H, f.branch), amount: money(f.amount, 'Giá trị / tháng'), vat: [0, 5, 8, 10].includes(int(f.vat)) ? int(f.vat) : 10,
    cycle: [1, 3, 6, 12].includes(int(f.cycle)) ? int(f.cycle) : 1, start: f.start, end: f.end || '', dueDay: Math.min(28, Math.max(1, int(f.dueDay) || 5)), acc: ['6427', '6417', '154', '6428'].includes(f.acc) ? f.acc : '6427' });
  if (!f.id) { k.paidTo = D.prevMonth(f.start.slice(0, 7)); H.contracts.push(k); }
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' hợp đồng ' + name); return { msg: 'Đã lưu hợp đồng' };
};
A.hcContractPay = (c, f) => {
  c.need('hc.contract'); const S = c.S, k = byId(HC(c).contracts, f.id); if (!k) throw bad('Không tìm thấy hợp đồng.');
  const n = D.contractNext(k); if (k.end && n.period > k.end.slice(0, 7)) throw bad('Hợp đồng đã hết hạn, hãy gia hạn trước.');
  const v = pushVoucher(c, D.contractVoucher(S, k, n, dateOr(f.date, S)));
  k.paidTo = n.periodEnd; k.payments.push({ period: n.period, periodEnd: n.periodEnd, voucherId: v.id, no: v.no, date: v.date, amount: D.voucherTotal(v) });
  c.audit('Đề nghị thanh toán ' + k.name + ' ' + n.period + ' (' + v.no + ')'); return { msg: 'Đã gửi đề nghị thanh toán sang kế toán: chứng từ ' + v.no + ' (chưa ghi sổ)' };
};
A.hcContractRenew = (c, f) => {
  c.need('hc.contract'); const k = byId(HC(c).contracts, f.id); if (!k) throw bad('Không tìm thấy hợp đồng.');
  if (f.endIt) { k.ended = today(c.S); c.audit('Kết thúc hợp đồng ' + k.name); return { msg: 'Đã kết thúc hợp đồng' }; }
  if (!DATE.test(f.end) || (k.end && f.end <= k.end)) throw bad('Ngày hết hạn mới phải sau ngày hết hạn cũ.');
  k.end = f.end; if (f.amount) k.amount = money(f.amount, 'Giá trị'); delete k.ended; c.audit('Gia hạn hợp đồng ' + k.name + ' đến ' + f.end); return { msg: 'Đã gia hạn đến ' + f.end };
};

A.hcInc = (c, f) => {
  c.need('hc.request'); const S = c.S, H = HC(c), title = str(f.title, 150); if (!title) throw bad('Nhập vấn đề gặp phải.');
  const r = f.roomId ? D.hcRoom(S, f.roomId) : null; const a = f.assetId ? byId(H.assets, f.assetId) : null;
  const i = { id: uid('sc'), no: D.hcNo(S, 'SC'), date: today(S), by: c.me.id, byName: c.me.name, branch: r ? r.branch : branchOk(H, f.branch), roomId: r ? r.id : '', assetId: a ? a.id : '', title, desc: str(f.desc, 600), priority: ['Thấp', 'Trung bình', 'Cao'].includes(f.priority) ? f.priority : 'Trung bình', status: 'Mới' };
  if (f.photo && /^data:image\/(png|jpe?g|webp);base64,/.test(f.photo) && f.photo.length < 400000) i.photo = f.photo;
  H.incidents.push(i); c.audit('Báo sự cố ' + i.no + ': ' + title); return { msg: 'Đã gửi báo sự cố ' + i.no };
};
A.hcIncAct = (c, f) => {
  c.need('hc.asset'); const S = c.S, H = HC(c), i = byId(H.incidents, f.id); if (!i) throw bad('Không tìm thấy sự cố.'); const d = today(S);
  if (f.act === 'start') { if (i.status !== 'Mới') throw bad('Sự cố đã được tiếp nhận.'); i.status = 'Đang xử lý'; i.assignee = str(f.assignee, 80) || c.me.name; i.started = d; }
  else if (f.act === 'done') { if (i.status === 'Đã xong') throw bad('Sự cố đã xử lý xong.'); i.status = 'Đã xong'; i.doneAt = d; i.started = i.started || d; i.assignee = i.assignee || c.me.name; i.result = str(f.result, 400); if (!i.result) throw bad('Nhập kết quả xử lý.');
    const a = i.assetId && byId(H.assets, i.assetId); if (a && f.fixed && ['Hỏng', 'Đang sửa'].includes(a.status)) { a.status = 'Đang dùng'; a.log.push({ date: d, by: c.me.name, text: 'Sửa xong theo sự cố ' + i.no }); } }
  else throw bad('Thao tác không hợp lệ.');
  c.audit('Sự cố ' + i.no + ': ' + i.status); return { msg: 'Sự cố ' + i.no + ': ' + i.status };
};

A.hcPur = (c, f) => {
  c.need('hc.request'); const S = c.S, H = HC(c), title = str(f.title, 150); if (!title) throw bad('Nhập tên đề xuất.');
  const lines = parseLines(f, ['kind', 'name', 'qty', 'price', 'item']).filter((l) => int(l.qty) > 0 && (str(l.name) || l.item)).map((l) => {
    if (!D.PURCHASE_KINDS[l.kind]) throw bad('Loại hàng không hợp lệ.'); const it = l.kind === 'vpp' ? D.hcItem(S, l.item) : null; if (l.kind === 'vpp' && !it) throw bad('Chọn vật tư trong danh mục.');
    return { kind: l.kind, itemId: it ? it.id : undefined, name: it ? it.name : str(l.name, 120), qty: int(l.qty), price: money(l.price, 'Đơn giá dự kiến') };
  });
  if (!lines.length) throw bad('Nhập ít nhất một dòng hàng.');
  const e = byId(S.employees, c.me.empId);
  const p = { id: uid('ms'), no: D.hcNo(S, 'MS'), date: today(S), by: c.me.id, byName: c.me.name, dept: str(f.dept, 60) || (e && e.dept) || '', branch: branchOk(H, f.branch), title, reason: str(f.reason, 400), lines, status: 'Chờ duyệt', approvals: [], quotes: [], log: [] };
  p.total = D.purchaseTotal(p); p.need = D.approvalLevels(S, p.total); p.log.push({ date: p.date, by: c.me.name, text: 'Tạo đề xuất · cần ' + p.need + ' cấp duyệt' });
  H.purchases.push(p); c.audit('Đề xuất mua ' + p.no + ': ' + title + ' (' + fmt(p.total) + ' ₫)'); return { msg: 'Đã gửi đề xuất ' + p.no + ' · cần ' + p.need + ' cấp duyệt' };
};
A.hcPurAct = (c, f) => {
  const S = c.S, H = HC(c), p = byId(H.purchases, f.id); if (!p) throw bad('Không tìm thấy đề xuất.'); const d = dateOr(f.date, S); let text;
  switch (f.act) {
    case 'approve': case 'reject': {
      if (p.status !== 'Chờ duyệt') throw bad('Đề xuất không ở bước duyệt.'); const lv = p.approvals.length + 1; c.need('hc.approve' + lv);
      if (f.act === 'reject') { p.status = 'Từ chối'; text = 'Từ chối ở cấp ' + lv + ' (' + D.APPROVER[lv] + ')' + (f.reason ? ': ' + str(f.reason, 200) : ''); }
      else { p.approvals.push({ lv, by: c.me.name, date: d }); text = 'Duyệt cấp ' + lv + ' (' + D.APPROVER[lv] + ')'; if (p.approvals.length >= p.need) p.status = 'Đã duyệt'; }
      break;
    }
    case 'quote': {
      c.need('hc.buy'); if (p.status !== 'Đã duyệt') throw bad('Chỉ thêm báo giá khi đề xuất đã duyệt.'); supplierOf(S, f.supplier); if (p.quotes.length >= 3) throw bad('Tối đa 3 báo giá.');
      p.quotes.push({ supplier: f.supplier, amount: money(f.amount, 'Giá báo'), note: str(f.note, 200) }); text = 'Thêm báo giá ' + supplierOf(S, f.supplier).name; break;
    }
    case 'order': {
      c.need('hc.buy'); if (p.status !== 'Đã duyệt') throw bad('Đề xuất chưa duyệt.'); const q = p.quotes[int(f.quote)]; if (!q) throw bad('Chọn báo giá.');
      if (q.amount > p.total * 1.1 && p.need < 3) throw bad('Giá chọn vượt quá 10% dự toán, cần trình duyệt lại.');
      p.chosen = int(f.quote); p.supplier = q.supplier; p.status = 'Đã đặt hàng'; p.orderedAt = d;
      if (q.amount !== p.total) { const r = q.amount / p.total; p.lines.forEach((l) => { l.price = Math.round(l.price * r); }); p.total = D.purchaseTotal(p); }
      text = 'Đặt hàng ' + supplierOf(S, q.supplier).name + ' · ' + fmt(p.total) + ' ₫'; break;
    }
    case 'receive': {
      c.need('hc.buy'); if (p.status !== 'Đã đặt hàng') throw bad('Chưa đặt hàng.'); if (S.acct && D.isLocked(S, d)) throw bad('Kỳ ' + d.slice(0, 7) + ' đã khóa sổ.');
      const vpp = p.lines.filter((l) => l.kind === 'vpp');
      if (vpp.length) H.moves.push({ id: uid('mv'), no: D.hcNo(S, 'PN'), type: 'nhap', date: d, branch: p.branch, by: c.me.name, ref: 'Đề xuất mua ' + p.no, lines: vpp.map((l) => ({ itemId: l.itemId, qty: l.qty, price: l.price })) });
      const made = [];
      p.lines.filter((l) => l.kind === 'ccdc' || l.kind === 'tscd').forEach((l) => { for (let i = 0; i < l.qty; i++) {
        const a = { id: uid('a'), name: l.name, kind: l.kind === 'tscd' ? 'TSCĐ' : 'CCDC', group: l.group || 'Khác', serial: '', supplier: p.supplier, buyDate: d, cost: l.price, months: l.kind === 'tscd' ? 60 : 24, warrantyTo: D.addMonths(d, 12), branch: p.branch, roomId: '', holder: '', status: 'Trong kho', log: [] };
        a.code = (a.kind === 'TSCĐ' ? 'TS' : 'CC') + '-' + String(H.assets.length + 1).padStart(4, '0'); a.log.push({ date: d, by: c.me.name, text: 'Ghi tăng từ đề xuất mua ' + p.no }); H.assets.push(a); made.push(a.code); } });
      const v = pushVoucher(c, D.purchaseVoucher(S, p, d)); p.voucherId = v.id; p.receivedAt = d; p.status = 'Chờ thanh toán';
      text = 'Nhận hàng' + (vpp.length ? ', nhập kho ' + vpp.length + ' mặt hàng' : '') + (made.length ? ', ghi tăng ' + made.join(', ') : '') + '; gửi đề nghị thanh toán ' + v.no + ' sang kế toán'; break;
    }
    case 'cancel': if (p.by !== c.me.id) c.need('hc.buy'); if (!['Chờ duyệt', 'Đã duyệt'].includes(p.status)) throw bad('Không hủy được ở bước này.'); p.status = 'Đã hủy'; text = 'Hủy đề xuất'; break;
    default: throw bad('Thao tác không hợp lệ.');
  }
  p.log.push({ date: d, by: c.me.name, text }); c.audit('Mua sắm ' + p.no + ': ' + text); return { msg: p.no + ': ' + text };
};

A.hcAudit = (c, f) => {
  c.need('hc.asset'); const S = c.S, H = HC(c);
  if (f.act === 'create') { const b = branchOk(H, f.branch); if (H.audits.some((a) => a.branch === b && a.status === 'Đang kiểm')) throw bad('Chi nhánh đang có đợt kiểm kê chưa chốt.');
    const au = { id: uid('kk'), no: D.hcNo(S, 'KK'), branch: b, date: today(S), by: c.me.name, status: 'Đang kiểm', found: {} }; H.audits.unshift(au); c.audit('Mở kiểm kê ' + au.no + ' ' + b); return { msg: 'Đã mở đợt kiểm kê ' + au.no }; }
  const au = byId(H.audits, f.id); if (!au) throw bad('Không tìm thấy đợt kiểm kê.'); if (au.status !== 'Đang kiểm') throw bad('Đợt kiểm kê đã chốt.');
  if (f.act === 'scan') {
    const code = str(f.code, 40).toUpperCase().replace(/^.*[#/]TS\//, ''); const a = H.assets.find((x) => x.code === code || x.id === code); if (!a) throw bad('Không có tài sản mã ' + code + '.');
    const r = f.roomId ? D.hcRoom(S, f.roomId) : null; au.found[a.id] = { roomId: r ? r.id : a.roomId, at: today(S), by: c.me.name }; return { msg: 'Đã ghi nhận ' + a.code + ' – ' + a.name };
  }
  if (f.act === 'unscan') { delete au.found[f.assetId]; return { msg: 'Đã bỏ ghi nhận' }; }
  if (f.act === 'close') {
    const res = D.auditResult(S, au); const d = today(S);
    res.forEach((r) => { if (r.state === 'Sai vị trí' && f.fixRoom) { r.a.log.push({ date: d, by: c.me.name, text: 'Kiểm kê ' + au.no + ': cập nhật vị trí theo thực tế' }); r.a.roomId = r.at; }
      if (r.state === 'Thiếu' && f.markLost) { if (S.acct && D.isLocked(S, d)) throw bad('Kỳ hiện tại đã khóa sổ.'); r.a.status = 'Mất'; r.a.disposed = { date: d, kind: 'Mất', note: 'Không tìm thấy khi kiểm kê ' + au.no }; r.a.holder = ''; r.a.log.push({ date: d, by: c.me.name, text: 'Kiểm kê ' + au.no + ': không tìm thấy, ghi nhận mất' }); } });
    au.status = 'Đã chốt'; au.closedAt = d; au.summary = { ok: res.filter((r) => r.state === 'Khớp').length, miss: res.filter((r) => r.state === 'Thiếu').length, wrong: res.filter((r) => r.state === 'Sai vị trí').length, extra: res.filter((r) => r.state === 'Thừa').length };
    c.audit('Chốt kiểm kê ' + au.no); return { msg: 'Đã chốt kiểm kê ' + au.no };
  }
  throw bad('Thao tác không hợp lệ.');
};
A.hcSettings = (c, f) => {
  c.need('sys.settings'); const H = HC(c), a = money(f.a1, 'Ngưỡng 1'), b = money(f.a2, 'Ngưỡng 2'); if (!(a < b)) throw bad('Ngưỡng 1 phải nhỏ hơn ngưỡng 2.');
  H.settings.approve = [a, b]; H.settings.tscdMin = money(f.tscdMin, 'Ngưỡng TSCĐ'); c.audit('Sửa ngưỡng duyệt mua sắm / TSCĐ'); return { msg: 'Đã lưu' };
};

/* ---------- Chương trình & lớp ---------- */
A.ctProgram = (c, f) => {
  c.need('ct.edit'); const S = c.S, name = str(f.name, 150); if (!name) throw bad('Nhập tên chương trình.');
  const H = D.heList(S, true).find((h) => h.id === f.he); if (!H) throw bad('Chọn hệ đào tạo.');
  const he = H.id, months = int(f.months); if (!(months >= 1 && months <= 24)) throw bad('Thời lượng phân bổ doanh thu từ 1 đến 24 tháng.');
  const p = f.id ? byId(S.programs, f.id) : { id: uid('p') }; if (!p) throw bad('Không tìm thấy chương trình.');
  Object.assign(p, { name, he, type: H.short, group: str(f.group, 60) || H.groups[0] || '', partner: str(f.partner, 80), duration: str(f.duration, 60), unit: H.unit || 'khóa', months, price: money(f.price, 'Học phí'), est: !!f.est, url: /^https:\/\//.test(f.url || '') ? str(f.url, 300) : '' });
  if (!f.id) S.programs.push(p); c.audit((f.id ? 'Sửa' : 'Thêm') + ' chương trình ' + name); return { msg: 'Đã lưu chương trình' };
};
A.ctClass = (c, f) => {
  c.need('ct.edit'); const S = c.S, code = str(f.code, 40).toUpperCase(); if (!code) throw bad('Nhập mã lớp.');
  const p = byId(S.programs, f.programId); if (!p) throw bad('Chọn chương trình.'); if (!DATE.test(f.start)) throw bad('Nhập ngày khai giảng.');
  if (S.classes.some((x) => x.code === code && x.id !== f.id)) throw bad('Mã lớp đã tồn tại.');
  const cl = f.id ? byId(S.classes, f.id) : { id: uid('c') }; if (!cl) throw bad('Không tìm thấy lớp.');
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => f['d' + d]);
  Object.assign(cl, { code, programId: p.id, branch: S.hc ? branchOk(S.hc, f.branch) : str(f.branch, 60), start: f.start });
  if (f.roomId) {
    if (!days.length || !TIME.test(f.from) || !TIME.test(f.to) || f.from >= f.to) throw bad('Chọn ngày học trong tuần và giờ học.');
    const r = D.hcRoom(S, f.roomId); if (!r || r.branch !== cl.branch) throw bad('Phòng phải thuộc chi nhánh của lớp.');
    const sc = { roomId: r.id, days, from: f.from, to: f.to }, fin = D.addMonths(cl.start, p.months || 6);
    const clash = S.classes.find((o) => { if (o.id === cl.id || !o.schedule || o.schedule.roomId !== r.id) return false; const op = byId(S.programs, o.programId) || {}, ofin = D.addMonths(o.start, op.months || 6);
      return o.start <= fin && cl.start <= ofin && o.schedule.days.some((d) => days.includes(d)) && o.schedule.from < sc.to && sc.from < o.schedule.to; });
    if (clash) throw bad('Trùng lịch phòng ' + r.name + ' với lớp ' + clash.code + ' (' + clash.schedule.from + '–' + clash.schedule.to + ').');
    cl.schedule = sc;
  } else delete cl.schedule;
  if (!f.id) S.classes.push(cl); c.audit((f.id ? 'Sửa' : 'Thêm') + ' lớp ' + code); return { msg: 'Đã lưu lớp ' + code };
};

/* ---------- Nhập sổ kế toán từ MISA ---------- */
function inMisa(S, date) { return D.misaMode(S) && date >= S.acct.misa.from; }
function misaState(S) { return S.acct.misa || (S.acct.misa = { mode: 'native', from: '', imports: [] }); }
A.misaImport = (c, f) => {
  c.need('kt.post'); const S = c.S; if (!S.acct) throw bad('Chưa có dữ liệu kế toán.');
  const text = String(f.text || ''); if (!text.trim()) throw bad('Dán nội dung file MISA hoặc chọn file.'); if (text.length > 8e6) throw bad('File quá lớn (tối đa khoảng 8 MB).');
  const P = D.misaPlan(S, text), M = misaState(S), at = today(S), file = str(f.fileName, 120) || 'Dữ liệu dán';
  if (!P.kind) throw bad(P.errors[0]);
  if (P.kind === 'opening') {
    c.need('kt.close'); if (S.acct.lockedTo) throw bad('Đã khóa sổ đến ' + S.acct.lockedTo + '. Mở khóa hết trước khi thay số dư đầu kỳ.');
    if (P.errors.length) throw bad(P.errors.slice(0, 3).join('; ') + '.');
    S.acct.opening = P.opening; const b1121 = P.opening['1121'] || 0, banks = S.acct.banks;
    if (banks.length) { const others = banks.slice(1).reduce((a, b) => a + (S.acct.bankOpening[b.id] || 0), 0); S.acct.bankOpening[banks[0].id] = b1121 - others; }
    M.imports.unshift({ id: uid('mi'), date: at, by: c.me.name, file, kind: 'Số dư đầu kỳ', n: Object.keys(P.opening).length, created: 0, updated: 0, skipped: 0, errors: 0 });
    c.audit('Nhập số dư đầu kỳ từ MISA (' + Object.keys(P.opening).length + ' tài khoản)'); return { msg: 'Đã nhập số dư đầu kỳ ' + S.acct.start + ' từ MISA: ' + Object.keys(P.opening).length + ' tài khoản' };
  }
  if (!P.vouchers.length) throw bad('Không đọc được chứng từ nào.' + (P.errors.length ? ' ' + P.errors[0] : ''));
  const cnt = { created: 0, updated: 0, skipped: 0 }, bank = (S.acct.banks[0] || {}).id || '';
  const partnerFor = (name, code, lines) => {
    let p = D.misaPartner(S, name, code); if (p || !name) return p;
    const isNcc = lines.some((l) => /^331/.test(l.dr) || /^331/.test(l.cr)), isKh = lines.some((l) => /^131/.test(l.dr) || /^131/.test(l.cr));
    if (!isNcc && !isKh) return null;
    const o = { id: uid(isNcc ? 'ncc' : 'kh'), name: str(name, 150), tax: '', note: 'Tạo khi nhập từ MISA', misa: str(code, 40) };
    (isNcc ? S.acct.suppliers : S.acct.customers).push(o); return { k: isNcc ? 'ncc' : 'kh', id: o.id };
  };
  P.vouchers.forEach((v) => {
    if (v.locked || v.date < S.acct.start) { cnt.skipped++; return; }
    const p = partnerFor(v.pName, v.pCode, v.lines);
    const lines = v.lines.map((l) => { const o = { dr: l.dr, cr: l.cr, amt: l.amt, desc: str(l.desc, 200) }; if (o.dr === '1121') o.drB = bank; if (o.cr === '1121') o.crB = bank;
      const lp = l.pName && l.pName !== v.pName ? partnerFor(l.pName, l.pCode, [l]) : null; if (lp) o.p = lp; if (l.pName) o.pName = str(l.pName, 150); return o; });
    const nv = { id: v.id, type: v.type, no: str(v.no, 40), date: v.date, reason: 'Nhập từ MISA', p: p || undefined, pName: str(v.pName, 150), desc: str(v.desc, 300), bank: lines.some((l) => l.drB || l.crB) ? bank : '', lines, posted: true, source: 'misa', by: c.me.name, importedAt: at };
    const i = S.acct.vouchers.findIndex((x) => x.id === v.id);
    if (i >= 0) { S.acct.vouchers[i] = nv; cnt.updated++; } else { S.acct.vouchers.push(nv); cnt.created++; }
  });
  M.imports.unshift({ id: uid('mi'), date: at, by: c.me.name, file, kind: 'Sổ nhật ký chung', from: P.from, to: P.to, n: P.vouchers.length, created: cnt.created, updated: cnt.updated, skipped: cnt.skipped, errors: P.errors.length });
  M.imports = M.imports.slice(0, 60);
  c.audit('Nhập ' + P.vouchers.length + ' chứng từ từ MISA (' + P.from + ' → ' + P.to + ')');
  return { msg: 'Đã nhập từ MISA: ' + cnt.created + ' chứng từ mới, ' + cnt.updated + ' cập nhật' + (cnt.skipped ? ', ' + cnt.skipped + ' bỏ qua vì kỳ đã khóa' : '') + (P.errors.length ? ', ' + P.errors.length + ' dòng lỗi' : '') };
};
A.misaSet = (c, f) => {
  c.need('kt.close'); const S = c.S, M = misaState(S);
  if (f.mode === 'native') { M.mode = 'native'; c.audit('Tắt chế độ lấy sổ từ MISA'); return { msg: 'Đã chuyển về lập chứng từ trực tiếp trên hệ thống' }; }
  if (!MONTH.test(f.from)) throw bad('Chọn tháng bắt đầu lấy sổ từ MISA.');
  if (S.acct.lockedTo && f.from <= S.acct.lockedTo) throw bad('Tháng bắt đầu phải sau kỳ đã khóa (' + S.acct.lockedTo + ').');
  const from = f.from + '-01', mine = S.acct.vouchers.filter((v) => v.date >= from && v.posted && v.source !== 'misa');
  if (mine.length && !f.force) throw bad('Có ' + mine.length + ' chứng từ đã ghi sổ trên hệ thống từ ' + from + ' (lương, phân bổ, lập tay…). Tích "Bỏ ghi các chứng từ này" để tránh ghi trùng với MISA.');
  mine.forEach((v) => { if (v.source && v.source !== 'salarypay') S.acct.vouchers = S.acct.vouchers.filter((x) => x.id !== v.id); else v.posted = false; });
  M.mode = 'misa'; M.from = from;
  c.audit('Bật chế độ lấy sổ kế toán từ MISA từ ' + from); return { msg: 'Từ ' + from + ' sổ kế toán lấy từ MISA' + (mine.length ? '; đã bỏ ghi / xóa ' + mine.length + ' chứng từ của hệ thống' : '') };
};
A.misaClear = (c, f) => {
  c.need('kt.close'); const S = c.S; if (!MONTH.test(f.month)) throw bad('Kỳ không hợp lệ.'); openPeriod(c, D.monthEnd(f.month));
  const n = S.acct.vouchers.filter((v) => v.source === 'misa' && v.date.slice(0, 7) === f.month).length; if (!n) throw bad('Tháng này chưa có dữ liệu MISA.');
  S.acct.vouchers = S.acct.vouchers.filter((v) => !(v.source === 'misa' && v.date.slice(0, 7) === f.month));
  c.audit('Xóa ' + n + ' chứng từ MISA tháng ' + f.month); return { msg: 'Đã xóa ' + n + ' chứng từ MISA tháng ' + f.month };
};

/* ---------- Danh mục hệ đào tạo (cấu hình riêng từng đơn vị) ---------- */
A.ctHe = (c, f) => {
  c.need('ct.edit'); const S = c.S; D.ensureCatalog(S); const L = S.heSystems;
  if (f.act === 'del') {
    const h = byId(L, f.id); if (!h) throw bad('Không tìm thấy hệ.');
    if (S.programs.some((p) => D.programHe(p) === h.id)) throw bad('Hệ đang có chương trình. Chuyển chương trình sang hệ khác hoặc chọn "Ẩn" thay vì xóa.');
    if (L.length <= 1) throw bad('Phải còn ít nhất một hệ.');
    S.heSystems = L.filter((x) => x.id !== h.id); c.audit('Xóa hệ đào tạo ' + h.name); return { msg: 'Đã xóa ' + h.name };
  }
  const name = str(f.name, 60); if (!name) throw bad('Nhập tên hệ.');
  if (L.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== f.id)) throw bad('Tên hệ đã có.');
  const groups = String(f.groups || '').split(/\n|;/).map((g) => str(g, 60)).filter(Boolean).filter((g, i, a) => a.indexOf(g) === i).slice(0, 20);
  const h = f.id ? byId(L, f.id) : { id: uid('he') }; if (!h) throw bad('Không tìm thấy hệ.');
  const active = f.id ? !!f.active : true;
  if (!active && L.filter((x) => x.active !== false && x.id !== h.id).length === 0) throw bad('Phải còn ít nhất một hệ đang dùng.');
  Object.assign(h, { name, short: str(f.short, 20) || name.replace(/^Hệ\s+/i, ''), unit: ['khóa', 'học kỳ', 'tháng', 'năm học', 'buổi'].includes(f.unit) ? f.unit : 'khóa', desc: str(f.desc, 200), groups, active });
  if (!f.id) L.push(h);
  S.programs.forEach((p) => { if (D.programHe(p) === h.id) p.type = h.short; });
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' hệ đào tạo ' + name); return { msg: 'Đã lưu ' + name };
};

/* ---------- Kết nối dữ liệu học viên (LMS, Lark Base, Excel) ---------- */
const INT_SECRETS = ['token', 'appSecret'];
A.intSource = (c, f) => {
  c.need('sys.settings'); const S = c.S; D.ensureCatalog(S); const I = S.integrations;
  if (f.act === 'del') { const x = byId(I.sources, f.id); if (!x) throw bad('Không tìm thấy nguồn.'); I.sources = I.sources.filter((y) => y.id !== x.id); c.audit('Xóa nguồn dữ liệu ' + x.name); return { msg: 'Đã xóa nguồn' }; }
  const kind = D.INT_KINDS[f.kind] && f.kind !== 'csv' ? f.kind : null; if (!kind) throw bad('Chọn loại nguồn (Moodle hoặc Lark Base).');
  const name = str(f.name, 80); if (!name) throw bad('Nhập tên nguồn.');
  const x = f.id ? byId(I.sources, f.id) : { id: uid('src'), kind, cfg: {}, map: Object.assign({}, D.INT_KINDS[kind].map), active: true }; if (!x) throw bad('Không tìm thấy nguồn.');
  const cfg = {};
  if (kind === 'moodle') {
    cfg.url = str(f.url, 200).replace(/\/+$/, ''); if (!/^https:\/\/[^\s/]+/.test(cfg.url)) throw bad('Địa chỉ Moodle phải bắt đầu bằng https://');
    cfg.courses = String(f.courses || '').split(/[,\s]+/).filter((v) => /^\d+$/.test(v)).slice(0, 50).join(', '); if (!cfg.courses) throw bad('Nhập ID khóa học Moodle (số, cách nhau dấu phẩy).');
  } else {
    cfg.domain = f.domain === 'open.feishu.cn' ? 'open.feishu.cn' : 'open.larksuite.com';
    cfg.appId = str(f.appId, 64); cfg.appToken = str(f.appToken, 64); cfg.tableId = str(f.tableId, 64);
    if (!cfg.appId || !cfg.appToken || !/^tbl\w+$/.test(cfg.tableId)) throw bad('Nhập App ID, app_token của Base và table_id (bắt đầu bằng tbl).');
  }
  INT_SECRETS.forEach((k) => { if (f[k]) cfg[k] = str(f[k], 200); else if (x.cfg && x.cfg[k]) cfg[k] = x.cfg[k]; else cfg[k] = ''; });
  D.INT_FIELDS.forEach((fl) => { if (f['m_' + fl[0]] !== undefined) x.map[fl[0]] = str(f['m_' + fl[0]], 60); });
  Object.assign(x, { name, kind, cfg, demo: false, active: true });
  if (!f.id) I.sources.push(x);
  c.audit((f.id ? 'Sửa' : 'Thêm') + ' nguồn dữ liệu ' + name); return { msg: 'Đã lưu nguồn ' + name };
};
A.intImport = (c, f) => {
  c.need('hv.import'); const S = c.S; D.ensureCatalog(S); const I = S.integrations;
  const src = f.sourceId === 'csv' ? { id: 'csv', name: str(f.fileName, 80) || 'File Excel / CSV', kind: 'csv' } : byId(I.sources, f.sourceId); if (!src) throw bad('Không tìm thấy nguồn dữ liệu.');
  if (!Array.isArray(f.rows) || !f.rows.length) throw bad('Không có dòng nào để nhập.'); if (f.rows.length > 2000) throw bad('Tối đa 2.000 dòng mỗi lần.');
  const rows = f.rows.map((r, i) => { const o = { _i: i }; D.INT_FIELDS.forEach((fl) => { o[fl[0]] = fl[0] === 'lmsProgress' ? (Number.isFinite(int(r[fl[0]])) && r[fl[0]] !== '' && r[fl[0]] !== null ? Math.max(0, Math.min(100, int(r[fl[0]]))) : '') : str(r[fl[0]], fl[0] === 'note' ? 300 : 120); }); o.email = o.email.toLowerCase(); o.phone = D.normPhone(o.phone); if (!DATE.test(o.dob)) o.dob = ''; if (!DATE.test(o.lmsLast)) o.lmsLast = ''; return o; });
  const pick = new Set((Array.isArray(f.pick) ? f.pick : rows.map((r) => r._i)).map(Number));
  const plan = D.importPlan(S, src.id, rows), cnt = { new: 0, update: 0, same: 0, error: 0, skip: 0 }, at = today(S);
  plan.forEach((x) => {
    if (!pick.has(x.r._i)) { cnt.skip++; return; } if (x.act === 'error' || x.act === 'same') { cnt[x.act]++; return; }
    const r = x.r; let s;
    if (x.act === 'new') { s = { id: uid('s'), code: 'HV' + String(900 + S.students.length + 1).padStart(5, '0'), name: r.name, phone: r.phone, email: r.email, source: src.kind === 'moodle' ? 'LMS' : src.kind === 'lark' ? 'Lark Base' : 'Nhập file', ext: {}, importedAt: at, note: r.note }; S.students.push(s); }
    else { s = byId(S.students, x.sid); if (!s.email && r.email) s.email = r.email; if (!s.phone && r.phone) s.phone = r.phone; if (!s.ext) s.ext = {}; }
    if (r.dob && !s.dob) s.dob = r.dob; if (r.extId) s.ext[src.id] = String(r.extId); if (x.cls && !s.wantClass && !S.enrollments.some((e) => e.studentId === s.id && e.classId === x.cls)) s.wantClass = x.cls;
    if (r.lmsLast || r.lmsProgress !== '') s.lms = { last: r.lmsLast || (s.lms && s.lms.last) || '', progress: r.lmsProgress !== '' ? r.lmsProgress : (s.lms && s.lms.progress), from: src.name, at };
    cnt[x.act]++;
  });
  I.runs.unshift({ id: uid('run'), date: at, by: c.me.name, source: src.name, kind: src.kind, total: rows.length, created: cnt.new, updated: cnt.update, same: cnt.same, errors: cnt.error, skipped: cnt.skip });
  I.runs = I.runs.slice(0, 50); if (src.id !== 'csv') src.lastRun = at;
  c.audit('Nhập học viên từ ' + src.name + ': ' + cnt.new + ' mới, ' + cnt.update + ' cập nhật');
  return { msg: 'Đã nhập từ ' + src.name + ': ' + cnt.new + ' học viên mới, ' + cnt.update + ' cập nhật' + (cnt.error ? ', ' + cnt.error + ' dòng lỗi bỏ qua' : '') };
};

function run(S, me, type, payload) {
  const fn = Object.prototype.hasOwnProperty.call(A, type) ? A[type] : null;
  if (!fn) throw new HttpError(400, 'Thao tác không tồn tại: ' + type);
  return fn(ctx(S, me), payload || {}) || {};
}

module.exports = { run, HttpError, actions: Object.keys(A) };
