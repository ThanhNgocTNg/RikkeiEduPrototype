/* Dashboard tài chính + Theo dõi tình hình học viên (v0.6).
   Biểu đồ vẽ bằng SVG thuần, không thư viện. Số liệu tính ở shared/domain.js. */

/* ---------- Bảng màu biểu đồ (đã kiểm tra phân biệt được với người mù màu) ---------- */
var SER = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];

/* ---------- Công cụ vẽ ---------- */
function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function legend(series) { return '<div class="lgd">' + series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>'; }
/* Cột có góc bo ở đầu xa trục, chân cột vuông sát trục */
function barPath(x, y0, y1, w) {
  var h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h); if (h < 0.5) return '';
  if (y1 < y0) return 'M' + x + ',' + y0 + 'V' + (y1 + r) + 'Q' + x + ',' + y1 + ' ' + (x + r) + ',' + y1 + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 + r) + 'V' + y0 + 'Z';
  return 'M' + x + ',' + y0 + 'V' + (y1 - r) + 'Q' + x + ',' + y1 + ' ' + (x + r) + ',' + y1 + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 - r) + 'V' + y0 + 'Z';
}
function dataTable(cats, series, f) {
  return '<details class="dt"><summary>Xem bảng số liệu</summary><div class="tw"><table><thead><tr><th></th>' + cats.map(function (c) { return '<th class="r">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    series.map(function (s) { return '<tr><td>' + esc(s.name) + '</td>' + s.vals.map(function (v) { return '<td class="r">' + f(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
}
/* Biểu đồ cột nhóm. o = {cats, series:[{name,color,vals,colorOf?}], f(v) định dạng, unit, h} */
function vbars(o) {
  var W = 640, H = o.h || 240, L = 46, R = 8, T = 14, B = 28, pw = W - L - R, ph = H - T - B, f = o.f || mil;
  var all = []; o.series.forEach(function (s) { all = all.concat(s.vals); });
  var hi = Math.max.apply(null, all.concat([0])), lo = Math.min.apply(null, all.concat([0])), step = niceMax((hi - lo) / 4 || 1);
  if (o.intAxis) step = Math.max(1, Math.ceil(step));
  var mx = Math.ceil(hi / step) * step || step, mn = Math.floor(lo / step) * step;
  var y = function (v) { return T + (mx - v) / (mx - mn) * ph; }, n = o.cats.length, gw = pw / n, k = o.series.length;
  var bw = Math.min(26, (gw * 0.72 - 2 * (k - 1)) / k), svg = '';
  for (var v = mn; v <= mx + step / 2; v += step) { var yy = y(v); svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" class="gl"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" class="ax" text-anchor="end">' + (o.axf || mil)(v) + '</text>'; }
  o.cats.forEach(function (c, i) {
    var gx = L + gw * i + (gw - (bw * k + 2 * (k - 1))) / 2, tip = '<b>' + esc(o.tipCats ? o.tipCats[i] : c) + '</b>';
    o.series.forEach(function (s, j) { var v = s.vals[i], col = s.colorOf ? s.colorOf(v) : s.color; svg += '<path d="' + barPath(gx + j * (bw + 2), y(0), y(v), bw) + '" fill="' + col + '"/>'; tip += '<br><i style="background:' + col + '"></i>' + esc(s.name) + ': <b>' + f(v) + '</b>' + (o.unit ? ' ' + o.unit : ''); });
    svg += '<text x="' + (L + gw * i + gw / 2) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + esc(c) + '</text>';
    svg += '<rect x="' + (L + gw * i) + '" y="' + T + '" width="' + gw + '" height="' + ph + '" class="hit" data-tip="' + esc(tip) + '"/>';
  });
  if (mn < 0) svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="zl"/>';
  return (o.legend === false ? '' : legend(o.legendItems || o.series)) + '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + svg + '</svg>' + dataTable(o.tipCats || o.cats, o.series, function (v) { return fmt(v); });
}
/* Biểu đồ đường một chuỗi, có vùng nền nhạt và nhãn giá trị cuối */
function lineChart(o) {
  var W = 640, H = o.h || 220, L = 46, R = 40, T = 16, B = 28, pw = W - L - R, ph = H - T - B, vals = o.vals;
  var mx = niceMax(Math.max.apply(null, vals.concat([0]))), mn = 0, n = vals.length;
  var x = function (i) { return L + (n === 1 ? pw / 2 : pw * i / (n - 1)); }, y = function (v) { return T + (mx - v) / (mx - mn) * ph; }, svg = '';
  for (var g = 0; g <= 4; g++) { var v = mn + (mx - mn) * g / 4; svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gl"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + mil(v) + '</text>'; }
  var pts = vals.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ');
  svg += '<polygon points="' + x(0) + ',' + y(0) + ' ' + pts + ' ' + x(n - 1) + ',' + y(0) + '" fill="var(--c1)" opacity=".1"/><polyline points="' + pts + '" fill="none" stroke="var(--c1)" stroke-width="2" stroke-linejoin="round"/>';
  vals.forEach(function (v, i) {
    svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4.5" fill="var(--c1)" stroke="var(--surface)" stroke-width="2"/>';
    svg += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + esc(o.cats[i]) + '</text>';
    var w = n === 1 ? pw : pw / (n - 1);
    svg += '<rect x="' + (x(i) - w / 2) + '" y="' + T + '" width="' + w + '" height="' + ph + '" class="hit" data-tip="' + esc('<b>' + esc(o.tipCats[i]) + '</b><br>' + esc(o.name) + ': <b>' + fmt(v) + '</b> ₫') + '"/>';
  });
  svg += '<text x="' + (x(n - 1) + 8) + '" y="' + (y(vals[n - 1]) + 4) + '" class="ax lbl">' + mil(vals[n - 1]) + '</text>';
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.name) + '">' + svg + '</svg>' + dataTable(o.tipCats, [{ name: o.name, vals: vals }], function (v) { return fmt(v); });
}
/* Thanh ngang có nhãn: rows = [{label, sub, val, txt}] */
function hbars(rows, opt) {
  opt = opt || {}; var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.val); }).concat([1]));
  if (!rows.length) return '<div class="empty">' + (opt.empty || 'Chưa có số liệu.') + '</div>';
  return '<div class="hb">' + rows.map(function (r) {
    return '<div class="hbr"><div class="hbl"><span>' + esc(r.label) + '</span>' + (r.sub ? '<small>' + r.sub + '</small>' : '') + '</div><div class="hbt"><i style="width:' + Math.max(1.5, Math.abs(r.val) / mx * 100) + '%;background:' + (r.color || 'var(--c1)') + '"></i></div><b>' + (r.txt != null ? r.txt : mil(r.val)) + '</b></div>';
  }).join('') + '</div>';
}
function monthsBack(m, n) { var out = [], x = m; for (var i = 0; i < n; i++) { out.unshift(x); x = prevMonth(x); } return out; }
function pctTxt(x) { return (x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%'; }

/* Chú thích nổi khi rê chuột vào biểu đồ */
(function () {
  var tip;
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { if (tip) tip.style.opacity = 0; return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'ctip'; document.body.appendChild(tip); }
    tip.innerHTML = t.getAttribute('data-tip'); tip.style.opacity = 1;
  });
  document.addEventListener('mousemove', function (e) {
    if (!tip || tip.style.opacity === '0') return;
    var x = e.clientX + 14, y = e.clientY + 14, w = tip.offsetWidth, h = tip.offsetHeight;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14;
    tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  });
})();

/* ====================== DASHBOARD TÀI CHÍNH ====================== */
P.dashtc = function () {
  if (!S.acct) return deny();
  var m = UI.month, y = m.slice(0, 4), start = S.acct.start.slice(0, 7), from = (y + '-01') < start ? start : y + '-01';
  var ms = []; for (var x = from; x <= m; x = D_add(x)) ms.push(x);
  var T = financeTrend(S, ms), cats = ms.map(function (k) { return 'T' + (+k.slice(5)); }), tipc = ms.map(function (k) { return mlabel(k); });
  var sum = function (k) { return T.reduce(function (a, r) { return a + r[k]; }, 0); }, last = T[T.length - 1];
  var rev = sum('rev'), exp = sum('exp'), pl = sum('profit'), today = TODAY();
  var ag = receivableAging(S, today), arT = 0, arOd = 0; AGING.forEach(function (a) { arT += ag[a[0]].amt; if (/^a/.test(a[0])) arOd += ag[a[0]].amt; });
  var mix = expenseMix(S, from, m), mixRows = mix.slice(0, 6).map(function (r) { return { label: r.name, sub: 'TK ' + r.no + ' · ' + expGroup(r.no), val: r.amt }; });
  if (mix.length > 6) mixRows.push({ label: 'Khác', sub: (mix.length - 6) + ' tài khoản', val: mix.slice(6).reduce(function (a, r) { return a + r.amt; }, 0), color: 'var(--sub)' });
  var expT = mix.reduce(function (a, r) { return a + r.amt; }, 0); mixRows.forEach(function (r) { r.txt = mil(r.val) + ' <small>' + pctTxt(expT ? r.val / expT : 0) + '</small>'; });
  var cbp = collectedByProgram(S, from, m), heT = {}; cbp.forEach(function (r) { var k = programHe(byId(S.programs, r.id)); heT[k] = (heT[k] || 0) + r.amt; });
  var prog = heList(S, true).filter(function (h) { return heT[h.id]; }).map(function (h) { return { label: h.name, val: heT[h.id], color: 'var(--c3)' }; }).concat(cbp.map(function (r) { var p = byId(S.programs, r.id), H = heOf(S, programHe(p)); return { label: r.name, sub: H.short + (p.group ? ' · ' + p.group : ''), val: r.amt }; }));
  var agRows = AGING.map(function (a) { return { label: a[1], sub: ag[a[0]].n + ' học viên', val: ag[a[0]].amt, color: a[0] === 'nd' ? 'var(--c3)' : a[0] === 'bl' ? 'var(--sub)' : 'var(--c2)' }; }).filter(function (r) { return r.val > 0; });
  var plTag = pl >= 0 ? '<span class="tag g">Lãi</span>' : '<span class="tag w">Lỗ</span>';
  return pageHead('Tài chính – Kế toán', 'Dashboard tài chính', 'Lũy kế ' + mlabel(from).toLowerCase() + ' → ' + mlabel(m).toLowerCase() + '. Số liệu lấy từ chứng từ đã ghi sổ; doanh thu học phí chỉ lên khi đã chạy phân bổ cuối kỳ.') +
    '<div class="kpis">' +
    kpi('Doanh thu lũy kế', mil(rev) + ' <small>triệu ₫</small>', 'trend', '', 'Tháng này: ' + mil(last.rev) + ' triệu') +
    kpi('Chi phí lũy kế', mil(exp) + ' <small>triệu ₫</small>', 'layers', 'y', 'Tháng này: ' + mil(last.exp) + ' triệu') +
    kpi('Lãi / lỗ lũy kế', mil(pl) + ' <small>triệu ₫</small> ' + plTag, 'table', pl >= 0 ? 'g' : 'y', 'Biên lợi nhuận ' + (rev ? pctTxt(pl / rev) : '—')) +
    kpi('Tiền hiện có', mil(last.cash) + ' <small>triệu ₫</small>', 'wallet', 'b', 'Quỹ + ngân hàng cuối ' + mlabel(m).toLowerCase()) +
    kpi('Học phí còn phải thu', mil(arT) + ' <small>triệu ₫</small>', 'cash', 'g', 'Trong đó quá hạn ' + mil(arOd) + ' triệu') + '</div>' +
    '<div class="gridc">' +
    '<div class="card"><div class="ch"><h2>Doanh thu và chi phí theo tháng</h2><span class="small mut">triệu ₫</span></div>' +
    vbars({ cats: cats, tipCats: tipc, unit: 'triệu ₫', label: 'Doanh thu và chi phí theo tháng', series: [{ name: 'Doanh thu', color: SER[0], vals: T.map(function (r) { return r.rev; }) }, { name: 'Chi phí', color: SER[1], vals: T.map(function (r) { return r.exp; }) }] }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Lãi / lỗ từng tháng</h2><span class="small mut">triệu ₫</span></div>' +
    vbars({ cats: cats, tipCats: tipc, unit: 'triệu ₫', label: 'Lãi lỗ từng tháng', legendItems: [{ name: 'Lãi', color: SER[0] }, { name: 'Lỗ', color: SER[1] }], series: [{ name: 'Lãi / lỗ', color: SER[0], colorOf: function (v) { return v < 0 ? SER[1] : SER[0]; }, vals: T.map(function (r) { return r.profit; }) }] }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Dòng tiền vào và ra</h2><span class="small mut">triệu ₫ · không tính chuyển tiền nội bộ</span></div>' +
    vbars({ cats: cats, tipCats: tipc, unit: 'triệu ₫', label: 'Dòng tiền vào và ra', series: [{ name: 'Tiền thu vào', color: SER[0], vals: T.map(function (r) { return r.cin; }) }, { name: 'Tiền chi ra', color: SER[1], vals: T.map(function (r) { return r.cout; }) }] }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Số dư tiền cuối tháng</h2><span class="small mut">triệu ₫ · TK 111 + 112</span></div>' +
    lineChart({ cats: cats, tipCats: tipc, name: 'Số dư tiền', vals: T.map(function (r) { return r.cash; }) }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Cơ cấu chi phí</h2><span class="small mut">lũy kế · triệu ₫</span></div>' + hbars(mixRows) + '</div>' +
    '<div class="card"><div class="ch"><h2>Thực thu học phí theo hệ & chương trình</h2><span class="small mut">lũy kế, đã trừ hoàn · triệu ₫</span></div>' + hbars(prog) + '</div>' +
    '<div class="card"><div class="ch"><h2>Tuổi nợ học phí</h2>' + (can('hv.view') ? '<a href="#/theodoi" data-act="tdTab" data-v="no">Chi tiết công nợ →</a>' : '') + '</div>' + hbars(agRows, { empty: 'Không còn công nợ học phí.' }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Học phí đã thu, chờ ghi nhận doanh thu</h2><span class="small mut">TK 3387 · triệu ₫</span></div>' +
    lineChart({ cats: cats, tipCats: tipc, name: 'Học phí chờ phân bổ', vals: T.map(function (r) { return r.deferred; }) }) + '</div>' +
    '</div>';
};
function expGroup(no) { var p = no.slice(0, 3); return { '154': 'Chi phí đào tạo (giá vốn)', '632': 'Giá vốn', '641': 'Bán hàng – tuyển sinh', '642': 'Quản lý doanh nghiệp', '635': 'Tài chính', '811': 'Khác', '821': 'Thuế TNDN' }[p] || ''; }
function D_add(m) { return addMonths(m + '-01', 1).slice(0, 7); }

/* ====================== THEO DÕI TÌNH HÌNH HỌC VIÊN ====================== */
P.theodoi = function () {
  var tab = UI.tdTab || 'hoc', today = TODAY(), vis = function (en) { return visibleEnrollment(S, ME, en) && (!UI.he || programHe(prog(cls(en.classId).programId)) === UI.he); };
  var seg = '<div class="seg">' + [['hoc', 'Tình trạng học'], ['no', 'Công nợ phải đóng']].map(function (x) { return '<a href="#/theodoi" data-act="tdTab" data-v="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>';
  var heSel = heSelect();
  var head = pageHead('Học vụ', 'Theo dõi học viên', (can('hv.all') ? 'Toàn bộ học viên' : 'Học viên do bạn tư vấn') + ' · số liệu đến hôm nay ' + today + '.', heSel + seg);
  return head + (tab === 'no' ? tdDebt(today, vis) : tdStatus(today, vis));
};
function stName(en) { var s = byId(S.students, en.studentId); return s; }
function tdStatus(today, vis) {
  var ms = monthsBack(UI.month, 6), st = studentStats(S, today, ms, vis), soon = st.reserve.filter(function (r) { return r.left !== null && r.left <= 14; }).length;
  var k = function (s, icon, tone, hint) { return '<a href="#/hocvien" data-act="tdGoSt" data-v="' + s + '" class="kpi-link" title="Xem danh sách ' + s.toLowerCase() + '">' + kpi(s, st.by[s] + ' <small>học viên</small>', icon, tone, hint) + '</a>'; };
  var order = ['Ghi danh mới', 'Thôi học', 'Hoàn thành', 'Bảo lưu'];
  var series = order.map(function (n, i) { return { name: n, color: SER[i], vals: ms.map(function (m) { return st.flow[m][n]; }) }; });
  var rs = Object.keys(st.reasons).sort(function (a, b) { return st.reasons[b] - st.reasons[a]; }).map(function (r) { return { label: r, val: st.reasons[r], txt: st.reasons[r] + ' <small>' + pctTxt(st.reasons[r] / st.quit.length) + '</small>' }; });
  var canSt = can('hv.status');
  var resRows = st.reserve.map(function (r) {
    var s = stName(r.en), c = cls(r.en.classId), left = r.left === null ? '<span class="mut">Chưa hẹn ngày</span>' : r.left < 0 ? '<span class="tag e">Quá hẹn ' + (-r.left) + ' ngày</span>' : r.left <= 14 ? '<span class="tag w">Còn ' + r.left + ' ngày</span>' : '<span class="tag">Còn ' + r.left + ' ngày</span>';
    return '<tr><td>' + who(s.name, s.code + ' · ' + s.phone, '#/hv/' + s.id) + '</td><td>' + esc(prog(c.programId).name) + '<div class="small mut">' + esc(c.code) + '</div></td><td>' + r.from + '<div class="small mut">' + r.days + ' ngày</div></td><td>' + (r.until || '—') + '</td><td>' + left + '</td><td style="white-space:normal;min-width:160px">' + esc(r.reason) + '</td><td class="r">' + fmt(r.debt) + '</td><td>' + (canSt ? '<button class="btn s" data-act="statusForm" data-id="' + r.en.id + '" data-to="Đang học">Cho học lại</button>' : '') + '</td></tr>';
  }).join('');
  var quitRows = st.quit.map(function (q) {
    var s = stName(q.en), c = cls(q.en.classId);
    return '<tr><td>' + who(s.name, s.code, '#/hv/' + s.id) + '</td><td>' + esc(c.code) + '</td><td>' + q.date + '</td><td style="white-space:normal;min-width:180px">' + esc(q.reason) + (q.note ? '<div class="small mut">' + esc(q.note) + '</div>' : '') + '</td><td class="r">' + fmt(q.paid) + '</td><td class="r">' + fmt(q.refunded) + '</td><td class="r"><b>' + fmt(q.unpaid) + '</b></td></tr>';
  }).join('');
  return '<div class="kpis">' +
    k('Đang học', 'book', 'g', pctTxt(st.total ? st.by['Đang học'] / st.total : 0) + ' tổng số ghi danh') +
    k('Đã đặt cọc', 'wallet', 'b', 'Chờ khai giảng') +
    k('Bảo lưu', 'history', 'y', soon ? soon + ' người sắp hết hạn bảo lưu' : 'Tỷ lệ ' + pctTxt(st.reserveRate)) +
    k('Thôi học', 'alert', '', 'Tỷ lệ ' + pctTxt(st.quitRate) + ' · bỏ dở ' + mil(st.lost) + ' triệu') +
    k('Chấm dứt HĐ', 'doc', 'y', st.term.length ? 'Còn thu ' + mil(st.term.reduce(function (a, t) { return a + t.debt; }, 0)) + ' · phải hoàn ' + mil(st.term.reduce(function (a, t) { return a + t.refundDue; }, 0)) + ' triệu' : 'Thanh lý hợp đồng đào tạo') +
    k('Hoàn thành', 'check', 'g', 'Đã học xong khóa') + '</div>' +
    '<div class="gridc"><div class="card"><div class="ch"><h2>Biến động học viên 6 tháng</h2><span class="small mut">số lượt</span></div>' +
    vbars({ cats: ms.map(function (m) { return 'T' + (+m.slice(5)); }), tipCats: ms.map(mlabel), series: series, f: function (v) { return v; }, axf: function (v) { return v; }, intAxis: true, unit: 'học viên', label: 'Biến động học viên' }) + '</div>' +
    '<div class="card"><div class="ch"><h2>Lý do thôi học</h2><span class="small mut">' + st.quit.length + ' học viên</span></div>' + hbars(rs, { empty: 'Chưa có học viên thôi học.' }) +
    note('i', 'Thôi học: phần học phí chưa đóng không thu nữa và được tính là <b>học phí bỏ dở</b>. Hoàn thành khóa mà chưa đóng đủ thì <b>vẫn còn công nợ</b>.') + '</div></div>' +
    '<div class="card flush"><div class="ch"><h2>Đang bảo lưu</h2><span class="small mut">Trong thời gian bảo lưu không tính quá hạn; khi cho học lại, hạn các đợt chưa đóng tự lùi theo số ngày đã nghỉ.</span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Chương trình · Lớp</th><th>Bảo lưu từ</th><th>Hẹn quay lại</th><th>Còn lại</th><th>Lý do</th><th class="r">Còn nợ</th><th></th></tr></thead><tbody>' +
    (resRows || '<tr><td colspan="8" class="empty">Không có học viên đang bảo lưu.</td></tr>') + '</tbody></table></div></div>' +
    '<div class="card flush"><div class="ch"><h2>Thôi học</h2><span class="small mut">Tổng học phí bỏ dở: <b>' + fmt(st.lost) + ' ₫</b></span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Lớp</th><th>Ngày nghỉ</th><th>Lý do</th><th class="r">Đã đóng</th><th class="r">Đã hoàn</th><th class="r">Học phí bỏ dở</th></tr></thead><tbody>' +
    (quitRows || '<tr><td colspan="7" class="empty">Chưa có học viên thôi học.</td></tr>') + '</tbody></table></div></div>' +
    '<div class="card flush"><div class="ch"><h2>Chấm dứt hợp đồng</h2><span class="small mut">Thanh lý có quyết toán: học viên chịu học phí theo thời gian đã học + phí phạt; đóng thừa phải hoàn, đóng thiếu còn phải thu.</span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Lớp</th><th>Ngày thanh lý</th><th>Lý do · bên đề nghị</th><th class="r">Học viên chịu</th><th class="r">Đã đóng ròng</th><th class="r">Còn phải thu</th><th class="r">Phải hoàn</th></tr></thead><tbody>' +
    (st.term.map(function (t) { var s = stName(t.en); return '<tr><td>' + who(s.name, s.code, '#/hv/' + s.id) + '</td><td>' + esc(cls(t.en.classId).code) + '</td><td>' + t.date + '</td><td style="white-space:normal;min-width:180px">' + esc(t.reason) + '<div class="small mut">' + esc(t.by) + (t.note ? ' · ' + esc(t.note) : '') + '</div></td><td class="r">' + fmt(t.keep) + (t.penalty ? '<div class="small mut">gồm phạt ' + fmt(t.penalty) + '</div>' : '') + '</td><td class="r">' + fmt(t.net) + '</td><td class="r">' + (t.debt ? '<b>' + fmt(t.debt) + '</b>' : '<span class="mut">0</span>') + '</td><td class="r">' + (t.refundDue ? '<b>' + fmt(t.refundDue) + '</b>' : '<span class="mut">0</span>') + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="empty">Chưa có hợp đồng nào chấm dứt.</td></tr>') + '</tbody></table></div></div>';
}
function tdDebt(today, vis) {
  var ag = receivableAging(S, today, vis), tot = 0, od = 0;
  AGING.forEach(function (a) { tot += ag[a[0]].amt; if (/^a/.test(a[0])) od += ag[a[0]].amt; });
  var up = upcomingDue(S, today, 30, vis), upT = up.reduce(function (a, r) { return a + r.rest; }, 0);
  var agRows = AGING.map(function (a) { return { label: a[1], sub: ag[a[0]].n + ' học viên', val: ag[a[0]].amt, txt: fmt(ag[a[0]].amt) + ' ₫', color: a[0] === 'nd' ? 'var(--c3)' : a[0] === 'bl' ? 'var(--sub)' : 'var(--c2)' }; });
  var byC = debtBy(S, today, function (en) { return en.consultants.map(function (c) { return [c.empId, emp(c.empId).name, c.pct]; }); }, vis);
  var byP = debtBy(S, today, function (en) { var p = prog(cls(en.classId).programId); return [p.id, p.name]; }, vis);
  var grp = function (rows, title) {
    return '<div class="card flush"><div class="ch"><h2>' + title + '</h2></div><div class="tw"><table><thead><tr><th>' + (title.indexOf('tư vấn') > 0 ? 'Tư vấn viên' : 'Chương trình') + '</th><th class="r">Ghi danh còn nợ</th><th class="r">Còn nợ</th><th class="r">Quá hạn</th></tr></thead><tbody>' +
      (rows.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="r">' + r.n + '</td><td class="r"><b>' + fmt(r.debt) + '</b></td><td class="r">' + (r.od ? '<span class="red">' + fmt(r.od) + '</span>' : '<span class="mut">0</span>') + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="empty">Không có công nợ.</td></tr>') + '</tbody></table></div></div>';
  };
  return '<div class="kpis">' +
    kpi('Tổng còn phải thu', mil(tot) + ' <small>triệu ₫</small>', 'wallet', 'b', 'Không gồm học viên thôi học; gồm phần còn thu theo thanh lý HĐ') +
    kpi('Đã quá hạn', '<span class="red">' + mil(od) + '</span> <small>triệu ₫</small>', 'alert', 'r', pctTxt(tot ? od / tot : 0) + ' tổng công nợ') +
    kpi('Đến hạn trong 30 ngày', mil(upT) + ' <small>triệu ₫</small>', 'cash', 'g', up.length + ' đợt cần thu') +
    kpi('Đang bảo lưu', mil(ag.bl.amt) + ' <small>triệu ₫</small>', 'history', 'y', 'Tạm dừng, chưa tính quá hạn') + '</div>' +
    '<div class="grid2"><div class="card"><div class="ch"><h2>Tuổi nợ học phí</h2><span class="small mut">số tiền còn phải đóng theo số ngày quá hạn</span></div>' + hbars(agRows) + '</div>' + grp(byP, 'Công nợ theo chương trình') + '</div>' +
    '<div class="card flush"><div class="ch"><h2>Sắp đến hạn trong 30 ngày</h2><span class="small mut">' + up.length + ' đợt · ' + fmt(upT) + ' ₫</span></div><div class="tw"><table><thead><tr><th>Học viên</th><th>Lớp</th><th>Đợt</th><th>Hạn đóng</th><th class="r">Số tiền</th><th>Tư vấn viên</th><th></th></tr></thead><tbody>' +
    (up.map(function (u) { var s = stName(u.en); return '<tr><td>' + who(s.name, s.phone, '#/hv/' + s.id) + '</td><td>' + esc(cls(u.en.classId).code) + '</td><td>Đợt ' + u.no + '</td><td>' + u.due + '<div class="small mut">còn ' + daysBetween(today, u.due) + ' ngày</div></td><td class="r"><b>' + fmt(u.rest) + '</b></td><td>' + u.en.consultants.map(function (c) { return esc(emp(c.empId).name); }).join(', ') + '</td><td class="r">' + (can('hv.receipt') ? '<button class="btn s" data-act="receiptForm" data-id="' + u.en.id + '">Thu tiền</button>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="7" class="empty">Không có đợt nào đến hạn trong 30 ngày tới.</td></tr>') +
    '</tbody></table></div></div>' + grp(byC, 'Công nợ theo tư vấn viên');
}

/* ---------- Đổi trạng thái học viên (thay bản cũ): chỉ hiện trạng thái hợp lệ + trường theo từng trường hợp ---------- */
A.tdGoSt = function (d, e) { e.preventDefault(); UI.st = d.v; UI.debt = false; location.hash = '#/hocvien'; };
A.tdTab = function (d, e) { e.preventDefault(); UI.tdTab = d.v; if (location.hash !== '#/theodoi') location.hash = '#/theodoi'; else render(); };
A.statusForm = function (d) {
  var en = byId(S.enrollments, d.id), opts = TRANSITIONS[en.status] || [], c = cls(en.classId);
  if (!opts.length) { toast('Học viên đã ' + en.status.toLowerCase() + ', không đổi trạng thái được nữa.', true); return; }
  var to = d.to && opts.indexOf(d.to) >= 0 ? d.to : opts[0];
  var sameProg = S.classes.filter(function (x) { return x.programId === c.programId; });
  var res = en.reserve ? '<p class="sub">Đang bảo lưu từ ' + en.reserve.from + (en.reserve.until ? ', hẹn quay lại ' + en.reserve.until : '') + '.</p>' : '';
  openModal('<div><h2 style="font-size:20px">Đổi trạng thái</h2><p class="sub">Hiện tại: ' + stTag(en.status) + '</p>' + res + '</div><form data-form="status" id="stf"><input type="hidden" name="id" value="' + en.id + '"><div class="fg">' +
    '<label class="f">Chuyển sang<select name="status" id="stSel">' + opts.map(function (s) { return '<option' + (s === to ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">Ngày hiệu lực<input name="date" type="date" value="' + TODAY() + '"></label>' +
    '<label class="f" data-for="Bảo lưu">Hẹn ngày quay lại học<input name="until" type="date" value="' + addMonths(TODAY(), 3) + '"></label>' +
    '<label class="f" data-for="Thôi học">Lý do thôi học<select name="quitReason">' + QUIT_REASONS.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
    '<label class="f" data-for="Chấm dứt HĐ">Lý do chấm dứt<select name="termReason">' + TERM_REASONS.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
    '<label class="f" data-for="Chấm dứt HĐ">Bên đề nghị<select name="termBy">' + TERM_BY.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
    '<label class="f" data-for="Chấm dứt HĐ">Số biên bản thanh lý<input name="contractNo" placeholder="VD: TL-2026-015"></label>' +
    '<label class="f" data-for="Chấm dứt HĐ">Học phí theo thời gian đã học (₫)<input name="keep" id="tmKeep" type="number" min="0" max="' + en.payable + '"></label>' +
    '<label class="f" data-for="Chấm dứt HĐ">Phí phạt / bồi thường (₫)<input name="penalty" id="tmPen" type="number" min="0" value="0"></label>' +
    '<div class="f full" data-for="Chấm dứt HĐ"><div class="note i" id="tmCalc" style="margin:0"></div></div>' +
    (en.status === 'Bảo lưu' ? '<label class="f" data-for="Đang học">Học tiếp ở lớp<select name="classId">' + sameProg.map(function (x) { return '<option value="' + x.id + '"' + (x.id === en.classId ? ' selected' : '') + '>' + esc(x.code) + ' · khai giảng ' + x.start + '</option>'; }).join('') + '</select></label>' : '') +
    '<label class="f full"><span id="stRl">Lý do (bắt buộc)</span><input name="reason" id="stR"></label>' +
    '<div class="full small mut" id="stHint"></div></div>' + mfoot('Lưu') + '</form>');
  stSync();
};
var ST_HINT = {
  'Bảo lưu': 'Trong thời gian bảo lưu: không tính quá hạn, dừng phân bổ doanh thu. Học viên xuất hiện ở danh sách "Đang bảo lưu" và được nhắc khi sắp đến ngày hẹn.',
  'Thôi học': 'Phần học phí chưa đóng sẽ không thu nữa (tính là học phí bỏ dở). Nếu cần trả lại tiền, dùng nút "Hoàn phí".',
  'Chấm dứt HĐ': 'Thanh lý hợp đồng đào tạo: học viên chịu học phí theo thời gian đã học (đã tự gợi ý, trừ thời gian bảo lưu) cộng phí phạt nếu có. Đóng thừa thì phải hoàn, đóng thiếu thì còn phải thu. Không đổi lại trạng thái được.',
  'Đang học': 'Nếu quay lại từ bảo lưu: hạn các đợt chưa đóng tự lùi theo số ngày đã nghỉ.',
  'Hoàn thành': 'Nếu học viên chưa đóng đủ, phần còn lại vẫn là công nợ phải thu.'
};
function stSync() {
  var sel = document.getElementById('stSel'); if (!sel) return; var v = sel.value;
  document.querySelectorAll('#stf [data-for]').forEach(function (el) { el.style.display = el.getAttribute('data-for') === v ? '' : 'none'; });
  var opt = v === 'Thôi học' || v === 'Chấm dứt HĐ';
  document.getElementById('stRl').textContent = opt ? 'Ghi chú thêm (không bắt buộc)' : 'Lý do (bắt buộc)';
  document.getElementById('stR').required = !opt;
  var kp = document.getElementById('tmKeep'); if (kp && v === 'Chấm dứt HĐ') { var f = document.getElementById('stf'), en = byId(S.enrollments, f.id.value), sg = termSuggest(S, en, f.date.value || TODAY()); if (!kp.dataset.touched) kp.value = sg.studied; kp.dataset.frac = Math.round(sg.frac * 100); tmCalc(); }
  document.getElementById('stHint').textContent = ST_HINT[v] || '';
}
function tmCalc() {
  var f = document.getElementById('stf'), out = document.getElementById('tmCalc'); if (!f || !out) return; var en = byId(S.enrollments, f.id.value), net = netPaid(S, en);
  var keep = (+document.getElementById('tmKeep').value || 0) + (+document.getElementById('tmPen').value || 0), d = net - keep;
  out.innerHTML = '<div>Gợi ý theo tiến độ: đã học khoảng <b>' + (document.getElementById('tmKeep').dataset.frac || 0) + '%</b> khóa. Học viên chịu <b>' + fmt(keep) + ' ₫</b>, đã đóng ròng ' + fmt(net) + ' ₫ → ' + (d > 0 ? '<b>trung tâm phải hoàn ' + fmt(d) + ' ₫</b>' : d < 0 ? '<b>còn phải thu ' + fmt(-d) + ' ₫</b>' : '<b>đã đủ, không phát sinh</b>') + '.</div>';
}
document.addEventListener('change', function (e) { if (e.target.id === 'stSel' || (e.target.name === 'date' && e.target.form && e.target.form.id === 'stf')) stSync(); });
document.addEventListener('input', function (e) { if (e.target.id === 'tmKeep' || e.target.id === 'tmPen') { if (e.target.id === 'tmKeep') e.target.dataset.touched = 1; tmCalc(); } });
