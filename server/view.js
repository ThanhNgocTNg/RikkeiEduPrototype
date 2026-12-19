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
  const hr = p['bl.view'] || p['ns.view'] || p['ph.view'] || p['p3.view'] || p['cc.view'];
  if (!hr) { out.rankings = {}; out.bonuses = []; out.penalties = []; out.policies = []; }
  if (!p['bl.view'] && !p['ns.view']) out.employees = S.employees.map((e) => ({ id: e.id, name: e.name, block: e.block, dept: e.dept, defaultRank: e.defaultRank }));
  if (!p['kt.view'] && !p['kt.report']) delete out.acct;
  if (!p['sys.audit']) out.audit = [];
  return out;
}

module.exports = { viewFor, publicUser };
