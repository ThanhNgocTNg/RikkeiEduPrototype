/* ====================== KẾT NỐI DỮ LIỆU HỌC VIÊN: LMS Moodle, Lark Base, Excel / CSV ======================
   Luồng: Lấy dữ liệu (máy chủ gọi API nguồn) hoặc dán / tải file → ghép cột → xem trước (mới / cập nhật / lỗi) → Nhập.
   Logic ghép cột, so khớp ở shared/domain.js (normalizeRows, importPlan); ghi dữ liệu ở action intImport. */
IC.link = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
IC.upload = '<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>';
IC.refresh = '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>';

function INT() { return S.integrations || { sources: [], runs: [] }; }
var KIND_TILE = { moodle: ['book', 'y'], lark: ['table', 'b'], csv: ['upload', 'g'] };
function actTag(x) {
  if (x.act === 'new') return '<span class="tag g">Mới</span>';
  if (x.act === 'update') return '<span class="tag b">Cập nhật</span><div class="small mut">' + esc(x.diff.join(', ')) + '</div>';
  if (x.act === 'same') return '<span class="tag">Không đổi</span>';
  return '<span class="tag e">Lỗi</span><div class="small mut">' + esc(x.err || '') + '</div>';
}

P.ketnoi = function () {
  var I = INT(), imp = UI.imp, t = TODAY(), cfg = can('sys.settings'), run = can('hv.import');
  var srcCard = function (x) {
    var k = KIND_TILE[x.kind], c = x.cfg || {}, ready = x.demo || (x.kind === 'moodle' ? c.has_token : c.has_appSecret);
    var st = x.demo ? '<span class="tag y">Nguồn mẫu · dữ liệu giả lập</span>' : ready ? '<span class="tag g">Đã cấu hình</span>' : '<span class="tag e">Thiếu ' + (x.kind === 'moodle' ? 'token' : 'App Secret') + '</span>';
    var where = x.kind === 'moodle' ? esc(c.url || '') + ' · khóa ' + esc(c.courses || '—') : esc(c.domain || '') + ' · bảng ' + esc(c.tableId || '—');
    return '<div class="card" style="gap:10px"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><div class="row" style="flex-wrap:nowrap;gap:12px"><span class="tile ' + k[1] + '">' + ic(k[0]) + '</span><div><b>' + esc(x.name) + '</b><div class="small mut">' + INT_KINDS[x.kind].name + ' · ' + where + '</div></div></div></div>' +
      '<div class="row">' + st + (x.lastRun ? '<span class="small mut">Lần nhập gần nhất ' + x.lastRun + '</span>' : '') + '</div>' +
      '<div class="row">' + (run ? '<button class="btn p s" data-act="intPull" data-id="' + x.id + '"' + (ready ? '' : ' disabled') + '>' + ic('refresh') + 'Lấy dữ liệu</button>' : '') + (cfg ? '<button class="btn s g" data-act="srcForm" data-id="' + x.id + '">Cấu hình</button>' : '') + '</div></div>';
  };
  var csvCard = run ? '<div class="card" style="gap:10px"><div class="row" style="flex-wrap:nowrap;gap:12px"><span class="tile g">' + ic('upload') + '</span><div><b>File Excel / CSV / bảng dán</b><div class="small mut">Copy vùng bảng trong Excel, Google Sheets hoặc Lark Base (kèm dòng tiêu đề) rồi dán vào đây, hoặc chọn file .csv.</div></div></div>' +
    '<textarea id="csvText" rows="3" placeholder="Họ và tên	Email	Số điện thoại	Lớp&#10;Nguyễn Văn A	a@gmail.com	0901234567	JV2408"></textarea>' +
    '<div class="row"><button class="btn p s" data-act="csvRead">' + ic('check') + 'Đọc bảng đã dán</button><label class="btn s g" style="cursor:pointer">' + ic('upload') + 'Chọn file .csv<input type="file" accept=".csv,.txt,.tsv" data-csvfile style="display:none"></label></div></div>' : '';

  var h = pageHead('Học vụ', 'Kết nối dữ liệu học viên', 'Lấy hồ sơ học viên từ LMS Moodle, Lark Base hoặc file Excel. Bạn luôn <b>xem trước</b> rồi mới nhập; hệ thống không ghi đè họ tên đã có, chỉ bổ sung email / SĐT còn trống và cập nhật tiến độ học từ LMS.', cfg ? '<button class="btn p" data-act="srcForm">' + ic('plus') + 'Thêm nguồn</button>' : '');
  if (imp) h += impView(imp);
  h += '<div class="grid3">' + I.sources.map(srcCard).join('') + csvCard + '</div>';

  var pend = S.students.filter(function (s) { return s.importedAt && !S.enrollments.some(function (e) { return e.studentId === s.id; }); });
  if (pend.length) h += '<div class="card flush"><div class="ch"><h2>Học viên đã nhập, chưa ghi danh</h2><span class="small mut">' + pend.length + ' người · lead từ Lark Base / LMS chờ tư vấn</span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Nguồn</th><th>Lớp mong muốn</th><th>Ghi chú</th><th></th></tr></thead><tbody>' +
    pend.map(function (s) { var c = s.wantClass && byId(S.classes, s.wantClass); return '<tr><td>' + who(s.name, [s.phone, s.email].filter(Boolean).join(' · ')) + '</td><td>' + esc(s.source || '') + '<div class="small mut">' + s.importedAt + '</div></td><td>' + (c ? esc(c.code) : '<span class="mut">—</span>') + '</td><td style="white-space:normal">' + esc(s.note || '') + '</td><td class="r">' + (can('hv.enroll') ? '<button class="btn s p" data-act="enrollForm" data-sid="' + s.id + '" data-cls="' + (s.wantClass || '') + '">Ghi danh</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';

  var risk = lmsInactive(S, t, 14);
  var lmsN = S.students.filter(function (s) { return s.lms; }).length;
  if (lmsN) h += '<div class="card flush"><div class="ch"><h2>Cảnh báo từ LMS: lâu không vào học</h2><span class="small mut">Học viên đang học, không truy cập LMS từ 14 ngày · ' + lmsN + ' học viên có dữ liệu LMS</span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Lớp</th><th>Lần cuối vào LMS</th><th class="r">Tiến độ</th><th>Tư vấn viên</th></tr></thead><tbody>' +
    (risk.map(function (r) { var en = S.enrollments.find(function (e) { return e.studentId === r.s.id && e.status === 'Đang học'; }), c = cls(en.classId); return '<tr><td>' + who(r.s.name, r.s.code, '#/hv/' + r.s.id) + '</td><td>' + esc(c.code) + '</td><td><span class="tag e plain">' + r.days + ' ngày trước</span> <span class="small mut">' + r.s.lms.last + '</span></td><td class="r">' + (r.s.lms.progress !== undefined && r.s.lms.progress !== '' ? r.s.lms.progress + '%' : '—') + '</td><td>' + esc(en.consultants.map(function (k) { return emp(k.empId).name; }).join(', ')) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="empty">Không có học viên nào bỏ LMS quá 14 ngày.</td></tr>') + '</tbody></table></div></div>';

  h += '<div class="card flush"><div class="ch"><h2>Lịch sử nhập</h2></div><div class="tw"><table><thead><tr><th>Ngày</th><th>Nguồn</th><th>Người nhập</th><th class="r">Số dòng</th><th class="r">Mới</th><th class="r">Cập nhật</th><th class="r">Lỗi / bỏ qua</th></tr></thead><tbody>' +
    (I.runs.map(function (r) { return '<tr><td>' + r.date + '</td><td>' + esc(r.source) + '</td><td>' + esc(r.by) + '</td><td class="r">' + r.total + '</td><td class="r">' + r.created + '</td><td class="r">' + r.updated + '</td><td class="r">' + (r.errors + r.skipped) + '</td></tr>'; }).join('') || '<tr><td colspan="7" class="empty">Chưa nhập lần nào.</td></tr>') + '</tbody></table></div></div>';
  return h;
};

function impRows(imp) { return imp.raw ? normalizeRows(imp.map, imp.raw) : imp.rows; }
function impView(imp) {
  var rows = impRows(imp), plan = importPlan(S, imp.sourceId, rows), src = imp.sourceId === 'csv' ? null : byId(INT().sources, imp.sourceId);
  if (!imp.pick) { imp.pick = {}; plan.forEach(function (x) { if (x.act === 'new' || x.act === 'update') imp.pick[x.r._i] = true; }); }
  var cnt = { new: 0, update: 0, same: 0, error: 0 }; plan.forEach(function (x) { cnt[x.act]++; });
  var nPick = plan.filter(function (x) { return imp.pick[x.r._i] && (x.act === 'new' || x.act === 'update'); }).length;
  var map = imp.headers ? '<div class="fg" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' + INT_FIELDS.map(function (f) { return '<label class="f">' + f[1] + (f[2] ? ' *' : '') + '<select data-imap="' + f[0] + '"><option value="">— không có —</option>' + imp.headers.map(function (hd) { return '<option' + (imp.map[f[0]] === hd ? ' selected' : '') + '>' + esc(hd) + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div>' : '';
  return '<div class="card" style="border:2px solid var(--brand)"><div class="ch"><div><h2>Xem trước: ' + esc(src ? src.name : imp.fileName || 'Bảng dán') + '</h2><p class="sub" style="margin-top:4px">' + rows.length + ' dòng · <b>' + cnt.new + '</b> học viên mới · <b>' + cnt.update + '</b> cập nhật · ' + cnt.same + ' không đổi · ' + cnt.error + ' lỗi. Chưa có gì được ghi.</p></div><div class="row"><button class="btn g" data-act="impCancel">Hủy</button><button class="btn p" data-act="impDo"' + (nPick ? '' : ' disabled') + '>' + ic('check') + 'Nhập ' + nPick + ' dòng đã chọn</button></div></div>' +
    (imp.demo ? note('w', 'Đây là <b>dữ liệu giả lập</b> để xem thử luồng nhập. Khi chạy trên máy chủ thật với token / App Secret, hệ thống gọi thẳng API của ' + (src ? INT_KINDS[src.kind].name : 'nguồn') + '.', 'info') : '') +
    (map ? '<div><h3 style="margin-bottom:8px">Ghép cột</h3>' + map + '</div>' : '') +
    '<div class="tw" style="border:1px solid var(--line);border-radius:12px;max-height:420px;overflow:auto"><table><thead><tr><th></th><th>Họ tên</th><th>Email</th><th>SĐT</th><th>Lớp</th><th>LMS</th><th>Kết quả</th><th>Khớp với</th></tr></thead><tbody>' +
    plan.map(function (x) { var r = x.r, s = x.sid && byId(S.students, x.sid), ok = x.act === 'new' || x.act === 'update';
      return '<tr><td><input type="checkbox" data-ipick="' + r._i + '"' + (imp.pick[r._i] && ok ? ' checked' : '') + (ok ? '' : ' disabled') + ' aria-label="Chọn dòng ' + (r._i + 1) + '"></td><td><b>' + esc(r.name || '—') + '</b>' + (r.dob ? '<div class="small mut">' + r.dob + '</div>' : '') + '</td><td>' + esc(r.email) + '</td><td>' + esc(r.phone) + '</td><td>' + esc(r.classCode || '') + (r.classCode && !x.cls ? ' <span class="small mut">(không có lớp này)</span>' : '') + '</td><td class="small">' + (r.lmsLast ? 'Vào ' + r.lmsLast : '') + (r.lmsProgress !== '' ? ' · ' + r.lmsProgress + '%' : '') + '</td><td style="white-space:normal;min-width:150px">' + actTag(x) + '</td><td class="small" style="white-space:normal;min-width:130px">' + (s ? esc(s.name) + ' · ' + s.code + '<div class="mut">theo ' + x.by + '</div>' : '') + '</td></tr>'; }).join('') +
    '</tbody></table></div></div>';
}

A.intPull = function (d, e) {
  var b = e && e.target && e.target.closest('button'); if (b) { b.disabled = true; b.classList.add('busy'); }
  http('POST', '/api/connector/pull', { sourceId: d.id }).then(function (r) {
    UI.imp = { sourceId: r.sourceId, rows: r.rows, demo: r.demo, pick: null }; if (!r.rows.length) toast('Nguồn không có dòng nào.'); render(); window.scrollTo(0, 0);
  }).catch(function (err) { toast(err.message, true); render(); });
};
function csvLoad(text, name) {
  var t = parseTable(text); if (!t.rows.length) { toast('Không đọc được dòng nào. Nhớ dán kèm dòng tiêu đề.', true); return; }
  UI.imp = { sourceId: 'csv', fileName: name, headers: t.headers, raw: t.rows, map: guessMap(t.headers), pick: null };
  if (!UI.imp.map.name) toast('Chưa nhận ra cột Họ tên, hãy chọn ở phần Ghép cột.', true);
  render(); window.scrollTo(0, 0);
}
A.csvRead = function () { var el = document.getElementById('csvText'); csvLoad(el ? el.value : '', 'Bảng dán ' + TODAY()); };
A.impCancel = function () { UI.imp = null; render(); };
A.impDo = function () {
  var imp = UI.imp; if (!imp) return; var rows = impRows(imp), pick = Object.keys(imp.pick).filter(function (k) { return imp.pick[k]; }).map(Number);
  api('intImport', { sourceId: imp.sourceId, fileName: imp.fileName, rows: rows, pick: pick }).then(function (ok) { if (ok) { UI.imp = null; render(); } });
};
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.hasAttribute && t.hasAttribute('data-csvfile') && t.files && t.files[0]) { var f = t.files[0], rd = new FileReader(); rd.onload = function () { csvLoad(String(rd.result), f.name); }; rd.readAsText(f, 'utf-8'); return; }
  if (t.dataset && t.dataset.imap && UI.imp) { UI.imp.map[t.dataset.imap] = t.value; UI.imp.pick = null; render(); return; }
  if (t.dataset && t.dataset.ipick !== undefined && UI.imp) { UI.imp.pick[t.dataset.ipick] = t.checked; render(); }
});

A.srcForm = function (d) {
  if (!can('sys.settings')) return;
  var x = d.id ? byId(INT().sources, d.id) : null, kind = x ? x.kind : d.kind;
  if (!kind) { openModal('<div><h2 style="font-size:20px">Thêm nguồn dữ liệu</h2><p class="sub">File Excel / CSV không cần cấu hình, dùng ô dán ngay trên trang.</p></div><div class="grid2">' +
    ['moodle', 'lark'].map(function (k) { return '<button type="button" class="flow" data-act="srcForm" data-kind="' + k + '" style="text-align:left"><span class="tile ' + KIND_TILE[k][1] + '">' + ic(KIND_TILE[k][0]) + '</span><span><b>' + INT_KINDS[k].name + '</b><span class="small mut" style="display:block">' + INT_KINDS[k].desc + '</span></span></button>'; }).join('') + '</div><div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="close">Đóng</button></div>'); return; }
  var c = (x && x.cfg) || {}, m = (x && x.map) || INT_KINDS[kind].map, sec = function (k, lbl) { return '<label class="f">' + lbl + '<input name="' + k + '" type="password" autocomplete="new-password" placeholder="' + (c['has_' + k] ? 'Đã lưu – để trống nếu không đổi' : '') + '"></label>'; };
  var fields = kind === 'moodle'
    ? '<label class="f full">Địa chỉ Moodle<input name="url" required value="' + esc(c.url || 'https://') + '"></label><label class="f">ID khóa học (cách nhau dấu phẩy)<input name="courses" value="' + esc(c.courses || '') + '" placeholder="12, 15"></label>' + sec('token', 'Token Web service') +
      '<p class="small mut full">Trên Moodle: Quản trị trang → Máy chủ → Web services: bật Web services và giao thức REST, tạo dịch vụ có hàm <span class="mono">core_enrol_get_enrolled_users</span>, tạo token cho tài khoản quản lý. ID khóa học xem ở địa chỉ trang khóa (course/view.php?id=…).</p>'
    : '<label class="f">Máy chủ<select name="domain"><option value="open.larksuite.com"' + (c.domain !== 'open.feishu.cn' ? ' selected' : '') + '>Lark (quốc tế)</option><option value="open.feishu.cn"' + (c.domain === 'open.feishu.cn' ? ' selected' : '') + '>Feishu (Trung Quốc)</option></select></label><label class="f">App ID<input name="appId" value="' + esc(c.appId || '') + '" placeholder="cli_…"></label>' + sec('appSecret', 'App Secret') +
      '<label class="f">app_token của Base<input name="appToken" value="' + esc(c.appToken || '') + '"></label><label class="f">table_id<input name="tableId" value="' + esc(c.tableId || '') + '" placeholder="tbl…"></label>' +
      '<p class="small mut full">Trên Lark Developer: tạo ứng dụng nội bộ, cấp quyền đọc Base (bitable:app:readonly), phát hành; trong Base bấm ••• → thêm ứng dụng. app_token và table_id nằm trong đường link của bảng: …/base/<b>app_token</b>?table=<b>tbl…</b></p>';
  openModal('<div><h2 style="font-size:20px">' + (x ? 'Cấu hình ' + esc(x.name) : 'Thêm nguồn ' + INT_KINDS[kind].name) + '</h2>' + (x && x.demo ? '<p class="sub">Đây là nguồn mẫu. Lưu thông tin thật để chuyển sang lấy dữ liệu thật.</p>' : '') + '</div><form data-form="intSource"><input type="hidden" name="id" value="' + (x ? x.id : '') + '"><input type="hidden" name="kind" value="' + kind + '"><div class="fg">' +
    '<label class="f full">Tên nguồn<input name="name" required value="' + esc(x ? x.name.replace(/ \(mẫu\)$/, '') : INT_KINDS[kind].name) + '"></label>' + fields +
    '<div class="full"><h3 style="margin:6px 0">Ghép cột: tên trường bên ' + INT_KINDS[kind].name + '</h3><div class="fg" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' + INT_FIELDS.map(function (f) { return '<label class="f">' + f[1] + '<input name="m_' + f[0] + '" value="' + esc(m[f[0]] || '') + '"></label>'; }).join('') + '</div></div></div>' +
    '<div class="row" style="justify-content:space-between">' + (x ? '<button type="button" class="btn d" data-act="srcDel" data-id="' + x.id + '">Xóa nguồn</button>' : '<span></span>') + '<div class="row"><button type="button" class="btn" data-act="close">Hủy</button><button class="btn p">Lưu</button></div></div></form>');
  if (kind) document.getElementById('mbox').classList.add('wide');
};
A.srcDel = function (d) { if (confirm('Xóa nguồn dữ liệu này?')) api('intSource', { act: 'del', id: d.id }).then(function (ok) { if (ok) closeModal(); }); };
