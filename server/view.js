'use strict';
// Cắt dữ liệu theo quyền trước khi gửi xuống trình duyệt: người không có quyền
// thì không nhận được dữ liệu, chứ không chỉ là bị ẩn trên giao diện.
const D = require('../shared/domain.js');

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, roles: u.roles, empId: u.empId || '', blockScope: u.blockScope || '', active: !!u.active, mustChangePassword: !!u.mustChangePassword };
}

function viewFor(S, me) {
  const p = D.userPerms(S, me);
  const out = JSON.parse(JSON.stringify(S));
  out.users = S.users.map((u) => (p['sys.users'] || u.id === me.id) ? publicUser(u) : { id: u.id, name: u.name, empId: u.empId || '', roles: u.roles, active: !!u.active });

  if (!p['hv.all']) {
    out.enrollments = S.enrollments.filter((en) => D.visibleEnrollment(S, me, en));
    const ens = new Set(out.enrollments.map((e) => e.id)), sts = new Set(out.enrollments.map((e) => e.studentId));
    out.receipts = S.receipts.filter((r) => ens.has(r.enrollmentId));
    out.students = S.students.filter((s) => sts.has(s.id));
  }
  if (p['bl.view'] && !p['hv.all']) out.comPre = D.commissions(S); // P2 hoa hồng trong bảng lương đúng dù không được xem học viên
  const hr = p['bl.view'] || p['ns.view'] || p['ph.view'] || p['p3.view'] || p['cc.view'];
  if (!hr) { out.rankings = {}; out.bonuses = []; out.penalties = []; out.policies = []; }
  if (!p['bl.view'] && !p['ns.view']) out.employees = S.employees.map((e) => ({ id: e.id, name: e.name, block: e.block, dept: e.dept, defaultRank: e.defaultRank }));
  if (S.acct) out.hcSuppliers = S.acct.suppliers.map((x) => ({ id: x.id, name: x.name }));
  if (!p['kt.view'] && !p['kt.report']) delete out.acct;
  if (S.hc && !p['hc.view']) {
    // Không có quyền Hành chính: chỉ thấy danh mục cần để gửi yêu cầu + yêu cầu / tài sản của chính mình
    const H = S.hc;
    out.hc = { branches: H.branches, settings: H.settings, seq: {}, rooms: H.rooms, items: H.items.map((i) => ({ id: i.id, code: i.code, name: i.name, unit: i.unit, min: i.min, price: i.price })),
      assets: H.assets.filter((a) => a.holder && a.holder === me.empId).map((a) => ({ id: a.id, code: a.code, name: a.name, kind: a.kind, group: a.group, serial: a.serial, branch: a.branch, roomId: a.roomId, holder: a.holder, status: a.status, buyDate: a.buyDate, cost: 0, months: a.months, log: [] })),
      requests: H.requests.filter((r) => r.by === me.id || (p['hc.approve1'])), purchases: H.purchases.filter((x) => x.by === me.id || p['hc.approve1'] || p['hc.approve2'] || p['hc.approve3']),
      incidents: H.incidents.filter((i) => i.by === me.id), bookings: H.bookings.map((b) => ({ id: b.id, roomId: b.roomId, date: b.date, from: b.from, to: b.to, title: b.title, by: b.by })),
      moves: [], quotas: {}, contracts: [], audits: [], maint: [] };
  }
  if (out.integrations) {
    // Không bao giờ gửi token / App Secret xuống trình duyệt, chỉ báo là đã nhập hay chưa
    out.integrations.sources.forEach((x) => { ['token', 'appSecret'].forEach((k) => { if (x.cfg && k in x.cfg) { x.cfg['has_' + k] = !!x.cfg[k]; delete x.cfg[k]; } }); });
    if (!p['hv.import'] && !p['sys.settings']) delete out.integrations;
  }
  if (!p['sys.audit']) out.audit = [];
  return out;
}

module.exports = { viewFor, publicUser };
