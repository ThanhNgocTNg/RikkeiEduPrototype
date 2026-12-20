'use strict';
// Lấy dữ liệu học viên từ hệ thống ngoài. Chỉ chạy ở máy chủ (cần mạng, giữ bí mật token).
// Trả về MẢNG DÒNG THÔ; việc ghép cột / so khớp / nhập do shared/domain.js + action intImport làm.
//  - Moodle: Web service REST, hàm core_enrol_get_enrolled_users (mỗi khóa một lần gọi).
//    Cần: bật Web services + REST protocol, tạo token cho tài khoản có quyền xem người dùng của khóa.
//  - Lark Base (Bitable): ứng dụng nội bộ Lark → tenant_access_token → liệt kê bản ghi của bảng (phân trang 500).
//    Cần: tạo app nội bộ trên open.larksuite.com, cấp quyền bitable:app:readonly, thêm app vào Base.
const D = require('../shared/domain.js');

const TIMEOUT = 20000;
class ConnectorError extends Error { constructor(msg) { super(msg); this.status = 502; } }

async function getJson(url, opts) {
  let r;
  try { r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(TIMEOUT) }, opts || {})); } catch (e) { throw new ConnectorError('Không kết nối được tới ' + new URL(url).host + ' (' + (e.name === 'TimeoutError' ? 'quá thời gian chờ' : e.message) + ').'); }
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { throw new ConnectorError(new URL(url).host + ' trả về dữ liệu không phải JSON (HTTP ' + r.status + ').'); }
  if (!r.ok) throw new ConnectorError(new URL(url).host + ' báo lỗi HTTP ' + r.status + (j && j.msg ? ': ' + j.msg : '') + '.');
  return j;
}

async function pullMoodle(cfg) {
  if (!cfg.token) throw new ConnectorError('Chưa nhập token Moodle.');
  const rows = [];
  for (const id of String(cfg.courses).split(/[,\s]+/).filter(Boolean)) {
    const u = new URL(cfg.url + '/webservice/rest/server.php');
    u.search = new URLSearchParams({ wstoken: cfg.token, wsfunction: 'core_enrol_get_enrolled_users', moodlewsrestformat: 'json', courseid: id }).toString();
    const j = await getJson(u.toString());
    if (j && j.exception) throw new ConnectorError('Moodle: ' + (j.message || j.errorcode));
    (Array.isArray(j) ? j : []).forEach((x) => rows.push({ id: x.id, fullname: x.fullname, email: x.email, phone1: x.phone1 || x.phone2 || '', idnumber: x.idnumber || '', course: id, lastaccess: x.lastcourseaccess || x.lastaccess || 0, progress: '' }));
  }
  return rows;
}

async function pullLark(cfg) {
  if (!cfg.appSecret) throw new ConnectorError('Chưa nhập App Secret của ứng dụng Lark.');
  const base = 'https://' + cfg.domain + '/open-apis';
  const tk = await getJson(base + '/auth/v3/tenant_access_token/internal', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ app_id: cfg.appId, app_secret: cfg.appSecret }) });
  if (tk.code !== 0 || !tk.tenant_access_token) throw new ConnectorError('Lark từ chối App ID / App Secret: ' + (tk.msg || tk.code));
  const rows = []; let pageToken = '';
  for (let page = 0; page < 40; page++) {
    const u = new URL(base + '/bitable/v1/apps/' + encodeURIComponent(cfg.appToken) + '/tables/' + encodeURIComponent(cfg.tableId) + '/records');
    u.searchParams.set('page_size', '500'); if (pageToken) u.searchParams.set('page_token', pageToken);
    const j = await getJson(u.toString(), { headers: { Authorization: 'Bearer ' + tk.tenant_access_token } });
    if (j.code !== 0) throw new ConnectorError('Lark Base: ' + (j.msg || j.code) + ' (kiểm tra app đã được thêm vào Base và có quyền đọc).');
    ((j.data && j.data.items) || []).forEach((it) => rows.push(Object.assign({ record_id: it.record_id }, it.fields)));
    if (!j.data || !j.data.has_more) break; pageToken = j.data.page_token;
  }
  return rows;
}

async function pull(S, src) {
  if (src.demo) return D.demoPull(S, src, S.settings.today || new Date().toISOString().slice(0, 10));
  if (src.kind === 'moodle') return pullMoodle(src.cfg);
  if (src.kind === 'lark') return pullLark(src.cfg);
  throw new ConnectorError('Loại nguồn không hỗ trợ.');
}

module.exports = { pull, ConnectorError };
