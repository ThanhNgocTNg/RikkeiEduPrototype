/* Phân hệ Tài chính – Kế toán (GĐ4). Tổ chức giống MISA AMIS Kế toán:
   Tổng quan → Quỹ → Ngân hàng → Mua bán & công nợ → Tổng hợp & cuối kỳ → Sổ sách & báo cáo → Danh mục.
   Nạp sau app.js; dùng chung các hàm tiện ích (fmt, esc, ic, kpi, note, openModal, api, …). */
'use strict';
UI.kbank = ''; UI.ktab = 'ncc'; UI.rep = 'cdtk'; UI.racc = '1111'; UI.kfrom = ''; UI.dm = 'tk';

function A_() { return S.acct; }
function accName(no) { var a = acctOf(S, no); return a ? a.name : ''; }
function accLbl(no) { return no ? '<span class="mono">' + esc(no) + '</span> <span class="mut small">' + esc(accName(no)) + '</span>' : ''; }
function bankName(id) { var b = (A_().banks || []).find(function (x) { return x.id === id; }); return b ? b.name : ''; }
function leafOpts(sel, filter) {
  return '<option value="">— Chọn tài khoản —</option>' + A_().accounts.filter(function (a) { return isLeaf(S, a.no) && (!filter || filter(a.no)); })
    .map(function (a) { return '<option value="' + a.no + '"' + (a.no === sel ? ' selected' : '') + '>' + a.no + ' – ' + esc(a.name) + '</option>'; }).join('');
}
function partnerOpts(sel, kinds) {
  var groups = { nv: S.employees, ncc: A_().suppliers, kh: A_().customers, hv: S.students };
  return '<option value="">— Không chọn —</option>' + (kinds || ['ncc', 'kh', 'nv', 'hv']).map(function (k) {
    return '<optgroup label="' + PARTNER_KINDS[k] + '">' + (groups[k] || []).map(function (o) { var v = k + ':' + o.id; return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</optgroup>';
  }).join('');
}
function bankOpts(sel) { return A_().banks.map(function (b) { return '<option value="' + b.id + '"' + (b.id === sel ? ' selected' : '') + '>' + esc(b.name) + ' · ' + esc(b.no) + '</option>'; }).join(''); }
function pTxt(p) { return p ? esc(partnerName(S, p)) : '<span class="mut">—</span>'; }
function statusTag(v) { return v.posted ? '<span class="tag g">Đã ghi sổ</span>' : '<span class="tag w">Chưa ghi sổ</span>'; }
function srcTag(v) { return v.source ? '<span class="tag b plain">' + esc(SYS_SOURCES[v.source] || v.source) + '</span>' : '<span class="tag plain">Lập tay</span>'; }
function lockInfo() { return A_().lockedTo ? 'Sổ đã khóa đến hết ' + mlabel(A_().lockedTo).toLowerCase() : 'Chưa khóa sổ kỳ nào'; }
function mEnd(m) { return monthEnd(m); }
function yearFrom() { return UI.kfrom || (UI.month.slice(0, 4) + '-01'); }
function vById(id) { return allVouchers(S).find(function (v) { return v.id === id; }); }
function money(n, cls) { return '<span class="' + (cls || '') + '">' + fmt(n) + '</span>'; }

/* ---------- Bảng danh sách chứng từ ---------- */
function vTable(list, empty) {
  return '<div class="tw"><table><thead><tr><th>Ngày hạch toán</th><th>Số chứng từ</th><th>Loại</th><th>Diễn giải</th><th>Đối tượng</th><th class="r">Số tiền</th><th>Trạng thái</th><th></th></tr></thead><tbody>' +
    (list.map(function (v) {
      return '<tr><td>' + v.date + '</td><td class="mono"><a href="#" data-act="kView" data-id="' + v.id + '">' + esc(v.no || '(chưa đánh số)') + '</a></td><td>' + esc(VTYPES[v.type].short) + '<div>' + srcTag(v) + '</div></td><td style="white-space:normal;max-width:360px">' + esc(v.desc) + '</td><td>' + (v.p ? pTxt(v.p) : v.pName ? esc(v.pName) : pTxt(null)) + '</td><td class="r"><b>' + fmt(voucherTotal(v)) + '</b></td><td>' + statusTag(v) + '</td><td class="r"><button class="btn s" data-act="kView" data-id="' + v.id + '">Xem</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="empty">' + (empty || 'Chưa có chứng từ.') + '</td></tr>') + '</tbody></table></div>';
}
/* ---------- Sổ quỹ / sổ tiền gửi ---------- */
function bookTable(bk, inLbl, outLbl) {
  return '<div class="tw"><table><thead><tr><th>Ngày</th><th>Số chứng từ</th><th>Diễn giải</th><th>Đối tượng</th><th>TK đối ứng</th><th class="r">' + inLbl + '</th><th class="r">' + outLbl + '</th><th class="r">Tồn</th></tr></thead><tbody>' +
    '<tr><td colspan="7" class="mut">Số tồn đầu kỳ</td><td class="r"><b>' + fmt(bk.open) + '</b></td></tr>' +
    bk.rows.map(function (r) { return '<tr><td>' + r.date + '</td><td class="mono"><a href="#" data-act="kView" data-id="' + r.v.id + '">' + esc(r.v.no) + '</a></td><td style="white-space:normal;max-width:340px">' + esc(r.desc) + '</td><td>' + pTxt(r.p) + '</td><td class="mono">' + esc(r.counter) + '</td><td class="r grn">' + (r.dr ? fmt(r.dr) : '') + '</td><td class="r red">' + (r.cr ? fmt(r.cr) : '') + '</td><td class="r">' + fmt(r.bal) + '</td></tr>'; }).join('') +
    '<tr class="tot"><td colspan="5">Cộng phát sinh · tồn cuối kỳ</td><td class="r">' + fmt(bk.dr) + '</td><td class="r">' + fmt(bk.cr) + '</td><td class="r">' + fmt(bk.close) + '</td></tr></tbody></table></div>';
}
function noAcct() { return note('w', 'Chưa có dữ liệu kế toán hoặc bạn chưa được cấp quyền xem.', 'lock'); }

/* ========== Tổng quan tài chính (sơ đồ quy trình giống màn hình chính của MISA) ========== */
P.taichinh = function () {
  if (!S.acct) return noAcct();
  var m = UI.month, to = mEnd(m), B = balances(S, m + '-01', to), is = incomeStatement(S, m.slice(0, 4) + '-01', m);
  var un = A_().vouchers.filter(function (v) { return !v.posted; });
  function tile(t, icon, label, hint) { return can('kt.voucher') ? '<button class="flow" data-act="kForm" data-t="' + t + '">' + '<span class="tile">' + ic(icon) + '</span><b>' + label + '</b><small>' + hint + '</small></button>' : ''; }
  var steps = closeSteps(m);
  return pageHead('Tài chính – Kế toán', 'Tổng quan tài chính', 'Số liệu đến hết ' + mlabel(m).toLowerCase() + ' · ' + lockInfo() + '. Học phí và bảng lương tự sinh chứng từ, kế toán không nhập lại.') +
    '<div class="kpis k3">' + kpi('Tiền mặt tại quỹ', mil(B['111'].close) + ' <small>triệu ₫</small>', 'cash', 'g', 'TK 111') + kpi('Tiền gửi ngân hàng', mil(B['112'].close) + ' <small>triệu ₫</small>', 'wallet', 'b', 'TK 112 · ' + A_().banks.length + ' tài khoản') +
    kpi('Phải thu khách hàng', mil(B['131'].close) + ' <small>triệu ₫</small>', 'trend', '', 'TK 131 (doanh nghiệp)') + kpi('Phải trả nhà cung cấp', mil(-B['331'].close) + ' <small>triệu ₫</small>', 'alert', 'b', 'TK 331') +
    kpi('Học phí chờ phân bổ', mil(-B['3387'].close) + ' <small>triệu ₫</small>', 'layers', 'y', 'TK 3387 – đã thu, chưa dạy') + kpi('Lãi / lỗ từ đầu năm', '<span class="' + (is.c60 < 0 ? 'red' : 'grn') + '">' + mil(is.c60) + '</span> <small>triệu ₫</small>', 'table', is.c60 < 0 ? 'r' : 'g', 'Trước kết chuyển, tháng 1 → ' + (+m.slice(5))) + '</div>' +
    (misaMonth(m) ? note('g', 'Từ ' + A_().misa.from + ' kế toán <b>nhập liệu trên MISA</b>, hệ thống nhận sổ từ MISA và đối chiếu với học phí. <a href="#/misa">Nhập dữ liệu MISA →</a>', 'info') : '') +
    (can('kt.voucher') && !misaMonth(m) ? '<div class="card"><div class="ch"><h2>Bạn muốn làm gì?</h2><span class="small mut">Bấm vào một nghiệp vụ để lập chứng từ</span></div>' +
      '<div class="flows"><div><div class="sec">Quỹ tiền mặt</div>' + tile('PT', 'cash', 'Thu tiền mặt', 'Phiếu thu') + tile('PC', 'cash', 'Chi tiền mặt', 'Phiếu chi') + '</div>' +
      '<div><div class="sec">Ngân hàng</div>' + tile('NTTK', 'wallet', 'Thu tiền gửi', 'Báo có') + tile('UNC', 'wallet', 'Chi tiền gửi', 'Ủy nhiệm chi') + tile('CTNB', 'arrow', 'Chuyển tiền nội bộ', 'Giữa các tài khoản') + '</div>' +
      '<div><div class="sec">Mua bán</div>' + tile('MDV', 'box', 'Mua dịch vụ', 'Thuê nhà, quảng cáo…') + tile('BDV', 'trend', 'Bán dịch vụ', 'Đào tạo doanh nghiệp') + '</div>' +
      '<div><div class="sec">Tổng hợp</div>' + tile('NVK', 'book', 'Nghiệp vụ khác', 'Bút toán Nợ / Có') + '<a class="flow" href="#/tonghop"><span class="tile">' + ic('check') + '</span><b>Cuối kỳ</b><small>' + steps.filter(function (s) { return s.done; }).length + '/' + steps.length + ' bước xong</small></a></div></div></div>' : '') +
    '<div class="card flush"><div class="ch"><h2>Chứng từ chưa ghi sổ</h2><span class="tag ' + (un.length ? 'w' : 'g') + ' plain">' + un.length + '</span></div>' + vTable(un, 'Tất cả chứng từ đã được ghi sổ.') + '</div>';
};

/* ========== Quỹ tiền mặt ========== */
P.quy = function () {
  if (!S.acct) return noAcct();
  var m = UI.month, bk = accountBook(S, '1111', m + '-01', mEnd(m)), un = A_().vouchers.filter(function (v) { return !v.posted && (v.type === 'PT' || v.type === 'PC'); });
  var acts = can('kt.voucher') ? '<button class="btn" data-act="kForm" data-t="PC">' + ic('cash') + 'Chi tiền</button><button class="btn p" data-act="kForm" data-t="PT">' + ic('plus') + 'Thu tiền</button>' : '';
  return pageHead('Tài chính – Kế toán', 'Quỹ tiền mặt', 'Sổ quỹ ' + mlabel(m).toLowerCase() + '. Phiếu thu học phí bằng tiền mặt tự vào sổ quỹ.', acts) +
    '<div class="kpis">' + kpi('Tồn đầu kỳ', fmt(bk.open), 'wallet') + kpi('Tổng thu', fmt(bk.dr), 'trend', 'g') + kpi('Tổng chi', fmt(bk.cr), 'alert', 'r') + kpi('Tồn cuối kỳ', '<b>' + fmt(bk.close) + '</b>', 'cash', 'b') + '</div>' +
    (un.length ? '<div class="card flush"><div class="ch"><h2>Phiếu chưa ghi sổ</h2><span class="small mut">Chưa ghi sổ thì chưa vào sổ quỹ</span></div>' + vTable(un) + '</div>' : '') +
    '<div class="card flush"><div class="ch"><h2>Sổ quỹ tiền mặt</h2><button class="btn s" data-act="kCsvBook" data-no="1111">' + ic('download') + 'Xuất Excel (CSV)</button></div>' + bookTable(bk, 'Thu', 'Chi') + '</div>';
};

/* ========== Ngân hàng ========== */
P.nganhang = function () {
  if (!S.acct) return noAcct();
  var m = UI.month, bks = A_().banks, sel = UI.kbank && bks.some(function (b) { return b.id === UI.kbank; }) ? UI.kbank : '';
  var bk = accountBook(S, '1121', m + '-01', mEnd(m), sel);
  var cards = '<div class="kpis">' + bks.map(function (b) { var x = accountBook(S, '1121', '0000-00-00', mEnd(m), b.id); return '<a href="#/nganhang" data-act="kBank" data-v="' + b.id + '" class="kpi" style="color:var(--ink);' + (b.id === sel ? 'border-color:var(--brand);box-shadow:0 0 0 4px var(--brand-100)' : '') + '"><div class="top2"><span>' + esc(b.name) + '</span><span class="tile b">' + ic('wallet') + '</span></div><div class="v">' + fmt(x.close) + '</div><div class="h mono">' + esc(b.no) + '</div></a>'; }).join('') + '</div>';
  var acts = can('kt.voucher') ? '<button class="btn" data-act="kForm" data-t="CTNB">' + ic('arrow') + 'Chuyển tiền nội bộ</button><button class="btn" data-act="kForm" data-t="UNC">Chi tiền (UNC)</button><button class="btn p" data-act="kForm" data-t="NTTK">' + ic('plus') + 'Thu tiền gửi</button>' : '';
  var un = A_().vouchers.filter(function (v) { return !v.posted && ['NTTK', 'UNC', 'CTNB'].indexOf(v.type) >= 0; });
  return pageHead('Tài chính – Kế toán', 'Ngân hàng', 'Học phí chuyển khoản tự vào sổ tiền gửi. Bấm một tài khoản để xem sổ riêng.', acts) + cards +
    (un.length ? '<div class="card flush"><div class="ch"><h2>Chứng từ chưa ghi sổ</h2></div>' + vTable(un) + '</div>' : '') +
    '<div class="card flush"><div class="ch"><h2>Sổ tiền gửi · ' + (sel ? esc(bankName(sel)) : 'tất cả tài khoản') + ' · ' + mlabel(m).toLowerCase() + '</h2><div class="row">' + (sel ? '<a href="#/nganhang" data-act="kBank" data-v="">Xem tất cả</a>' : '') + '<button class="btn s" data-act="kCsvBook" data-no="1121">' + ic('download') + 'Xuất CSV</button></div></div>' + bookTable(bk, 'Thu vào', 'Chi ra') + '</div>';
};

/* ========== Mua bán & công nợ ========== */
P.muaban = function () {
  if (!S.acct) return noAcct();
  var m = UI.month, from = m + '-01', to = mEnd(m), t = UI.ktab;
  var tabs = [['ncc', 'Phải trả nhà cung cấp', '331'], ['kh', 'Phải thu khách hàng', '131'], ['tu', 'Tạm ứng nhân viên', '141'], ['ct', 'Chứng từ mua / bán', '']];
  var seg = '<div class="seg">' + tabs.map(function (x) { return '<a href="#/muaban" data-act="kTab" data-v="' + x[0] + '" class="' + (x[0] === t ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>';
  var body;
  if (t === 'ct') body = vTable(allVouchers(S).filter(function (v) { return (v.type === 'MDV' || v.type === 'BDV') && v.date >= from && v.date <= to; }), 'Không có chứng từ mua / bán trong kỳ.');
  else {
    var acc = tabs.find(function (x) { return x[0] === t; })[2], rows = partnerLedger(S, acc, from, to), sign = acc === '331' ? -1 : 1, T = { open: 0, dr: 0, cr: 0, close: 0 };
    rows.forEach(function (r) { ['open', 'dr', 'cr', 'close'].forEach(function (k) { T[k] += r[k]; }); });
    body = '<div class="tw"><table><thead><tr><th>Đối tượng</th><th class="r">Đầu kỳ</th><th class="r">Phát sinh Nợ</th><th class="r">Phát sinh Có</th><th class="r">' + (acc === '331' ? 'Còn phải trả' : acc === '141' ? 'Chưa hoàn ứng' : 'Còn phải thu') + '</th></tr></thead><tbody>' +
      (rows.map(function (r) { return '<tr><td>' + who(r.name, PARTNER_KINDS[r.p.k] || '') + '</td><td class="r">' + fmt(sign * r.open) + '</td><td class="r">' + fmt(r.dr) + '</td><td class="r">' + fmt(r.cr) + '</td><td class="r"><b>' + fmt(sign * r.close) + '</b></td></tr>'; }).join('') || '<tr><td colspan="5" class="empty">Không có công nợ.</td></tr>') +
      '<tr class="tot"><td>Tổng</td><td class="r">' + fmt(sign * T.open) + '</td><td class="r">' + fmt(T.dr) + '</td><td class="r">' + fmt(T.cr) + '</td><td class="r">' + fmt(sign * T.close) + '</td></tr></tbody></table></div>';
  }
  var acts = can('kt.voucher') ? '<button class="btn" data-act="kForm" data-t="BDV">' + ic('trend') + 'Bán dịch vụ</button><button class="btn p" data-act="kForm" data-t="MDV">' + ic('plus') + 'Mua dịch vụ</button>' : '';
  return pageHead('Tài chính – Kế toán', 'Mua bán & công nợ', 'Công nợ theo từng đối tượng trong ' + mlabel(m).toLowerCase() + '. Trả tiền nhà cung cấp: lập Phiếu chi hoặc Ủy nhiệm chi, chọn lý do "Trả tiền nhà cung cấp".', acts) +
    '<div class="card flush"><div class="ch">' + seg + '</div>' + body + '</div>';
};

/* ========== Tổng hợp & cuối kỳ ========== */
function misaMonth(m) { return misaMode(S) && mEnd(m) >= A_().misa.from; }
function closeSteps(m) {
  if (misaMonth(m)) {
    var nv = A_().vouchers.filter(function (v) { return v.source === 'misa' && v.date.slice(0, 7) === m; }).length, rc = misaRecon(S, m), lk = isLocked(S, mEnd(m));
    return [
      { k: 'misa', t: 'Nhập sổ nhật ký chung tháng này từ MISA', d: nv ? 'Đã có ' + nv + ' chứng từ từ MISA' : 'Xuất Sổ nhật ký chung trên MISA rồi dán vào trang Nhập từ MISA', done: !!nv, href: '#/misa' },
      { k: 'recon', t: 'Đối chiếu học phí với MISA', d: !nv ? 'Chờ nhập dữ liệu MISA' : rc.ok ? 'Khớp: ' + fmt(rc.sys) + ' ₫' : 'Lệch ' + fmt(rc.diff) + ' ₫ · ' + rc.onlySys.length + ' phiếu chỉ có trên hệ thống, ' + rc.onlyMisa.length + ' bút toán chỉ có trên MISA', done: nv && rc.ok, href: '#/misa' },
      { k: 'lock', t: 'Khóa sổ kỳ kế toán', d: lk ? 'Đã khóa' : 'Khóa sau khi MISA đã khóa sổ kỳ này', done: lk }];
  }
  var end = mEnd(m), un = A_().vouchers.filter(function (v) { return !v.posted && v.date <= end; }).length, locked = isLocked(S, end);
  var hv = S.hc && sysVoucher(S, 'hc', m), al = sysVoucher(S, 'alloc', m), pr = sysVoucher(S, 'payroll', m), sp = sysVoucher(S, 'salarypay', m), cl = sysVoucher(S, 'close', m), rk = !!(S.rankings[m] && S.rankings[m].locked);
  return [
    { k: 'post', t: 'Ghi sổ đủ chứng từ trong kỳ', d: un ? un + ' chứng từ chưa ghi sổ' : 'Không còn chứng từ chưa ghi sổ', done: !un },
    { k: 'alloc', t: 'Phân bổ doanh thu học phí', d: al ? 'Đã phân bổ ' + fmt(voucherTotal(al)) + ' ₫ (' + al.lines.length + ' học viên)' : 'Chuyển học phí đã thu (TK 3387) sang doanh thu (TK 5113) theo tiến độ khóa học', done: !!al, run: 'alloc' },
    { k: 'payroll', t: 'Hạch toán lương, bảo hiểm, thuế TNCN', d: pr ? 'Đã hạch toán ' + fmt(voucherTotal(pr)) + ' ₫' : rk ? 'Bảng lương đã chốt, sẵn sàng hạch toán' : 'Chờ HCNS chốt phân hạng tháng này', done: !!pr, run: rk ? 'payroll' : '' },
    { k: 'salarypay', t: 'Lập ủy nhiệm chi trả lương', d: sp ? (sp.posted ? 'Đã chi ' : 'Đã lập, chưa ghi sổ: ') + fmt(voucherTotal(sp)) + ' ₫' : 'Tạo sẵn ủy nhiệm chi theo thực nhận của từng người', done: !!(sp && sp.posted), run: pr ? 'salarypay' : '', opt: true },
    S.hc ? { k: 'hc', t: 'Khấu hao TSCĐ, phân bổ CCDC, xuất kho vật tư', d: hv ? 'Đã hạch toán ' + fmt(voucherTotal(hv)) + ' ₫ (' + hv.lines.length + ' dòng)' : 'Lấy từ phân hệ Hành chính: tài sản đang dùng, CCDC, phiếu xuất kho văn phòng phẩm', done: !!hv, run: 'hc' } : null,
    { k: 'close', t: 'Kết chuyển lãi lỗ', d: cl ? 'Kết quả tháng: ' + (cl.profit >= 0 ? 'lãi ' : 'lỗ ') + fmt(Math.abs(cl.profit || 0)) + ' ₫' : 'Kết chuyển doanh thu, chi phí sang TK 911 và lợi nhuận sang TK 4212', done: !!cl, run: 'close' },
    { k: 'lock', t: 'Khóa sổ kỳ kế toán', d: locked ? 'Đã khóa, không ai sửa được chứng từ trong kỳ' : 'Sau khi khóa, chứng từ trong kỳ không sửa / xóa được', done: locked }
  ].filter(Boolean);
}
P.tonghop = function () {
  if (!S.acct) return noAcct();
  var m = UI.month, end = mEnd(m), locked = isLocked(S, end), steps = closeSteps(m);
  var cur = steps.findIndex(function (s) { return !s.done && !s.opt; });
  var list = steps.map(function (s, i) {
    var btn = '', isCur = i === cur;
    if (s.k === 'lock') { if (can('kt.lock')) btn = locked ? (A_().lockedTo === m ? '<button class="btn s" data-act="kLock" data-v="0">Mở khóa</button>' : '') : '<button class="btn s' + (isCur ? ' p' : '') + '" data-act="kLock" data-v="1">' + ic('lock') + 'Khóa sổ</button>'; }
    else if (s.href) { btn = '<a class="btn s' + (isCur ? ' p' : '') + '" href="' + s.href + '">Mở</a>'; }
    else if (s.k === 'post') { btn = s.done ? '' : '<a class="btn s' + (isCur ? ' p' : '') + '" href="#/taichinh">Xem chứng từ</a>'; }
    else if (s.run && !locked && can(s.k === 'salarypay' ? 'kt.close' : 'kt.close')) btn = '<button class="btn s' + (isCur ? ' p' : '') + '" data-act="kRun" data-v="' + s.run + '">' + (s.done ? 'Chạy lại' : 'Thực hiện') + '</button>';
    var sv = s.k !== 'post' && s.k !== 'lock' && sysVoucher(S, s.k, m);
    if (sv) btn = '<button class="btn s g" data-act="kView" data-id="' + sv.id + '">Xem bút toán</button>' + btn;
    return '<div class="step' + (s.done ? ' done' : '') + (isCur ? ' cur' : '') + '"><span class="num">' + (s.done ? ic('check') : (i + 1)) + '</span><div style="flex:1"><b>' + s.t + (s.opt ? ' <span class="mut small">(không bắt buộc)</span>' : '') + '</b><div class="small mut">' + esc(s.d) + '</div></div><div class="row">' + btn + '</div></div>';
  }).join('');
  var sch = revenueSchedule(S, m), al = sysVoucher(S, 'alloc', m);
  var nvk = allVouchers(S).filter(function (v) { return v.type === 'NVK' && v.date >= m + '-01' && v.date <= end; });
  return pageHead('Tài chính – Kế toán', 'Tổng hợp & cuối kỳ · ' + mlabel(m).toLowerCase(), 'Làm lần lượt từ trên xuống. ' + lockInfo() + '.', can('kt.voucher') ? '<button class="btn p" data-act="kForm" data-t="NVK">' + ic('plus') + 'Nghiệp vụ khác</button>' : '') +
    (locked ? note('g', mlabel(m) + ' đã khóa sổ.', 'lock') : '') +
    '<div class="card"><div class="ch"><h2>Các bước cuối kỳ</h2><span class="small mut">' + steps.filter(function (s) { return s.done; }).length + '/' + steps.length + ' bước xong</span></div><div class="progress"><i style="width:' + Math.round(steps.filter(function (s) { return s.done; }).length / steps.length * 100) + '%"></i></div><div class="steps">' + list + '</div></div>' +
    (misaMonth(m) ? '' : '<div class="card flush"><div class="ch"><h2>Doanh thu học phí chờ phân bổ (TK 3387)</h2><span class="small mut">' + (al ? 'Đã phân bổ tháng này' : 'Bản xem trước – chưa phân bổ') + '</span></div><div class="tw"><table><thead><tr><th>Học viên · lớp</th><th>Tiến độ</th><th class="r">Đã thu ròng</th><th class="r">Đã ghi nhận trước</th><th class="r">Ghi nhận tháng này</th><th class="r">Còn chờ phân bổ</th></tr></thead><tbody>' +
    sch.map(function (r) { return '<tr><td>' + who(r.student.name, r.cls.code) + '</td><td class="small">' + esc(r.note) + '<div class="bar" style="margin-top:6px;width:110px"><i style="width:' + Math.round(r.frac * 100) + '%"></i></div></td><td class="r">' + fmt(r.received) + '</td><td class="r">' + fmt(r.prior) + '</td><td class="r ' + (r.amount < 0 ? 'red' : '') + '"><b>' + fmt(r.amount) + '</b></td><td class="r">' + fmt(r.deferred) + '</td></tr>'; }).join('') +
    '<tr class="tot"><td colspan="2">Tổng</td><td class="r">' + fmt(sch.reduce(function (a, r) { return a + r.received; }, 0)) + '</td><td class="r">' + fmt(sch.reduce(function (a, r) { return a + r.prior; }, 0)) + '</td><td class="r">' + fmt(sch.reduce(function (a, r) { return a + r.amount; }, 0)) + '</td><td class="r">' + fmt(sch.reduce(function (a, r) { return a + r.deferred; }, 0)) + '</td></tr></tbody></table></div></div>') +
    '<div class="card flush"><div class="ch"><h2>Chứng từ nghiệp vụ khác trong kỳ</h2></div>' + vTable(nvk) + '</div>';
};

/* ========== Sổ sách & báo cáo ========== */
function reportData() {
  var from = yearFrom(), to = UI.month, f = from + '-01', t = mEnd(to), r = UI.rep;
  if (r === 'cdtk') {
    var B = balances(S, f, t), rows = [];
    A_().accounts.forEach(function (a) { var b = B[a.no]; if (!b || !(b.open || b.dr || b.cr || b.close)) return; var lvl = a.parent ? 1 : 0;
      rows.push({ lvl: lvl, c: [a.no, a.name, b.open > 0 ? b.open : 0, b.open < 0 ? -b.open : 0, b.dr, b.cr, b.close > 0 ? b.close : 0, b.close < 0 ? -b.close : 0] }); });
    var tot = [0, 0, 0, 0, 0, 0]; rows.forEach(function (x) { if (!x.lvl) for (var i = 0; i < 6; i++) tot[i] += x.c[i + 2]; });
    return { title: 'Bảng cân đối tài khoản', cols: ['Số TK', 'Tên tài khoản', 'Dư Nợ đầu kỳ', 'Dư Có đầu kỳ', 'Phát sinh Nợ', 'Phát sinh Có', 'Dư Nợ cuối kỳ', 'Dư Có cuối kỳ'], num: 2, rows: rows, total: ['', 'Tổng cộng'].concat(tot),
      hint: tot[0] === tot[1] && tot[2] === tot[3] && tot[4] === tot[5] ? 'Bảng cân đối: tổng Nợ = tổng Có ở cả đầu kỳ, phát sinh và cuối kỳ.' : 'Cảnh báo: bảng không cân, kiểm tra số dư đầu kỳ.' };
  }
  if (r === 'kq') {
    var k = incomeStatement(S, from, to);
    var L = [['Doanh thu bán hàng và cung cấp dịch vụ', '01', k.c01], ['Các khoản giảm trừ doanh thu', '02', k.c02], ['Doanh thu thuần (10 = 01 − 02)', '10', k.c10, 1], ['Giá vốn hàng bán', '11', k.c11], ['Lợi nhuận gộp (20 = 10 − 11)', '20', k.c20, 1], ['Doanh thu hoạt động tài chính', '21', k.c21], ['Chi phí tài chính', '22', k.c22], ['Chi phí bán hàng', '25', k.c25], ['Chi phí quản lý doanh nghiệp', '26', k.c26], ['Lợi nhuận thuần từ hoạt động kinh doanh (30)', '30', k.c30, 1], ['Thu nhập khác', '31', k.c31], ['Chi phí khác', '32', k.c32], ['Lợi nhuận khác (40 = 31 − 32)', '40', k.c40, 1], ['Tổng lợi nhuận kế toán trước thuế (50 = 30 + 40)', '50', k.c50, 1], ['Chi phí thuế TNDN hiện hành', '51', k.c51], ['Lợi nhuận sau thuế TNDN (60 = 50 − 51)', '60', k.c60, 1]];
    return { title: 'Báo cáo kết quả hoạt động kinh doanh', cols: ['Chỉ tiêu', 'Mã số', 'Số tiền'], num: 2, rows: L.map(function (x) { return { lvl: x[3] ? 0 : 1, c: [x[0], x[1], x[2]] }; }), hint: 'Mẫu B02 rút gọn. Giá vốn gồm chi phí giảng viên, trợ giảng (TK 154 kết chuyển). Doanh thu học phí là phần đã phân bổ theo tiến độ dạy, không phải tiền đã thu.' };
  }
  if (r === 'nkc') {
    var rows2 = postedLines(S, { from: f, to: t }).map(function (x) { return { c: [x.date, x.v.no, x.l.desc || x.v.desc, x.l.dr, x.l.cr, x.l.amt] }; });
    return { title: 'Sổ nhật ký chung', cols: ['Ngày', 'Số chứng từ', 'Diễn giải', 'TK Nợ', 'TK Có', 'Số tiền'], num: 5, rows: rows2, total: ['', '', 'Tổng phát sinh', '', '', rows2.reduce(function (a, x) { return a + x.c[5]; }, 0)] };
  }
  if (r === 'socai') {
    var bk = accountBook(S, UI.racc, f, t);
    return { title: 'Sổ cái tài khoản ' + UI.racc + ' – ' + accName(UI.racc), cols: ['Ngày', 'Số chứng từ', 'Diễn giải', 'TK đối ứng', 'Phát sinh Nợ', 'Phát sinh Có', 'Số dư'], num: 4,
      rows: [{ lvl: 0, c: ['', '', 'Số dư đầu kỳ', '', '', '', bk.open] }].concat(bk.rows.map(function (x) { return { c: [x.date, x.v.no, x.desc, x.counter, x.dr, x.cr, x.bal] }; })), total: ['', '', 'Cộng phát sinh · số dư cuối', '', bk.dr, bk.cr, bk.close], hint: 'Số dư dương là dư Nợ, âm là dư Có.' };
  }
  if (r === 'lop') {
    var M = {};
    postedLines(S, { from: f, to: t, skip: function (v) { return v.source === 'close'; } }).forEach(function (x) { var l = x.l; if (!l.cls) return; var g = M[l.cls] || (M[l.cls] = { rev: 0 }); if (l.cr.indexOf('511') === 0) g.rev += l.amt; if (l.dr.indexOf('511') === 0) g.rev -= l.amt; });
    var rows3 = S.classes.filter(function (c) { return M[c.id]; }).map(function (c) { var p = prog(c.programId); return { c: [c.code, p.name, c.branch, M[c.id].rev] }; });
    return { title: 'Doanh thu đã ghi nhận theo lớp', cols: ['Lớp', 'Chương trình', 'Chi nhánh', 'Doanh thu ghi nhận'], num: 3, rows: rows3, total: ['Tổng', '', '', rows3.reduce(function (a, x) { return a + x.c[3]; }, 0)], hint: 'Dùng cho kế toán quản trị: lãi lỗ theo lớp (bước sau sẽ gắn thêm chi phí giảng viên, phòng học theo lớp).' };
  }
}
P.baocao = function () {
  if (!S.acct) return noAcct();
  var reps = [['cdtk', 'Bảng cân đối tài khoản'], ['kq', 'Kết quả kinh doanh'], ['nkc', 'Sổ nhật ký chung'], ['socai', 'Sổ cái'], ['lop', 'Doanh thu theo lớp']];
  var d = reportData(), from = yearFrom();
  var seg = '<div class="seg">' + reps.map(function (x) { return '<a href="#/baocao" data-act="kRep" data-v="' + x[0] + '" class="' + (x[0] === UI.rep ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>';
  var fo = ''; for (var mm = UI.month.slice(0, 4) + '-01'; mm <= UI.month; mm = addMonths(mm + '-01', 1).slice(0, 7)) fo += '<option value="' + mm + '"' + (mm === from ? ' selected' : '') + '>' + mlabel(mm) + '</option>';
  var ctl = '<div class="row"><label class="row small" style="gap:6px">Từ<select data-ui="kfrom">' + fo + '</select></label><span class="small mut">đến hết ' + mlabel(UI.month).toLowerCase() + ' (đổi ở ô kỳ phía trên)</span>' +
    (UI.rep === 'socai' ? '<select data-ui="racc" aria-label="Tài khoản">' + A_().accounts.map(function (a) { return '<option value="' + a.no + '"' + (a.no === UI.racc ? ' selected' : '') + '>' + a.no + ' – ' + esc(a.name) + '</option>'; }).join('') + '</select>' : '') +
    '<button class="btn s" data-act="kCsvRep">' + ic('download') + 'Xuất Excel (CSV)</button></div>';
  var body = '<div class="tw"><table><thead><tr>' + d.cols.map(function (c, i) { return '<th' + (i >= d.num ? ' class="r"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (d.rows.map(function (x) { return '<tr' + (x.lvl === 0 && UI.rep !== 'nkc' && UI.rep !== 'lop' ? ' style="font-weight:600"' : '') + '>' + x.c.map(function (v, i) { return '<td' + (i >= d.num ? ' class="r"' : '') + (i === 1 && x.lvl ? ' style="padding-left:32px"' : '') + '>' + (i >= d.num ? fmt(v) : esc(v)) + '</td>'; }).join('') + '</tr>'; }).join('') || '<tr><td colspan="' + d.cols.length + '" class="empty">Không có số liệu.</td></tr>') +
    (d.total ? '<tr class="tot">' + d.total.map(function (v, i) { return '<td' + (i >= d.num ? ' class="r"' : '') + '>' + (i >= d.num && v !== '' ? fmt(v) : esc(v)) + '</td>'; }).join('') + '</tr>' : '') + '</tbody></table></div>';
  return pageHead('Tài chính – Kế toán', 'Sổ sách & báo cáo', 'Chỉ chứng từ đã ghi sổ mới lên sổ sách. Hệ thống tài khoản theo Thông tư 99/2025/TT-BTC.') +
    '<div class="card flush"><div class="ch">' + seg + ctl + '</div>' + (d.hint ? '<div style="padding:12px 20px 0">' + note('i', esc(d.hint)) + '</div>' : '') + '<div class="ch"><h2>' + esc(d.title) + '</h2></div>' + body + '</div>';
};

/* ========== Danh mục ========== */
P.danhmuc = function () {
  if (!S.acct) return noAcct();
  var t = UI.dm, ed = can('kt.catalog');
  var tabs = [['tk', 'Hệ thống tài khoản'], ['nh', 'Tài khoản ngân hàng'], ['ncc', 'Nhà cung cấp'], ['kh', 'Khách hàng']];
  var seg = '<div class="seg">' + tabs.map(function (x) { return '<a href="#/danhmuc" data-act="kDm" data-v="' + x[0] + '" class="' + (x[0] === t ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>';
  var body, btn = '';
  if (t === 'tk') {
    var NAT = { D: 'Dư Nợ', C: 'Dư Có', LT: 'Lưỡng tính' };
    body = '<table><thead><tr><th>Số tài khoản</th><th>Tên tài khoản</th><th>Tính chất</th></tr></thead><tbody>' + A_().accounts.map(function (a) { return '<tr><td class="mono" style="' + (a.parent ? 'padding-left:' + (16 + (a.no.length - 3) * 14) + 'px' : 'font-weight:700') + '">' + a.no + '</td><td' + (a.parent ? '' : ' style="font-weight:600"') + '>' + esc(a.name) + '</td><td><span class="tag plain">' + NAT[accNature(a.no)] + '</span></td></tr>'; }).join('') + '</tbody></table>';
    if (ed) btn = '<button class="btn p" data-act="kCat" data-v="account">' + ic('plus') + 'Thêm tài khoản chi tiết</button>';
  } else if (t === 'nh') {
    body = '<table><thead><tr><th>Ngân hàng</th><th>Số tài khoản</th><th class="r">Số dư hiện tại</th></tr></thead><tbody>' + A_().banks.map(function (b) { return '<tr><td><b>' + esc(b.name) + '</b></td><td class="mono">' + esc(b.no) + '</td><td class="r">' + fmt(accountBook(S, '1121', '0000-00-00', '9999-12-31', b.id).close) + '</td></tr>'; }).join('') + '</tbody></table>';
    if (ed) btn = '<button class="btn p" data-act="kCat" data-v="bank">' + ic('plus') + 'Thêm tài khoản ngân hàng</button>';
  } else {
    var list = t === 'ncc' ? A_().suppliers : A_().customers, acc = t === 'ncc' ? '331' : '131';
    body = '<table><thead><tr><th>Tên</th><th>Mã số thuế</th><th>Ghi chú</th><th class="r">' + (t === 'ncc' ? 'Còn phải trả' : 'Còn phải thu') + '</th></tr></thead><tbody>' + (list.map(function (o) { var bal = partnerLedger(S, acc, '0000-00-00', '9999-12-31').find(function (r) { return r.p.id === o.id; }); return '<tr><td>' + who(o.name) + '</td><td class="mono">' + esc(o.tax || '') + '</td><td>' + esc(o.note || '') + '</td><td class="r">' + fmt(bal ? (t === 'ncc' ? -bal.close : bal.close) : 0) + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="empty">Chưa có.</td></tr>') + '</tbody></table>';
    if (ed) btn = '<button class="btn p" data-act="kCat" data-v="' + (t === 'ncc' ? 'supplier' : 'customer') + '">' + ic('plus') + 'Thêm ' + (t === 'ncc' ? 'nhà cung cấp' : 'khách hàng') + '</button>';
  }
  return pageHead('Tài chính – Kế toán', 'Danh mục kế toán', 'Học viên và nhân viên lấy tự động từ phân hệ Học vụ và Nhân sự, không cần khai lại.', btn) + '<div class="card flush"><div class="ch">' + seg + '</div><div class="tw">' + body + '</div></div>';
};

/* ========== Form lập chứng từ ========== */
function lineRow(type, i, l) {
  l = l || {}; var T = VTYPES[type];
  var cls = '<select name="l' + i + '_cls" aria-label="Lớp dòng ' + (i + 1) + '"><option value="">—</option>' + S.classes.map(function (c) { return '<option value="' + c.id + '"' + (c.id === l.cls ? ' selected' : '') + '>' + esc(c.code) + '</option>'; }).join('') + '</select>';
  var amt = '<input class="n" style="width:140px" type="number" min="1" name="l' + i + '_amt" value="' + (l.amt || '') + '" data-ksum aria-label="Số tiền dòng ' + (i + 1) + '">';
  var desc = '<input name="l' + i + '_desc" value="' + esc(l.desc || '') + '" placeholder="Diễn giải" style="width:100%;min-width:180px" aria-label="Diễn giải dòng ' + (i + 1) + '">';
  if (type === 'NVK') return '<tr><td>' + desc + '</td><td><select name="l' + i + '_dr" style="width:200px" aria-label="TK Nợ">' + leafOpts(l.dr, function (n) { return !/^11[12]/.test(n); }) + '</select></td><td><select name="l' + i + '_cr" style="width:200px" aria-label="TK Có">' + leafOpts(l.cr, function (n) { return !/^11[12]/.test(n); }) + '</select></td><td>' + amt + '</td><td>' + cls + '</td></tr>';
  var counter = T.side === 'dr' ? l.cr : l.dr;
  var vat = T.vat ? '<td><select name="l' + i + '_vat" aria-label="Thuế suất">' + [['0', 'Không chịu thuế'], ['5', '5%'], ['8', '8%'], ['10', '10%']].map(function (x) { return '<option value="' + x[0] + '"' + (String(l.vat || (type === 'MDV' ? 10 : 0)) === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></td>' : '';
  var filt = function (n) { return n !== (T.money || T.fixed) && !(T.fixed && /^11[12]/.test(n)); };
  return '<tr><td>' + desc + '</td><td><select name="l' + i + '_acc" data-kacc style="width:240px" aria-label="Tài khoản">' + leafOpts(counter, filt) + '</select></td><td>' + amt + '</td>' + vat + '<td>' + cls + '</td></tr>';
}
A.kForm = function (d) {
  if (!can('kt.voucher')) return;
  var type = d.t, T = VTYPES[type], v = d.id ? byId(A_().vouchers, d.id) : null, R = REASONS[type];
  var reason = v ? v.reason : R[0][0], r0 = R.find(function (x) { return x[0] === reason; }) || R[0];
  var lines = v ? v.lines.filter(function (l) { return !(T.vat && (l.dr === T.vat || l.cr === T.vat)); }) : [{ dr: T.side === 'cr' ? r0[1] : '', cr: T.side === 'dr' ? r0[1] : '' }];
  if (!v && type !== 'NVK' && type !== 'CTNB') { lines[0] = T.side === 'dr' ? { cr: r0[1] } : { dr: r0[1] }; }
  var n = Math.max(3, lines.length + 1), rows = ''; for (var i = 0; i < n; i++) rows += lineRow(type, i, lines[i]);
  var head = type === 'NVK' ? '<th>Diễn giải</th><th>TK Nợ</th><th>TK Có</th><th class="r">Số tiền</th><th>Lớp</th>' : '<th>Diễn giải</th><th>' + (T.side === 'dr' ? (T.money ? 'TK Có (nguồn tiền đến từ)' : 'TK doanh thu') : (T.money ? 'TK Nợ (tiền chi cho)' : 'TK chi phí')) + '</th><th class="r">Số tiền</th>' + (T.vat ? '<th>Thuế GTGT</th>' : '') + '<th>Lớp</th>';
  var kinds = r0[2] ? [r0[2]] : null;
  var explain = { PT: 'Tiền vào quỹ: Nợ 1111. Chọn lý do thu, hệ thống tự điền tài khoản đối ứng.', PC: 'Tiền ra khỏi quỹ: Có 1111. Chọn lý do chi, hệ thống tự điền tài khoản đối ứng.', NTTK: 'Tiền vào tài khoản ngân hàng: Nợ 1121.', UNC: 'Tiền ra khỏi tài khoản ngân hàng: Có 1121.', CTNB: 'Chuyển tiền giữa hai tài khoản ngân hàng của công ty.', MDV: 'Ghi nhận hóa đơn dịch vụ mua vào, chưa trả tiền: Có 331. Thuế GTGT tự tách vào TK 1331.', BDV: 'Ghi nhận doanh thu dịch vụ bán cho doanh nghiệp, chưa thu tiền: Nợ 131.', NVK: 'Bút toán tự do Nợ / Có, không dùng tài khoản tiền.' }[type];
  var body = type === 'CTNB'
    ? '<div class="fg"><label class="f">Từ tài khoản<select name="bank">' + bankOpts(v ? v.bank : A_().banks[0].id) + '</select></label><label class="f">Đến tài khoản<select name="bank2">' + bankOpts(v ? v.lines[0].drB : (A_().banks[1] || A_().banks[0]).id) + '</select></label><label class="f">Số tiền (₫)<input type="number" min="1" name="l0_amt" value="' + (v ? v.lines[0].amt : '') + '" data-ksum></label></div>'
    : '<div class="tw" style="border:1px solid var(--line);border-radius:12px"><table class="klines"><thead><tr>' + head + '</tr></thead><tbody id="klines">' + rows + '</tbody></table></div><div class="row" style="justify-content:space-between"><button type="button" class="btn s" data-act="kAddLine" data-t="' + type + '">' + ic('plus') + 'Thêm dòng</button><span>Tổng tiền: <b id="ksum">0</b> ₫</span></div>';
  openModal('<div><div class="crumb">' + (v ? 'Sửa ' + esc(v.no) : 'Lập chứng từ mới') + '</div><h2 style="font-size:20px">' + T.name + '</h2><p class="sub">' + explain + '</p></div>' +
    '<form data-form="ktVoucherSave"><input type="hidden" name="type" value="' + type + '"><input type="hidden" name="id" value="' + (v ? v.id : '') + '"><div class="fg">' +
    '<label class="f">' + (T.side === 'dr' && T.money ? 'Lý do thu' : T.money ? 'Lý do chi' : 'Nghiệp vụ') + '<select name="reason" data-kreason="' + type + '">' + R.map(function (x) { return '<option' + (x[0] === reason ? ' selected' : '') + '>' + x[0] + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">Ngày hạch toán<input type="date" name="date" value="' + (v ? v.date : TODAY()) + '" required></label>' +
    (type === 'CTNB' ? '' : '<label class="f"><span id="kplbl">Đối tượng' + (kinds ? ' (' + PARTNER_KINDS[kinds[0]].toLowerCase() + ')' : '') + '</span><select name="partner" id="kpartner">' + partnerOpts(v && v.p ? v.p.k + ':' + v.p.id : '', kinds) + '</select></label>') +
    ((T.money === '1121' || (type !== 'CTNB' && T.money)) ? '<label class="f" id="kbankf" style="' + (T.money === '1121' || r0[1] === '1121' ? '' : 'display:none') + '">Tài khoản ngân hàng<select name="bank">' + bankOpts(v ? v.bank : A_().banks[0].id) + '</select></label>' : '') +
    '<label class="f full">Diễn giải chung<input name="desc" value="' + esc(v ? v.desc : '') + '" placeholder="VD: ' + esc(reason) + ' tháng ' + (+UI.month.slice(5)) + '"></label></div>' + body +
    (can('kt.post') ? '<label class="row small" style="gap:8px"><input type="checkbox" name="post" checked>Ghi sổ ngay (bỏ chọn để lưu tạm, kế toán trưởng ghi sổ sau)</label>' : note('i', 'Chứng từ sẽ lưu ở trạng thái "Chưa ghi sổ". Kế toán trưởng kiểm tra rồi ghi sổ.')) +
    mfoot(v ? 'Lưu thay đổi' : 'Lưu chứng từ') + '</form>');
  document.getElementById('mbox').classList.add('wide'); kSum();
};
A.kAddLine = function (d) { var tb = document.getElementById('klines'); tb.insertAdjacentHTML('beforeend', lineRow(d.t, tb.children.length, {})); };
function kSum() { var s = 0; document.querySelectorAll('#mbox [data-ksum]').forEach(function (i) { s += Math.round(+i.value || 0); }); var el = document.getElementById('ksum'); if (el) el.textContent = fmt(s); }

/* ========== Xem chứng từ ========== */
A.kView = function (d, e) {
  if (e) e.preventDefault();
  var v = vById(d.id); if (!v) return;
  var T = VTYPES[v.type], tot = voucherTotal(v), locked = isLocked(S, v.date), stored = !!byId(A_().vouchers, v.id), sys = v.source && v.source !== 'salarypay' && v.source !== 'hocphi';
  var b = [];
  if (['PT', 'PC', 'UNC', 'NTTK'].indexOf(v.type) >= 0 && v.posted) b.push('<button type="button" class="btn" data-act="kPrint" data-id="' + v.id + '">In ' + (v.type === 'PT' ? 'phiếu thu' : v.type === 'PC' ? 'phiếu chi' : 'chứng từ') + '</button>');
  if (stored && !locked) {
    if (can('kt.post')) b.push(v.posted ? '<button type="button" class="btn" data-act="kPost" data-id="' + v.id + '" data-v="0">Bỏ ghi</button>' : '<button type="button" class="btn p" data-act="kPost" data-id="' + v.id + '" data-v="1">' + ic('check') + 'Ghi sổ</button>');
    if (!v.posted && !v.source && can('kt.voucher')) b.push('<button type="button" class="btn" data-act="kForm" data-t="' + v.type + '" data-id="' + v.id + '">Sửa</button>');
    if ((!v.posted && can(sys ? 'kt.close' : 'kt.voucher')) || (sys && can('kt.close'))) b.push('<button type="button" class="btn d" data-act="kDel" data-id="' + v.id + '">Xóa</button>');
  }
  var info = v.auto ? note('i', 'Chứng từ tự sinh từ phiếu ' + (v.reason === 'Hoàn học phí' ? 'hoàn' : 'thu') + ' học phí ' + esc(v.no) + '. Muốn sửa thì sửa ở phân hệ Học viên & công nợ.') : locked ? note('w', 'Kỳ này đã khóa sổ, chỉ xem được.', 'lock') : '';
  openModal('<div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="crumb">' + esc(T.name) + ' · ' + srcTag(v) + '</div><h2 style="font-size:20px;margin-top:4px">' + esc(v.no || '(chưa đánh số)') + ' &nbsp;' + statusTag(v) + '</h2></div><button class="btn s g" data-act="close" aria-label="Đóng">✕</button></div>' + info +
    '<div class="fg"><div><div class="small mut">Ngày hạch toán</div><b>' + v.date + '</b></div><div><div class="small mut">' + (v.money || T.money ? 'Lý do' : 'Nghiệp vụ') + '</div><b>' + esc(v.reason) + '</b></div><div><div class="small mut">Đối tượng</div><b>' + pTxt(v.p) + '</b></div>' + (v.bank ? '<div><div class="small mut">Tài khoản ngân hàng</div><b>' + esc(bankName(v.bank)) + '</b></div>' : '<div><div class="small mut">Người lập</div><b>' + esc(v.by || 'Hệ thống') + '</b></div>') + '<div class="full"><div class="small mut">Diễn giải</div><b>' + esc(v.desc) + '</b></div></div>' +
    '<div class="tw" style="border:1px solid var(--line);border-radius:12px;max-height:360px;overflow:auto"><table><thead><tr><th>Diễn giải</th><th>TK Nợ</th><th>TK Có</th><th class="r">Số tiền</th><th>Đối tượng</th><th>Lớp</th></tr></thead><tbody>' +
    v.lines.map(function (l) { return '<tr><td style="white-space:normal">' + esc(l.desc) + '</td><td>' + accLbl(l.dr) + '</td><td>' + accLbl(l.cr) + '</td><td class="r">' + fmt(l.amt) + '</td><td>' + pTxt(l.p || v.p) + '</td><td>' + esc(l.cls ? cls(l.cls).code : '') + '</td></tr>'; }).join('') +
    '<tr class="tot"><td colspan="3">Tổng cộng</td><td class="r">' + fmt(tot) + '</td><td colspan="2"></td></tr></tbody></table></div>' +
    '<div class="row" style="justify-content:flex-end">' + b.join('') + '</div>');
  document.getElementById('mbox').classList.add('wide');
};
A.kPost = function (d) { api('ktPost', { id: d.id, post: d.v === '1' }).then(function (ok) { if (ok) A.kView({ id: d.id }); }); };
A.kDel = function (d) { if (confirm('Xóa chứng từ này?')) api('ktDelete', { id: d.id }).then(function (ok) { if (ok) closeModal(); }); };
A.kRun = function (d) {
  var lbl = { alloc: 'Phân bổ doanh thu học phí', payroll: 'Hạch toán lương', close: 'Kết chuyển lãi lỗ', salarypay: 'Lập ủy nhiệm chi trả lương' }[d.v];
  if (d.v === 'salarypay') { openModal('<div><h2 style="font-size:20px">Lập ủy nhiệm chi trả lương ' + mlabel(UI.month).toLowerCase() + '</h2><p class="sub">Mỗi nhân viên một dòng theo số thực nhận trên bảng lương. Chứng từ lưu ở trạng thái chưa ghi sổ để kế toán trưởng kiểm tra.</p></div><form data-form="ktRun"><input type="hidden" name="kind" value="salarypay"><input type="hidden" name="month" value="' + UI.month + '"><div class="fg"><label class="f">Chi từ tài khoản<select name="bank">' + bankOpts(A_().banks[0].id) + '</select></label><label class="f">Ngày chi<input type="date" name="date" value="' + addMonths(UI.month + '-05', 1) + '"></label></div>' + mfoot('Lập ủy nhiệm chi') + '</form>'); return; }
  if (confirm(lbl + ' ' + mlabel(UI.month).toLowerCase() + '? Nếu đã chạy trước đó, bút toán cũ sẽ được thay bằng bút toán mới.')) api('ktRun', { kind: d.v, month: UI.month });
};
A.kLock = function (d) { if (confirm(d.v === '1' ? 'Khóa sổ đến hết ' + mlabel(UI.month).toLowerCase() + '? Sau khi khóa, chứng từ trong kỳ không sửa, xóa hay thêm được.' : 'Mở khóa sổ từ ' + mlabel(UI.month).toLowerCase() + '?')) api('ktLock', { month: UI.month, lock: d.v === '1' }); };
A.kBank = function (d, e) { e.preventDefault(); UI.kbank = d.v; render(); };
A.kTab = function (d, e) { e.preventDefault(); UI.ktab = d.v; render(); };
A.kRep = function (d, e) { e.preventDefault(); UI.rep = d.v; render(); };
A.kDm = function (d, e) { e.preventDefault(); UI.dm = d.v; render(); };
A.kCat = function (d) {
  var k = d.v, f;
  if (k === 'account') f = '<label class="f">Tài khoản cha<select name="parent">' + A_().accounts.map(function (a) { return '<option value="' + a.no + '">' + a.no + ' – ' + esc(a.name) + '</option>'; }).join('') + '</select></label><label class="f">Số tài khoản mới<input name="no" required placeholder="VD: 64271"></label><label class="f full">Tên tài khoản<input name="name" required placeholder="VD: Chi phí thuê phòng học"></label>';
  else if (k === 'bank') f = '<label class="f">Tên ngân hàng – chi nhánh<input name="name" required></label><label class="f">Số tài khoản<input name="no" required></label>';
  else f = '<label class="f full">Tên ' + (k === 'supplier' ? 'nhà cung cấp' : 'khách hàng') + '<input name="name" required></label><label class="f">Mã số thuế<input name="tax" placeholder="10 chữ số"></label><label class="f">Ghi chú<input name="note"></label>';
  openModal('<div><h2 style="font-size:20px">Thêm vào danh mục</h2></div><form data-form="ktCatalog"><input type="hidden" name="kind" value="' + k + '"><div class="fg">' + f + '</div>' + mfoot('Lưu') + '</form>');
};
function csvOut(name, rows) { download(name, '\ufeff' + rows.map(function (l) { return l.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'), 'text/csv'); }
A.kCsvRep = function () { var d = reportData(); csvOut(d.title + ' ' + yearFrom() + '_' + UI.month + '.csv', [d.cols].concat(d.rows.map(function (x) { return x.c; })).concat(d.total ? [d.total] : [])); };
A.kCsvBook = function (d) { var m = UI.month, bk = accountBook(S, d.no, m + '-01', mEnd(m), d.no === '1121' ? UI.kbank : ''); csvOut((d.no === '1111' ? 'So quy ' : 'So tien gui ') + m + '.csv', [['Ngày', 'Số chứng từ', 'Diễn giải', 'Đối tượng', 'TK đối ứng', 'Thu', 'Chi', 'Tồn'], ['', '', 'Tồn đầu kỳ', '', '', '', '', bk.open]].concat(bk.rows.map(function (r) { return [r.date, r.v.no, r.desc, r.p ? partnerName(S, r.p) : '', r.counter, r.dr, r.cr, r.bal]; }))); };

/* ---------- In phiếu thu / phiếu chi (mẫu 01-TT, 02-TT) ---------- */
function docSo(n) {
  var d = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function ba(x, full) { var t = Math.floor(x / 100), c = Math.floor(x % 100 / 10), u = x % 10, s = [];
    if (full || t) s.push(d[t] + ' trăm');
    if (c > 1) s.push(d[c] + ' mươi'); else if (c === 1) s.push('mười'); else if (u && (full || t)) s.push('lẻ');
    if (u) s.push(c > 1 && u === 1 ? 'mốt' : c > 0 && u === 5 ? 'lăm' : c > 1 && u === 4 ? 'tư' : d[u]);
    return s.join(' '); }
  if (!n) return 'Không đồng';
  var units = ['', ' nghìn', ' triệu', ' tỷ'], parts = [], i = 0, x = Math.round(n);
  while (x > 0) { var g = x % 1000; x = Math.floor(x / 1000); if (g) parts.unshift(ba(g, x > 0) + units[i % 4] + (i >= 4 && i % 4 === 0 ? ' tỷ' : '')); i++; }
  var s = parts.join(' ').replace(/\s+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng';
}
function voucherPaper(v) {
  var thu = v.type === 'PT' || v.type === 'NTTK', tot = voucherTotal(v), dr = {}, cr = {}; v.lines.forEach(function (l) { dr[l.dr] = 1; cr[l.cr] = 1; });
  return '<div class="paper"><div class="pg"><div><b>CÔNG TY RIKKEI EDUCATION</b><br>Bộ phận: Kế toán</div><div style="text-align:center"><b>Mẫu số ' + (thu ? '01-TT' : '02-TT') + '</b><br><i>(Ban hành theo Thông tư 99/2025/TT-BTC)</i></div></div>' +
    '<h1>' + (v.type === 'PT' ? 'PHIẾU THU' : v.type === 'PC' ? 'PHIẾU CHI' : esc(VTYPES[v.type].name.toUpperCase())) + '</h1><p style="text-align:center"><i>Ngày ' + v.date.slice(8) + ' tháng ' + v.date.slice(5, 7) + ' năm ' + v.date.slice(0, 4) + '</i></p>' +
    '<div class="pg"><span></span><div>Số: <b>' + esc(v.no) + '</b><br>Nợ: ' + Object.keys(dr).join(', ') + '<br>Có: ' + Object.keys(cr).join(', ') + '</div></div>' +
    '<p>Họ và tên người ' + (thu ? 'nộp' : 'nhận') + ' tiền: <b>' + esc(v.p ? partnerName(S, v.p) : '') + '</b></p><p>Lý do ' + (thu ? 'nộp' : 'chi') + ': ' + esc(v.desc) + '</p><p>Số tiền: <b>' + fmt(tot) + ' đồng</b></p><p>Viết bằng chữ: <i>' + docSo(tot) + '</i></p><p>Kèm theo: ...... chứng từ gốc.</p>' +
    '<div class="sig"><div>Giám đốc<i>(Ký, họ tên, đóng dấu)</i></div><div>Kế toán trưởng<i>(Ký, họ tên)</i></div><div>Người lập phiếu<i>(Ký, họ tên)</i></div><div>Người ' + (thu ? 'nộp' : 'nhận') + ' tiền<i>(Ký, họ tên)</i></div><div>Thủ quỹ<i>(Ký, họ tên)</i></div></div></div>';
}
/* Xem trước mẫu in ngay trong trang; nút In mở cửa sổ in của trình duyệt */
A.kPrint = function (d) {
  var v = vById(d.id);
  openModal('<div class="row" style="justify-content:space-between"><h2 style="font-size:20px">Xem trước mẫu in</h2><div class="row"><button class="btn" data-act="kView" data-id="' + v.id + '">' + ic('back') + 'Quay lại</button><button class="btn p" data-act="kPrintGo" data-id="' + v.id + '">In</button></div></div>' + voucherPaper(v));
  document.getElementById('mbox').classList.add('wide');
};
A.kPrintGo = function (d) {
  var v = vById(d.id), w = null; try { w = window.open('', '_blank'); } catch (x) { w = null; }
  if (!w) { toast('Trình duyệt không cho mở cửa sổ in. Hãy dùng Ctrl+P khi đang xem mẫu.', true); return; }
  w.document.write('<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>' + esc(v.no) + '</title><style>' + PAPER_CSS + '</style></head><body>' + voucherPaper(v) + '<script>window.onload=function(){window.print()}<\/script></body></html>');
  w.document.close();
};
var PAPER_CSS = '.paper{font-family:"Times New Roman",serif;font-size:15px;max-width:760px;margin:0 auto;color:#000;background:#fff;padding:24px}.paper h1{text-align:center;font-size:22px;margin:8px 0 2px}.paper .pg{display:flex;justify-content:space-between}.paper .sig{display:grid;grid-template-columns:repeat(5,1fr);text-align:center;margin-top:28px;font-weight:bold}.paper .sig i{display:block;font-weight:normal;font-size:12px}.paper p{margin:6px 0}';
(function () { var st = document.createElement('style'); st.textContent = PAPER_CSS + '#mbox .paper{border:1px solid var(--line);border-radius:12px}'; document.head.appendChild(st); })();

/* Chọn lý do thu / chi → tự điền tài khoản đối ứng và lọc đối tượng (giống MISA) */
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.dataset.kreason) {
    var type = t.dataset.kreason, r = REASONS[type].find(function (x) { return x[0] === t.value; }); if (!r) return;
    var first = document.querySelector('#mbox [data-kacc]'); if (first && r[1]) first.value = r[1];
    var pt = document.getElementById('kpartner'); if (pt) { var cur = pt.value; pt.innerHTML = partnerOpts(cur, r[2] ? [r[2]] : null); var pl = document.getElementById('kplbl'); if (pl) pl.textContent = 'Đối tượng' + (r[2] ? ' (' + PARTNER_KINDS[r[2]].toLowerCase() + ')' : ''); }
    var bf = document.getElementById('kbankf'); if (bf && VTYPES[type].money === '1111') bf.style.display = r[1] === '1121' ? '' : 'none';
    var dsc = document.querySelector('#mbox input[name=desc]'); if (dsc) dsc.placeholder = 'VD: ' + r[0];
  }
  if (t.dataset.kacc !== undefined) { var bf2 = document.getElementById('kbankf'); if (bf2 && t.value === '1121') bf2.style.display = ''; }
});
document.addEventListener('input', function (e) { if (e.target.dataset && e.target.dataset.ksum !== undefined) kSum(); });


/* ========== Nhập từ MISA: kế toán vẫn nhập liệu trên MISA, xuất Excel rồi đưa sang đây ========== */
P.misa = function () {
  if (!S.acct) return noAcct();
  var M = A_().misa || { mode: 'native', imports: [] }, on = misaMode(S), m = UI.month, pv = UI.misaPrev, canImp = can('kt.post'), canSet = can('kt.close');
  var h = pageHead('Tài chính – Kế toán', 'Nhập dữ liệu từ MISA', 'Kế toán tiếp tục nhập liệu trên MISA. Cuối ngày / cuối tháng xuất <b>Sổ nhật ký chung</b> ra Excel rồi dán vào đây: hệ thống ghi nhận chứng từ, công nợ theo đối tượng, báo cáo và đối chiếu với học phí đã thu.') +
    (on ? note('g', 'Đang bật: từ <b>' + M.from + '</b> sổ kế toán lấy từ MISA. Phiếu thu học phí trên hệ thống không tự lên sổ (tránh ghi trùng với MISA), chỉ dùng để đối chiếu.', 'check')
        : note('w', 'Đang lập chứng từ trực tiếp trên hệ thống. Bật chế độ "Lấy sổ từ MISA" ở dưới nếu kế toán nhập liệu trên MISA, để không bị ghi trùng học phí.', 'info'));
  if (pv) h += misaPreview(pv);
  if (canImp) h += '<div class="grid2"><div class="card" style="gap:10px"><div class="ch"><h2>Dán dữ liệu từ MISA</h2></div>' +
    '<ol class="small" style="margin:0;padding-left:18px;line-height:1.7"><li>Trên MISA AMIS Kế toán: <b>Báo cáo → Sổ nhật ký chung</b> (hoặc Danh sách chứng từ), chọn kỳ → <b>Xuất Excel</b>.</li><li>Mở file, chọn cả vùng bảng (kèm dòng tiêu đề), Copy rồi dán vào ô dưới. Hoặc lưu thành .csv và chọn file.</li><li>Số dư đầu kỳ: xuất <b>Bảng cân đối tài khoản</b> kỳ đầu tiên, dán vào cùng ô này.</li></ol>' +
    '<textarea id="misaText" rows="6" placeholder="Ngày hạch toán	Số chứng từ	Diễn giải	Tài khoản	TK đối ứng	Phát sinh Nợ	Phát sinh Có	Đối tượng"></textarea>' +
    '<div class="row"><button class="btn p" data-act="misaRead">' + ic('check') + 'Đọc dữ liệu</button><label class="btn g" style="cursor:pointer">' + ic('upload') + 'Chọn file .csv<input type="file" accept=".csv,.txt,.tsv" data-misafile style="display:none"></label><button class="btn g" data-act="misaDemo">Dùng file mẫu ' + mlabel(m).toLowerCase() + '</button></div></div>' +
    (canSet ? '<form class="card" data-form="misaSet" style="gap:10px"><div class="ch"><h2>Nguồn sổ kế toán</h2></div><div class="fg">' +
      '<label class="f">Chế độ<select name="mode" data-ui="misaSel"><option value="misa"' + ((UI.misaSel || (on ? 'misa' : 'native')) === 'misa' ? ' selected' : '') + '>Lấy sổ từ MISA</option><option value="native"' + ((UI.misaSel || (on ? 'misa' : 'native')) === 'native' ? ' selected' : '') + '>Lập chứng từ trên hệ thống</option></select></label>' +
      '<label class="f">Lấy từ MISA kể từ tháng<input name="from" type="month" data-ui="misaFrom" value="' + (UI.misaFrom || (M.from ? M.from.slice(0, 7) : (A_().lockedTo ? addMonths(A_().lockedTo + '-01', 1).slice(0, 7) : m))) + '"></label>' +
      '<label class="row small full"><input type="checkbox" name="force">Bỏ ghi / xóa chứng từ hệ thống đã ghi sổ từ tháng đó (lương, phân bổ, lập tay) để không trùng với MISA</label></div>' +
      '<p class="small mut" style="margin:0">Khi lấy sổ từ MISA: các bước cuối kỳ (phân bổ doanh thu, lương, khấu hao, kết chuyển) làm trên MISA; đề nghị thanh toán từ Hành chính vẫn hiện ở đây để kế toán nhập vào MISA.</p><div class="row" style="justify-content:flex-end"><button class="btn p">Lưu</button></div></form>' : '') + '</div>';
  var nM = A_().vouchers.filter(function (v) { return v.source === 'misa' && v.date.slice(0, 7) === m; }).length;
  if (nM || on) {
    var rc = misaRecon(S, m), li = function (x, src) { return '<tr><td>' + x.date + '</td><td class="mono">' + esc(x.no || '') + '</td><td>' + esc(x.name || '') + '</td><td class="r">' + fmt(x.amt) + '</td><td>' + src + '</td></tr>'; };
    h += '<div class="card flush"><div class="ch"><h2>Đối chiếu học phí ' + mlabel(m).toLowerCase() + ': hệ thống ↔ MISA</h2><div class="row">' + (rc.ok && nM ? '<span class="tag g">Khớp</span>' : nM ? '<span class="tag w">Lệch ' + fmt(rc.diff) + ' ₫</span>' : '<span class="tag">Chưa có dữ liệu MISA tháng này</span>') + (nM && canSet && !isLocked(S, mEnd(m)) ? '<button class="btn s d" data-act="misaClear">Xóa dữ liệu MISA tháng này</button>' : '') + '</div></div>' +
      '<div class="kpis k3" style="padding:0 18px">' + kpi('Học phí thu trên hệ thống', mil(rc.sys) + ' <small>triệu ₫</small>', 'users', 'b', rc.nSys + ' phiếu thu / hoàn') + kpi('Học phí trên sổ MISA', mil(rc.misa) + ' <small>triệu ₫</small>', 'book', 'g', rc.nMisa + ' bút toán Nợ 111/112 – Có 3387/131/511') + kpi('Chênh lệch', '<span class="' + (rc.diff ? 'red' : 'grn') + '">' + mil(rc.diff) + '</span> <small>triệu ₫</small>', 'alert', rc.diff ? 'r' : 'g', 'So từng khoản theo số tiền, lệch ngày tối đa 5 ngày') + '</div>' +
      ((rc.onlySys.length || rc.onlyMisa.length) ? '<div class="tw"><table><thead><tr><th>Ngày</th><th>Số chứng từ</th><th>Học viên / đối tượng</th><th class="r">Số tiền</th><th>Chỉ có ở</th></tr></thead><tbody>' + rc.onlySys.map(function (x) { return li(x, '<span class="tag w">Hệ thống – kế toán chưa nhập MISA</span>'); }).join('') + rc.onlyMisa.map(function (x) { return li(x, '<span class="tag b">MISA – chưa có phiếu thu trên hệ thống</span>'); }).join('') + '</tbody></table></div>' : (nM ? '<p class="empty">Mọi khoản học phí đều khớp.</p>' : '')) + '</div>';
  }
  h += '<div class="card flush"><div class="ch"><h2>Lịch sử nhập</h2></div><div class="tw"><table><thead><tr><th>Ngày</th><th>Loại</th><th>File</th><th>Kỳ dữ liệu</th><th>Người nhập</th><th class="r">Mới</th><th class="r">Cập nhật</th><th class="r">Bỏ qua / lỗi</th></tr></thead><tbody>' +
    ((M.imports || []).map(function (x) { return '<tr><td>' + x.date + '</td><td>' + esc(x.kind) + '</td><td>' + esc(x.file) + '</td><td>' + (x.from ? x.from + ' → ' + x.to : '') + '</td><td>' + esc(x.by) + '</td><td class="r">' + (x.created || x.n) + '</td><td class="r">' + x.updated + '</td><td class="r">' + (x.skipped + x.errors) + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="empty">Chưa nhập lần nào.</td></tr>') + '</tbody></table></div></div>';
  return h;
};
function misaPreview(pv) {
  var P = misaPlan(S, pv.text), head = '<div class="card" style="border:2px solid var(--brand)"><div class="ch"><div><h2>Xem trước: ' + esc(pv.name) + '</h2>';
  if (!P.kind) return head + '</div><button class="btn g" data-act="misaCancel">Đóng</button></div>' + note('w', esc(P.errors[0]), 'alert') + '</div>';
  if (P.kind === 'opening') {
    var accs = Object.keys(P.opening);
    return head + '<p class="sub" style="margin-top:4px">Bảng cân đối tài khoản → số dư đầu kỳ ' + A_().start + ' · ' + accs.length + ' tài khoản · Nợ ' + fmt(P.dr) + ' / Có ' + fmt(P.cr) + '</p></div><div class="row"><button class="btn g" data-act="misaCancel">Hủy</button><button class="btn p" data-act="misaGo"' + (P.errors.length || !can('kt.close') ? ' disabled' : '') + '>' + ic('check') + 'Thay số dư đầu kỳ</button></div></div>' +
      (P.errors.length ? note('w', P.errors.map(esc).join('<br>'), 'alert') : '') +
      '<div class="tw" style="border:1px solid var(--line);border-radius:12px;max-height:380px;overflow:auto"><table><thead><tr><th>Tài khoản</th><th class="r">Dư Nợ</th><th class="r">Dư Có</th><th class="r">Hiện tại trên hệ thống</th></tr></thead><tbody>' +
      accs.map(function (a) { var v = P.opening[a], cur = (A_().opening || {})[a] || 0; return '<tr><td>' + accLbl(a) + '</td><td class="r">' + (v > 0 ? fmt(v) : '') + '</td><td class="r">' + (v < 0 ? fmt(-v) : '') + '</td><td class="r' + (cur !== v ? ' red' : '') + '">' + fmt(cur) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  var nNew = P.vouchers.filter(function (v) { return !v.exists && !v.locked; }).length, nUp = P.vouchers.filter(function (v) { return v.exists && !v.locked; }).length, nLk = P.vouchers.filter(function (v) { return v.locked; }).length;
  return head + '<p class="sub" style="margin-top:4px">Sổ nhật ký chung ' + P.from + ' → ' + P.to + ' · ' + P.vouchers.length + ' chứng từ: <b>' + nNew + '</b> mới, <b>' + nUp + '</b> cập nhật (đã nhập trước đó)' + (nLk ? ', ' + nLk + ' bỏ qua vì kỳ đã khóa' : '') + (P.errors.length ? ', <span class="red">' + P.errors.length + ' dòng lỗi</span>' : '') + '. Chưa có gì được ghi.</p></div><div class="row"><button class="btn g" data-act="misaCancel">Hủy</button><button class="btn p" data-act="misaGo"' + (nNew + nUp ? '' : ' disabled') + '>' + ic('check') + 'Nhập ' + (nNew + nUp) + ' chứng từ</button></div></div>' +
    (P.errors.length ? note('w', P.errors.slice(0, 8).map(esc).join('<br>') + (P.errors.length > 8 ? '<br>…' : ''), 'alert') : '') +
    (!misaMode(S) ? note('i', 'Chưa bật chế độ "Lấy sổ từ MISA": nếu tháng này hệ thống cũng tự ghi phiếu thu học phí thì học phí sẽ bị ghi hai lần. Bật ở khung "Nguồn sổ kế toán".', 'info') : '') +
    '<div class="tw" style="border:1px solid var(--line);border-radius:12px;max-height:420px;overflow:auto"><table><thead><tr><th>Ngày</th><th>Số chứng từ</th><th>Loại</th><th>Diễn giải</th><th>Định khoản</th><th>Đối tượng</th><th class="r">Số tiền</th><th></th></tr></thead><tbody>' +
    P.vouchers.map(function (v) { return '<tr><td>' + v.date + '</td><td class="mono">' + esc(v.no) + '</td><td>' + esc(VTYPES[v.type].short) + '</td><td style="white-space:normal;min-width:220px">' + esc(v.desc) + '</td><td class="mono small">' + v.lines.map(function (l) { return 'Nợ ' + l.dr + ' / Có ' + l.cr; }).join('<br>') + '</td><td>' + (v.p ? pTxt(v.p) : v.pName ? esc(v.pName) + (/331|131/.test(v.lines.map(function (l) { return l.dr + l.cr; }).join()) ? ' <span class="tag b plain">tạo mới</span>' : '') : '<span class="mut">—</span>') + '</td><td class="r"><b>' + fmt(v.total) + '</b></td><td>' + (v.locked ? '<span class="tag">Kỳ đã khóa</span>' : v.exists ? '<span class="tag b">Cập nhật</span>' : '<span class="tag g">Mới</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
}
A.misaRead = function () { var t = (document.getElementById('misaText') || {}).value || ''; if (!t.trim()) { toast('Dán dữ liệu từ MISA vào ô trước.', true); return; } UI.misaPrev = { text: t, name: 'Dữ liệu dán ' + TODAY() }; render(); window.scrollTo(0, 0); };
A.misaDemo = function () { UI.misaPrev = { text: misaSample(S, UI.month), name: 'SoNhatKyChung_' + UI.month + '.xlsx (mẫu giả lập)' }; render(); window.scrollTo(0, 0); };
A.misaCancel = function () { UI.misaPrev = null; render(); };
A.misaGo = function () { var pv = UI.misaPrev; if (!pv) return; api('misaImport', { text: pv.text, fileName: pv.name }).then(function (ok) { if (ok) { UI.misaPrev = null; render(); } }); };
A.misaClear = function () { if (confirm('Xóa toàn bộ chứng từ nhập từ MISA của ' + mlabel(UI.month).toLowerCase() + '?')) api('misaClear', { month: UI.month }); };
document.addEventListener('change', function (e) { var t = e.target; if (t.hasAttribute && t.hasAttribute('data-misafile') && t.files && t.files[0]) { var f = t.files[0], rd = new FileReader(); rd.onload = function () { UI.misaPrev = { text: String(rd.result), name: f.name }; render(); window.scrollTo(0, 0); }; rd.readAsText(f, 'utf-8'); } });
