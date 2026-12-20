/* Giao diện (SPA). Dữ liệu lấy từ server qua /api/state; mọi thay đổi gửi /api/action.
   Logic tính toán dùng chung nằm ở /shared/domain.js (đã nạp trước file này). */
'use strict';
var LOGO='https://rikkei.edu.vn/wp-content/uploads/2025/09/Logo.png', LOGO_OK=null;
var S=null, ME=null, META={};
var UI={month:'2026-11', q:'', prog:'', st:'', debt:true, block:'kd', polId:null, pq:'users'};
function can(k){ if(!ME||!S) return false; var p=userPerms(S,ME); return String(k).split('|').some(function(x){return p[x];}); }
function TODAY(){ return (S&&S.settings.today) || new Date().toISOString().slice(0,10); }
function neg(n){ return n?'−'+fmt(n):'0'; }
function fmt(n){ return (Math.round(n||0)).toLocaleString('vi-VN'); }
function mil(n){ return (n/1e6).toLocaleString('vi-VN',{maximumFractionDigits:1}); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function byId(arr,id){ return arr.find(function(x){return x.id===id;}); }
function emp(id){ return byId(S.employees,id)||{name:'?'}; }
function cls(id){ return byId(S.classes,id)||{}; }
function prog(id){ return byId(S.programs,id)||{}; }
function mlabel(m){ return 'Tháng '+m.slice(5)+'/'+m.slice(0,4); }
function toast(t,bad){ var el=document.getElementById('toast'); el.className=bad?'bad':''; el.innerHTML='<span class="ti">'+ic(bad?'alert':'check')+'</span><span>'+esc(t)+'</span>'; void el.offsetWidth; el.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(function(){el.classList.remove('show');},bad?4200:3000); }

/* ---- gọi API ---- */
function http(method, url, body){
  return fetch(url,{method:method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
    .then(function(r){ return r.json().catch(function(){return {};}).then(function(j){ if(!r.ok){ var e=new Error(j.error||('Lỗi '+r.status)); e.status=r.status; throw e; } return j; }); });
}
function api(type, payload){
  return http('POST','/api/action',{type:type,payload:payload||{}}).then(function(r){
    S=r.state; ME=r.me; applyBrand();
    if(r.polId) UI.polId=r.polId;
    if(r.msg) toast(r.msg);
    if(r.go && location.hash!==r.go){ location.hash=r.go; } else render();
    return true;
  }).catch(function(e){ if(e.status===401){ ME=null; render(); } toast(e.message,true); render(); return false; });
}
function loadState(){ return http('GET','/api/state').then(function(r){ S=r.state; ME=r.me; applyBrand(); }).catch(function(){ S=null; ME=null; }); }

/* ---- icon & atoms ---- */
var IC={home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',percent:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',idcard:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M15 10h3M15 13h3"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2-4-6-4-6-1.5S10 8 12 8zm0 0c2-4 6-4 6-1.5S14 8 12 8z"/>',sliders:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',box:'<path d="m21 8-9-5-9 5v8l9 5 9-5V8z"/><path d="m3 8 9 5 9-5M12 13v8"/>',book:'<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V4z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/>',bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',logout:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',alert:'<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',download:'<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',check:'<path d="m5 12 5 5 9-10"/>',lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',back:'<path d="M19 12H5M11 6l-6 6 6 6"/>'};
function ic(n){ return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[n]||'')+'</svg>'; }
var AVC=[['#EEF4FF','#3538CD'],['#E6F4F0','#0E7C66'],['#ECFDF3','#067647'],['#FFF6ED','#B54708'],['#F4F3FF','#5925DC'],['#EFF8FF','#175CD3'],['#EEF6F6','#0F5E66'],['#F0F9FF','#026AA2']];
function initials(n){ var p=String(n||'?').trim().split(/\s+/); return ((p.length>1?p[p.length-2][0]:'')+p[p.length-1][0]).toUpperCase(); }
function av(n,sm){ var h=0; String(n).split('').forEach(function(c){h=(h*31+c.charCodeAt(0))>>>0;}); var c=AVC[h%AVC.length]; return '<span class="av'+(sm?' sm':'')+'" style="background:'+c[0]+';color:'+c[1]+'" aria-hidden="true">'+esc(initials(n))+'</span>'; }
function who(n,sub,href){ var name=href?'<a href="'+href+'"><b>'+esc(n)+'</b></a>':'<b>'+esc(n)+'</b>'; return '<div class="who">'+av(n,true)+'<div>'+name+(sub?'<small>'+esc(sub)+'</small>':'')+'</div></div>'; }
function kpi(label,val,icon,tone,hint){ return '<div class="kpi"><div class="top2"><span>'+label+'</span><span class="tile '+(tone||'')+'">'+ic(icon)+'</span></div><div class="v">'+val+'</div>'+(hint?'<div class="h">'+hint+'</div>':'')+'</div>'; }
function note(t,txt,icon){ return '<div class="note '+t+'">'+ic(icon||'info')+'<div>'+txt+'</div></div>'; }
function stTag(s){ var c={'Đang học':'g','Đã đặt cọc':'b','Bảo lưu':'','Thôi học':'e','Chấm dứt HĐ':'w','Hoàn thành':'g'}[s]||''; return '<span class="tag '+c+'">'+esc(s)+'</span>'; }
function monthOpts(sel){ var o='', m='2027-03'; for(var i=0;i<14;i++){ o+='<option value="'+m+'"'+(m===sel?' selected':'')+'>'+mlabel(m)+'</option>'; m=addMonths(m+'-01',-1).slice(0,7);} return o; }
function empOpts(sel, filter){ return S.employees.filter(filter||function(){return true;}).map(function(e){return '<option value="'+e.id+'"'+(e.id===sel?' selected':'')+'>'+esc(e.name)+' · '+BLOCKS[e.block]+'</option>';}).join(''); }
function pageHead(crumb,title,sub,actions){ return '<div class="head"><div><div class="crumb">'+crumb+'</div><h1 style="margin-top:4px">'+title+'</h1>'+(sub?'<p class="sub">'+sub+'</p>':'')+'</div><div class="row">'+(actions||'')+'</div></div>'; }
function roleNames(u){ return (u.roles||[]).map(function(r){return S.roles[r]?S.roles[r].name:r;}).join(', '); }

/* ---- điều hướng ---- */
var NAV=[['Học vụ',[['','Tổng quan','home','dash.view'],['hocvien','Học viên & công nợ','users','hv.view'],['theodoi','Theo dõi học viên','history','hv.view'],['chuongtrinh','Chương trình & lớp','book','hv.view|ct.edit'],['ketnoi','Kết nối dữ liệu học viên','link','hv.import|sys.settings'],['hoahong','Hoa hồng tư vấn','percent','hh.view']]],
 ['Nhân sự & lương',[['nhansu','Hồ sơ nhân sự','idcard','ns.view'],['phanhang','Phân hạng tháng','layers','ph.view'],['bangluong','Bảng lương','table','bl.view'],['thuong','Thưởng P3 & phạt','gift','p3.view'],['cochel','Cơ chế lương 3P','sliders','cc.view']]],
 ['Tài chính – Kế toán',[['dashtc','Dashboard tài chính','trend','kt.report|kt.view'],['taichinh','Tổng quan tài chính','wallet','kt.view'],['quy','Quỹ tiền mặt','cash','kt.view'],['nganhang','Ngân hàng','wallet','kt.view'],['muaban','Mua bán & công nợ','percent','kt.view'],['tonghop','Tổng hợp & cuối kỳ','check','kt.view'],['misa','Nhập từ MISA','upload','kt.view'],['baocao','Sổ sách & báo cáo','book','kt.report'],['danhmuc','Danh mục kế toán','table','kt.view']]],
 ['Hành chính',[['yeucau','Yêu cầu của tôi','inbox','hc.request'],['hanhchinh','Tổng quan hành chính','box','hc.view'],['taisan','Tài sản & CCDC','qr','hc.view'],['kho','Văn phòng phẩm & kho','inbox','hc.view'],['phong','Phòng học & sự cố','door','hc.view'],['hopdong','Hợp đồng dịch vụ','doc','hc.view'],['muasam','Mua sắm','cart','hc.view|hc.request'],['bchc','Báo cáo hành chính','table','hc.view']]],
 ['Hệ thống',[['phanquyen','Tài khoản & phân quyền','shield','sys.users'],['nhatky','Nhật ký hoạt động','history','sys.audit'],['caidat','Cài đặt & dữ liệu','settings','sys.settings|sys.data']]]];
var ROUTE_PERM={hv:'hv.view'}; NAV.forEach(function(g){g[1].forEach(function(i){ROUTE_PERM[i[0]]=i[3];});});
function firstAllowed(){ for(var i=0;i<NAV.length;i++) for(var j=0;j<NAV[i][1].length;j++) if(can(NAV[i][1][j][3])) return NAV[i][1][j][0]; return null; }
function pending(){
  var m=UI.month, out=[];
  if(can('hh.approve') && !S.commissionApprovals[m] && commissions(S).some(function(x){return x.month===m;})) out.push(['percent','Hoa hồng '+mlabel(m).toLowerCase()+' chờ duyệt','#/hoahong']);
  if(can('ph.lock') && !(S.rankings[m]&&S.rankings[m].locked)) out.push(['layers','Phân hạng '+mlabel(m).toLowerCase()+' chưa chốt','#/phanhang']);
  var pb=S.bonuses.filter(function(b){return b.status!=='Đã duyệt';}).length; if(can('p3.approve') && pb) out.push(['gift',pb+' đợt thưởng P3 chờ duyệt','#/thuong']);
  var dr=S.policies.filter(function(p){return p.status==='draft';}).length; if(can('cc.activate') && dr) out.push(['sliders',dr+' bản nháp cơ chế lương chờ duyệt','#/cochel']);
  if(S.acct){
    var un=S.acct.vouchers.filter(function(v){return !v.posted;}).length; if(can('kt.post') && un) out.push(['book',un+' chứng từ kế toán chưa ghi sổ','#/taichinh']);
    if(can('kt.close') && !isLocked(S,monthEnd(m)) && !sysVoucher(S,'close',m)) out.push(['check','Cuối kỳ '+mlabel(m).toLowerCase()+' chưa kết chuyển lãi lỗ','#/tonghop']);
  }
  if(typeof hcTodo==='function') out=out.concat(hcTodo());
  if(can('hv.status')){ var t=TODAY(), rs=S.enrollments.filter(function(en){ return en.status==='Bảo lưu' && en.reserve && en.reserve.until && daysBetween(t,en.reserve.until)<=14 && visibleEnrollment(S,ME,en); }).length;
    if(rs) out.push(['history',rs+' học viên bảo lưu sắp đến (hoặc đã quá) ngày hẹn quay lại','#/theodoi']); }
  return out;
}
function renderShell(r){
  var pend=pending();
  var side='<aside class="side"><div class="lg"><img src="'+LOGO+'" alt="Rikkei Education" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'"><span class="fb"><i>R</i>Rikkei Education</span></div><nav class="navs" aria-label="Điều hướng chính">';
  NAV.forEach(function(g){ var items=g[1].filter(function(i){return can(i[3]);}); if(!items.length) return;
    side+='<div><div class="sec">'+g[0]+'</div>'+items.map(function(i){ var c=''; if(i[0]==='thuong'&&can('p3.approve')){ var n=S.bonuses.filter(function(b){return b.status!=='Đã duyệt';}).length; if(n) c='<span class="cnt">'+n+'</span>'; } return '<a href="#/'+i[0]+'" class="'+(i[0]===r?'on':'')+'" title="'+i[1]+'">'+ic(i[2])+'<span>'+i[1]+'</span>'+c+'</a>';}).join('')+'</div>'; });
  side+='</nav><div class="foot"><b>Phiên bản '+esc(META.version||'')+'</b><br>'+esc(META.stage||'')+'</div></aside>';
  var top='<header class="top"><button class="iconbtn menu" data-act="nav" aria-label="Mở menu"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button>'+(can('hv.view')?'<div class="search">'+ic('search')+'<input id="gsearch" placeholder="Tìm học viên theo tên, mã, SĐT…" aria-label="Tìm học viên"><kbd>Enter</kbd></div>':'')+'<div class="sp"></div>'+
    '<select data-ui="month" aria-label="Kỳ dữ liệu" style="height:42px;border-radius:12px;border-color:var(--line)">'+monthOpts(UI.month)+'</select>'+
    '<button class="iconbtn" data-act="pop" data-v="bell" aria-label="Việc chờ xử lý">'+ic('bell')+(pend.length?'<span class="dot">'+pend.length+'</span>':'')+'</button>'+
    '<button class="me" data-act="pop" data-v="me">'+av(ME.name)+'<span style="text-align:left"><b>'+esc(ME.name)+'</b><small>'+esc(roleNames(ME))+'</small></span></button>'+
    '<div class="pop" id="pop-bell"><div style="padding:8px 10px"><b>Việc chờ xử lý</b></div>'+(pend.length?pend.map(function(p){return '<a class="it" href="'+p[2]+'">'+ic(p[0])+'<span>'+p[1]+'</span></a>';}).join(''):'<div class="empty">Không có việc nào chờ bạn.</div>')+'</div>'+
    '<div class="pop" id="pop-me"><div class="it" style="pointer-events:none">'+av(ME.name)+'<div><b>'+esc(ME.name)+'</b><div class="small mut">'+esc(ME.email)+'</div><div class="small mut">'+esc(roleNames(ME))+'</div></div></div><a class="it" href="#" data-act="pwForm">'+ic('lock')+'<span>Đổi mật khẩu</span></a><a class="it" href="#" data-act="logout">'+ic('logout')+'<span>Đăng xuất / đổi tài khoản</span></a></div></header>';
  return '<div class="app">'+side+'<div class="scrim" data-act="nav"></div><div class="wrap">'+top+'<main id="main"></main></div></div>';
}


var P={};
function deny(){ return '<div class="card" style="align-items:center;text-align:center;padding:48px"><span class="kpi" style="border:0;box-shadow:none;padding:0"><span class="tile r" style="width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:var(--bad-bg);color:var(--bad)">'+ic('lock')+'</span></span><h2>Bạn không có quyền xem trang này</h2><p class="mut" style="margin:0">Tài khoản '+esc(ME.name)+' ('+esc(roleNames(ME))+') chưa được cấp quyền. Liên hệ Quản trị viên nếu cần.</p></div>'; }

/* ---------- Tổng quan ---------- */
P['']=function(){
  var m=UI.month, today=TODAY(), sign=0, cnt=0, cash=0, od=0, odn=0, debt=0, rows=[];
  S.enrollments.forEach(function(en){ var st=enrollmentState(S,en,today); if(en.created.slice(0,7)===m){sign+=en.payable;cnt++;} debt+=st.debt; if(st.overdueAmt>0){od+=st.overdueAmt;odn++;rows.push([en,st]);} });
  var byM={}; S.receipts.forEach(function(r){ var k=r.date.slice(0,7); byM[k]=(byM[k]||0)+(r.kind==='hoan'?-r.amount:r.amount); }); cash=byM[m]||0;
  var ms=[], x=m; for(var i=0;i<6;i++){ ms.unshift(x); x=prevMonth(x);} var mx=Math.max.apply(null,ms.map(function(k){return byM[k]||0;}).concat([1]));
  rows.sort(function(a,b){return b[1].overdueDays-a[1].overdueDays;});
  var pr=can('bl.view')?payroll(S,m):null, pend=pending();
  var chart='<div style="display:flex;align-items:flex-end;gap:14px;height:220px;padding-top:12px">'+ms.map(function(k){var v=byM[k]||0, h=Math.max(4,Math.round(v/mx*170));return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;justify-content:flex-end;height:100%"><span class="small" style="font-weight:600">'+mil(v)+'</span><div style="width:100%;max-width:56px;height:'+h+'px;border-radius:8px 8px 4px 4px;background:'+(k===m?'var(--brand)':'var(--brand-100)')+'"></div><span class="small mut">T'+(+k.slice(5))+'</span></div>';}).join('')+'</div>';
  return pageHead('Học vụ','Tổng quan điều hành','Chào '+esc(ME.name)+' · dữ liệu '+mlabel(m).toLowerCase()+' · hôm nay '+today)+
  '<div class="kpis">'+kpi('Doanh số ghi danh',mil(sign)+' <small>triệu ₫</small>','trend','',cnt+' ghi danh mới trong kỳ')+kpi('Thực thu (trừ hoàn)',mil(cash)+' <small>triệu ₫</small>','cash','g','Phiếu thu trong kỳ')+kpi('Công nợ quá hạn','<span class="red">'+mil(od)+'</span> <small>triệu ₫</small>','alert','r',odn+' ghi danh quá hạn')+kpi('Còn phải thu',mil(debt)+' <small>triệu ₫</small>','wallet','b','Toàn bộ công nợ học phí')+(can('bl.view')?kpi('Quỹ lương kỳ',mil(pr.tot.gross)+' <small>triệu ₫</small>','table','y','Tổng thu nhập theo 3P'):'')+'</div>'+
  '<div class="grid2"><div class="card"><div class="ch"><h2>Thực thu 6 tháng gần nhất</h2><span class="small mut">triệu ₫</span></div>'+chart+'</div>'+
  '<div class="card"><div class="ch"><h2>Việc chờ bạn xử lý</h2><span class="tag br plain">'+pend.length+'</span></div>'+(pend.length?'<div style="display:flex;flex-direction:column;gap:8px">'+pend.map(function(p){return '<a href="'+p[2]+'" class="note i" style="color:var(--ink);background:var(--surface);border-color:var(--line)">'+ic(p[0])+'<div style="flex:1">'+p[1]+'</div>'+ic('arrow')+'</a>';}).join('')+'</div>':'<div class="empty">Không có việc nào đang chờ.</div>')+'</div></div>'+
  '<div class="card flush"><div class="ch"><h2>Học viên quá hạn lâu nhất</h2>'+(can('hv.view')?'<a href="#/hocvien">Xem tất cả →</a>':'')+'</div><div class="tw"><table><thead><tr><th>Học viên</th><th>Lớp</th><th class="r">Quá hạn (₫)</th><th class="r">Số ngày</th><th>Tư vấn viên</th></tr></thead><tbody>'+
  (rows.slice(0,6).map(function(x){var en=x[0],st=x[1],s=byId(S.students,en.studentId);return '<tr><td>'+who(s.name,s.code,can('hv.view')?'#/hv/'+s.id:'')+'</td><td>'+esc(cls(en.classId).code)+'</td><td class="r">'+fmt(st.overdueAmt)+'</td><td class="r"><span class="tag e plain">'+st.overdueDays+' ngày</span></td><td>'+en.consultants.map(function(c){return esc(emp(c.empId).name);}).join(', ')+'</td></tr>';}).join('')||'<tr><td colspan="5" class="empty">Không có học viên quá hạn.</td></tr>')+'</tbody></table></div></div>';
};

/* ---------- Hệ đào tạo (danh mục cấu hình) ---------- */
function heSelect(){ var L=heList(S); if(L.length<2 && !UI.he) return ''; return '<select data-ui="he" aria-label="Hệ đào tạo"><option value="">'+(L.length===2?'Cả hai hệ':'Mọi hệ')+'</option>'+heList(S,true).filter(function(h){return h.active!==false||UI.he===h.id;}).map(function(h){return '<option value="'+h.id+'"'+(UI.he===h.id?' selected':'')+'>'+esc(h.name)+'</option>';}).join('')+'</select>'; }
function heTag(p){ var L=heList(S); if(!p||L.length<2) return ''; var i=heList(S,true).findIndex(function(h){return h.id===programHe(p);}); return i===0?'<span class="tag br plain" style="padding:1px 7px">'+esc(heOf(S,programHe(p)).short)+'</span> ':(i>1?'<span class="tag plain" style="padding:1px 7px">'+esc(heOf(S,programHe(p)).short)+'</span> ':''); }
/* ---------- Học viên & công nợ ---------- */
P.hocvien=function(){
  var today=TODAY(), list=[], T={pay:0,paid:0,debt:0,od:0,n:0}, mine=!can('hv.all');
  S.enrollments.forEach(function(en){
    if(!visibleEnrollment(S,ME,en)) return;
    var s=byId(S.students,en.studentId), c=cls(en.classId), st=enrollmentState(S,en,today);
    T.pay+=en.payable; T.paid+=st.net; T.debt+=st.debt; T.od+=st.overdueAmt; T.n++;
    var q=UI.q.toLowerCase();
    if(q && (s.name+' '+s.code+' '+s.phone).toLowerCase().indexOf(q)<0) return;
    if(UI.prog && c.programId!==UI.prog) return;
    if(UI.he && programHe(prog(c.programId))!==UI.he) return;
    if(UI.st && en.status!==UI.st) return;
    if(UI.debt && st.debt<=0) return;
    list.push([en,s,c,st]);
  });
  list.sort(function(a,b){return b[3].overdueDays-a[3].overdueDays || b[3].debt-a[3].debt;});
  var po=S.programs.filter(function(p){return !UI.he||programHe(p)===UI.he;}).map(function(p){return '<option value="'+p.id+'"'+(UI.prog===p.id?' selected':'')+'>'+esc(p.name)+'</option>';}).join('');
  var seg='<div class="seg">'+[''].concat(STATUSES).map(function(x){return '<a href="#/hocvien" data-act="setSt" data-v="'+x+'" class="'+(UI.st===x?'on':'')+'">'+(x||'Tất cả')+'</a>';}).join('')+'</div>';
  return pageHead('Học vụ','Học viên & công nợ học phí',mine?'Bạn đang xem các học viên do bạn tư vấn.':'Mỗi dòng là một lần ghi danh. Bấm tên học viên để thu tiền, đổi trạng thái, hoàn phí.',can('hv.enroll')?'<button class="btn p" data-act="enrollForm">'+ic('plus')+'Ghi danh mới</button>':'')+
  '<div class="kpis">'+kpi('Tổng phải thu',mil(T.pay)+' <small>triệu ₫</small>','wallet','',T.n+' ghi danh')+kpi('Đã thu (ròng)',mil(T.paid)+' <small>triệu ₫</small>','cash','g')+kpi('Còn nợ',mil(T.debt)+' <small>triệu ₫</small>','alert','b')+kpi('Trong đó quá hạn','<span class="red">'+mil(T.od)+'</span> <small>triệu ₫</small>','alert','r')+'</div>'+
  '<div class="card flush"><div class="ch">'+seg+'<div class="row"><input data-ui="q" value="'+esc(UI.q)+'" placeholder="Lọc theo tên, mã, SĐT" style="width:220px" aria-label="Lọc học viên">'+heSelect()+'<select data-ui="prog" aria-label="Chương trình"><option value="">Mọi chương trình</option>'+po+'</select><label class="row small" style="gap:6px"><input type="checkbox" data-ui="debt" '+(UI.debt?'checked':'')+'>Chỉ còn nợ</label></div></div>'+
  '<div class="tw"><table><thead><tr><th>Học viên</th><th>Chương trình · Lớp</th><th>Trạng thái</th><th class="r">Phải đóng</th><th class="r">Đã đóng</th><th class="r">Còn nợ</th><th>Đợt kế tiếp</th><th>Tư vấn viên</th></tr></thead><tbody>'+
  (list.map(function(x){var en=x[0],s=x[1],c=x[2],st=x[3]; var nx=st.next?(st.overdueDays>0?'<span class="tag e plain">Quá hạn '+st.overdueDays+' ngày</span>':'<span class="mut">Đợt '+st.next.no+' · '+st.next.due+'</span>'):'<span class="mut">—</span>'; if(en.status==='Bảo lưu') nx='<span class="mut">Tạm dừng</span>';
    var pct=en.payable?Math.round(st.net/en.payable*100):0;
    return '<tr><td>'+who(s.name,s.code+' · '+s.phone,'#/hv/'+s.id)+'</td><td>'+esc(prog(c.programId).name)+'<div class="small mut">'+heTag(prog(c.programId))+esc(c.code)+' · '+esc(c.branch)+'</div></td><td>'+stTag(en.status)+'</td><td class="r">'+fmt(en.payable)+'</td><td class="r">'+fmt(st.net)+'<div class="bar" style="margin-top:6px;width:90px;margin-left:auto"><i style="width:'+Math.min(100,pct)+'%"></i></div></td><td class="r"><b>'+fmt(st.debt)+'</b></td><td>'+nx+'</td><td>'+en.consultants.map(function(c){return esc(emp(c.empId).name)+(c.pct<100?' <span class="mut">'+c.pct+'%</span>':'');}).join('<br>')+'</td></tr>';}).join('')||'<tr><td colspan="8" class="empty">Không có dữ liệu phù hợp.</td></tr>')+
  '</tbody></table></div></div>';
};

P.hv=function(id){
  var s=byId(S.students,id), ens=S.enrollments.filter(function(e){return e.studentId===id && visibleEnrollment(S,ME,e);});
  if(!s||!ens.length) return deny();
  var today=TODAY(), h='<a href="#/hocvien" class="row small" style="gap:6px">'+ic('back')+'Học viên & công nợ</a><div class="card" style="flex-direction:row;align-items:center;flex-wrap:wrap;gap:16px">'+av(s.name)+'<div style="flex:1"><h1 style="font-size:22px">'+esc(s.name)+' <span class="mut" style="font-size:14px;font-weight:500">· '+s.code+'</span></h1><p class="sub" style="margin-top:2px">'+esc(s.phone)+' · nguồn: '+esc(s.source)+'</p></div>'+(can('hv.enroll')?'<button class="btn" data-act="enrollForm" data-sid="'+s.id+'">'+ic('plus')+'Ghi danh thêm</button>':'')+'</div>';
  if(s.lms||s.email||s.dob) h+='<div class="card" style="flex-direction:row;flex-wrap:wrap;gap:24px">'+(s.email?'<div><div class="small mut">Email</div><b>'+esc(s.email)+'</b></div>':'')+(s.dob?'<div><div class="small mut">Ngày sinh</div><b>'+s.dob+'</b></div>':'')+(s.lms?'<div><div class="small mut">LMS · '+esc(s.lms.from||'')+'</div><b>Lần cuối vào '+(s.lms.last||'—')+'</b>'+(s.lms.last&&daysBetween(s.lms.last,today)>=14?' <span class="tag e plain">'+daysBetween(s.lms.last,today)+' ngày không vào học</span>':'')+'</div>'+(s.lms.progress!==undefined&&s.lms.progress!==''?'<div style="min-width:180px"><div class="small mut">Tiến độ học trên LMS</div><b>'+s.lms.progress+'%</b><div class="bar" style="margin-top:6px"><i style="width:'+s.lms.progress+'%"></i></div></div>':''):'')+'</div>';
  ens.forEach(function(en){
    var c=cls(en.classId), st=enrollmentState(S,en,today), rec=S.receipts.filter(function(r){return r.enrollmentId===en.id;}), com=commissions(S).filter(function(x){return x.enrollmentId===en.id && (can('hh.all')||x.empId===ME.empId);});
    var acts=(can('hv.receipt')?'<button class="btn p" data-act="receiptForm" data-id="'+en.id+'">'+ic('cash')+'Tạo phiếu thu</button>':'')+(can('hv.status')?'<button class="btn" data-act="statusForm" data-id="'+en.id+'">Đổi trạng thái</button>':'')+(can('hv.refund')?'<button class="btn d" data-act="refundForm" data-id="'+en.id+'">Hoàn phí</button>':'');
    var tm=st.term?note(st.refundDue?'w':st.debt?'w':'g','<b>Thanh lý hợp đồng'+(st.term.contractNo?' số '+esc(st.term.contractNo):'')+'</b> ngày '+st.term.date+' · '+esc(st.term.reason)+' (bên đề nghị: '+esc(st.term.by)+'). Học viên chịu '+fmt(st.term.studied)+' ₫ học phí theo thời gian đã học'+(st.term.penalty?' + '+fmt(st.term.penalty)+' ₫ phí phạt / bồi thường':'')+' = <b>'+fmt(st.term.keep)+' ₫</b>; đã đóng ròng '+fmt(st.net)+' ₫ → '+(st.refundDue?'<b>phải hoàn '+fmt(st.refundDue)+' ₫</b>'+(can('hv.refund')?' <button class="btn s" data-act="refundForm" data-id="'+en.id+'" data-amt="'+st.refundDue+'">Lập phiếu hoàn</button>':''):st.debt?'<b>còn phải thu '+fmt(st.debt)+' ₫</b>':'<b>đã quyết toán xong</b>')+'.','doc'):'';
    h+='<div class="card"><div class="ch"><div><h2>'+esc(prog(c.programId).name)+' · lớp '+esc(c.code)+' &nbsp;'+stTag(en.status)+'</h2><p class="sub" style="margin-top:4px">'+esc(c.branch)+' · khai giảng '+c.start+' · '+PLANS[en.plan].name+'</p></div><div class="row">'+acts+'</div></div>'+
      tm+'<div class="kpis">'+kpi('Học phí gốc',fmt(en.listPrice),'book')+kpi('Ưu đãi',en.discountPct+'%','gift','y')+kpi('Phải đóng',fmt(en.payable),'wallet','b')+kpi('Đã thu / đã hoàn',fmt(st.paid)+' <small>/ '+fmt(st.refunded)+'</small>','cash','g')+kpi('Còn nợ','<span class="'+(st.overdueAmt?'red':'')+'">'+fmt(st.debt)+'</span>','alert','r')+'</div>'+
      '<div class="grid2"><div style="display:flex;flex-direction:column;gap:10px"><h3>Lịch thu</h3><div class="tw" style="border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>Đợt</th><th>Hạn</th><th class="r">Phải thu</th><th class="r">Đã thu</th><th>Tình trạng</th></tr></thead><tbody>'+
      st.inst.map(function(i){var t=i.rest===0?'<span class="tag g">Đã đủ</span>':['Thôi học','Chấm dứt HĐ'].indexOf(en.status)>=0?'<span class="tag">'+(en.status==='Thôi học'?'Không thu nữa':'Theo thanh lý')+'</span>':(i.due<today&&['Bảo lưu','Thôi học','Chấm dứt HĐ','Hoàn thành'].indexOf(en.status)<0?'<span class="tag e">Quá hạn '+daysBetween(i.due,today)+' ngày</span>':'<span class="tag">Chưa đến hạn</span>');return '<tr><td>Đợt '+i.no+'</td><td>'+i.due+'</td><td class="r">'+fmt(i.amount)+'</td><td class="r">'+fmt(i.paid)+'</td><td>'+t+'</td></tr>';}).join('')+'</tbody></table></div>'+
      '<h3>Phiếu thu / chi hoàn</h3><div class="tw" style="border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>Số</th><th>Ngày</th><th>Loại</th><th>Hình thức</th><th class="r">Số tiền</th></tr></thead><tbody>'+(rec.map(function(r){return '<tr><td class="mono">'+r.no+'</td><td>'+r.date+'</td><td>'+(r.kind==='hoan'?'<span class="tag e">Hoàn phí</span>':'<span class="tag g">Thu</span>')+'</td><td>'+esc(r.method)+'</td><td class="r">'+fmt(r.amount)+'</td></tr>';}).join('')||'<tr><td colspan="5" class="empty">Chưa có phiếu.</td></tr>')+'</tbody></table></div></div>'+
      '<div style="display:flex;flex-direction:column;gap:10px"><h3>Tư vấn viên & hoa hồng <span class="mut" style="font-weight:500">('+S.settings.commissionRate+'% tiền thực thu)</span></h3><div class="row">'+en.consultants.map(function(c){return '<span class="tag plain">'+esc(emp(c.empId).name)+' · '+c.pct+'%</span>';}).join('')+'</div><div class="tw" style="border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>Tháng</th><th>Tư vấn viên</th><th>Phiếu</th><th class="r">Hoa hồng</th><th>Trạng thái</th></tr></thead><tbody>'+
      (com.map(function(x){return '<tr><td>'+x.month+'</td><td>'+esc(emp(x.empId).name)+'</td><td class="mono">'+x.receiptNo+'</td><td class="r '+(x.amount<0?'red':'')+'">'+fmt(x.amount)+'</td><td>'+(S.commissionApprovals[x.month]?'<span class="tag g">Đã duyệt</span>':'<span class="tag w">Tạm tính</span>')+'</td></tr>';}).join('')||'<tr><td colspan="5" class="empty">Chưa phát sinh.</td></tr>')+'</tbody></table></div>'+
      '<h3>Lịch sử</h3><ul class="tl">'+en.log.slice().reverse().map(function(l){return '<li><div><div>'+esc(l.text)+'</div><div class="small mut">'+l.date+(l.by?' · '+esc(l.by):'')+'</div></div></li>';}).join('')+'</ul></div></div></div>';
  });
  return h;
};

/* ---------- Hoa hồng ---------- */
P.hoahong=function(){
  var m=UI.month, all=can('hh.all'), list=commissions(S).filter(function(x){return x.month===m && (all||x.empId===ME.empId);}), by={};
  list.forEach(function(x){ by[x.empId]=(by[x.empId]||0)+x.amount; });
  var ok=!!S.commissionApprovals[m], tot=list.reduce(function(a,x){return a+x.amount;},0);
  var act=can('hh.approve')?(ok?'<button class="btn" data-act="comApprove" data-v="0">Bỏ duyệt</button>':'<button class="btn p" data-act="comApprove" data-v="1">'+ic('check')+'Duyệt hoa hồng kỳ này</button>'):'';
  return pageHead('Học vụ','Hoa hồng tư vấn',(all?'':'Hoa hồng của bạn. ')+S.settings.commissionRate+'% trên tiền thực thu, chia theo tỷ lệ tư vấn viên; hoàn phí sinh khoản thu hồi âm. Đã duyệt = P2 (COM) khối Kinh doanh.',act)+
  (ok?note('g','Hoa hồng '+mlabel(m).toLowerCase()+' đã duyệt và được đưa vào bảng lương.','check'):note('w','Hoa hồng '+mlabel(m).toLowerCase()+' đang tạm tính, chưa vào bảng lương.','info'))+
  '<div class="kpis">'+kpi(all?'Tổng hoa hồng kỳ':'Hoa hồng của tôi',fmt(tot)+' <small>₫</small>','percent','',list.length+' khoản')+'</div>'+
  '<div class="grid2"><div class="card flush"><div class="ch"><h2>Theo tư vấn viên</h2></div><div class="tw"><table><thead><tr><th>Tư vấn viên</th><th class="r">Hoa hồng</th></tr></thead><tbody>'+(Object.keys(by).map(function(k){return '<tr><td>'+who(emp(k).name,BLOCKS[emp(k).block])+'</td><td class="r"><b>'+fmt(by[k])+'</b></td></tr>';}).join('')||'<tr><td colspan="2" class="empty">Không có.</td></tr>')+'</tbody></table></div></div>'+
  '<div class="card flush"><div class="ch"><h2>Chi tiết theo phiếu thu</h2></div><div class="tw"><table><thead><tr><th>Ngày</th><th>Học viên</th><th>Tư vấn viên</th><th class="r">Tiền thu</th><th class="r">Hoa hồng</th></tr></thead><tbody>'+(list.map(function(x){var en=byId(S.enrollments,x.enrollmentId),s=byId(S.students,en.studentId);return '<tr><td>'+x.date+'</td><td><a href="#/hv/'+s.id+'">'+esc(s.name)+'</a></td><td>'+esc(emp(x.empId).name)+' <span class="mut">'+x.pct+'%</span></td><td class="r">'+fmt(x.base)+'</td><td class="r '+(x.amount<0?'red':'')+'">'+fmt(x.amount)+'</td></tr>';}).join('')||'<tr><td colspan="5" class="empty">Không có.</td></tr>')+'</tbody></table></div></div></div>';
};

/* ---------- Nhân sự ---------- */
P.nhansu=function(){
  return pageHead('Nhân sự & lương','Hồ sơ nhân sự','Khối lương quyết định cách tính P1/P2. Khối BO dùng một mức lương cứng theo vị trí.',can('ns.edit')?'<button class="btn p" data-act="empForm">'+ic('plus')+'Thêm nhân sự</button>':'')+
  '<div class="card flush"><div class="tw"><table><thead><tr><th>Nhân sự</th><th>Khối lương</th><th class="r">Người phụ thuộc</th><th>Hạng mặc định</th><th class="r">Lương cứng (BO)</th><th>Tài khoản</th><th></th></tr></thead><tbody>'+
  S.employees.map(function(e){var u=S.users.find(function(x){return x.empId===e.id;});return '<tr><td>'+who(e.name,e.dept)+'</td><td><span class="tag plain">'+BLOCKS[e.block]+'</span></td><td class="r">'+(e.dependents||0)+'</td><td>'+e.defaultRank+'</td><td class="r">'+(e.block==='bo'?fmt(e.boSalary):'—')+'</td><td>'+(u?'<span class="tag g">'+esc(roleNames(u))+'</span>':'<span class="mut small">Chưa có</span>')+'</td><td class="r">'+(can('ns.edit')?'<button class="btn s" data-act="empForm" data-id="'+e.id+'">Sửa</button>':'')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
};

/* ---------- Phân hạng ---------- */
P.phanhang=function(){
  var scope=(ME.blockScope && !can('ns.view'))?scopeBlocks(ME):null; if(scope && scope.indexOf(UI.block)<0) UI.block=scope[0];
  var m=UI.month, b=UI.block, rk=S.rankings[m], locked=!!(rk&&rk.locked), pol=policyFor(S,m), prev=prevMonth(m), edit=can('ph.edit')&&!locked;
  var ranks = b==='tg'?['L1','L2','L3','L4']:['L1','L2','L3','L4','L5'];
  var tabs='<div class="seg">'+(scope?'<span class="tag br plain" style="align-self:center;margin-right:6px">Phạm vi của bạn</span>':'')+Object.keys(BLOCKS).filter(function(k){return !scope||scope.indexOf(k)>=0;}).map(function(k){return '<a href="#/phanhang" data-act="setBlock" data-v="'+k+'" class="'+(k===b?'on':'')+'">'+BLOCKS[k]+'</a>';}).join('')+'</div>';
  var dist={}; var es=S.employees.filter(function(e){return e.block===b;});
  var rows=es.map(function(e){
    var r=rankRow(S,m,e), pr=rankRow(S,prev,e), p1= b==='bo'?e.boSalary:(pol?pol.blocks[b].ranks[r.final]:0), dis=edit?'':' disabled'; dist[r.final]=(dist[r.final]||0)+1;
    return '<tr><td>'+who(e.name,e.dept)+'</td>'+(b==='bo'?'':'<td><input class="n" type="number" data-rk="kpi" data-id="'+e.id+'" value="'+(r.kpi==null?'':r.kpi)+'" aria-label="KPI '+esc(e.name)+'"'+dis+'></td>')+
    (b==='mkt'?'<td><input class="n" type="number" data-rk="cost" data-id="'+e.id+'" value="'+(r.cost==null?'':r.cost)+'" aria-label="Chi phí MKT '+esc(e.name)+'"'+dis+'></td>':'')+
    '<td><span class="tag plain">'+(S.rankings[prev]?pr.final:'—')+'</span></td><td>'+(r.proposed?'<span class="tag b plain">'+r.proposed+'</span>':'<span class="mut">—</span>')+'</td>'+
    '<td><select data-rk="final" data-id="'+e.id+'" aria-label="Hạng chốt '+esc(e.name)+'"'+dis+'>'+ranks.map(function(x){return '<option'+(x===r.final?' selected':'')+'>'+x+'</option>';}).join('')+'</select></td>'+
    '<td class="r"><b>'+fmt(p1)+'</b></td><td><input data-rk="reason" data-id="'+e.id+'" value="'+esc(r.reason)+'" placeholder="'+(r.changed?'Bắt buộc nhập lý do':'')+'" style="width:230px;'+(r.changed&&!r.reason?'border-color:#F04438':'')+'" aria-label="Lý do '+esc(e.name)+'"'+dis+'></td></tr>';
  }).join('');
  var act=can('ph.lock')?(locked?'<span class="tag g">'+ic('lock')+'Đã chốt</span><button class="btn" data-act="rankLock" data-v="0">Mở lại</button>':'<button class="btn p" data-act="rankLock" data-v="1">'+ic('check')+'Chốt phân hạng kỳ này</button>'):(locked?'<span class="tag g">Đã chốt</span>':'<span class="tag w">Đang nhập</span>');
  return pageHead('Nhân sự & lương','Phân hạng '+mlabel(m).toLowerCase(),'Hạng chốt quyết định P1 của tháng. Đề xuất tự động theo % KPI (≥120 L1, ≥100 L2, ≥80 L3, ≥60 L4, còn lại L5; Trợ giảng tối đa L4) – quy tắc mẫu.',act)+
  '<div class="ch" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">'+tabs+(b!=='bo'?'<div class="row">'+ranks.map(function(x){return '<span class="tag plain">'+x+': '+(dist[x]||0)+'</span>';}).join('')+'</div>':'')+'</div>'+
  (b==='bo'?note('i','Khối BO / Vận hành đánh giá theo kỳ, hưởng một mức lương cứng theo vị trí (sửa ở Hồ sơ nhân sự). Hạng dùng làm căn cứ thưởng.'):'')+
  '<div class="card flush"><div class="tw"><table><thead><tr><th>Nhân sự</th>'+(b==='bo'?'':'<th>KPI (%)</th>')+(b==='mkt'?'<th>Chi phí MKT / ngân sách (%)</th>':'')+'<th>Tháng trước</th><th>Đề xuất</th><th>Hạng chốt</th><th class="r">P1</th><th>Lý do điều chỉnh</th></tr></thead><tbody>'+(rows||'<tr><td colspan="8" class="empty">Không có nhân sự trong khối.</td></tr>')+'</tbody></table></div></div>';
};

/* ---------- Bảng lương ---------- */
P.bangluong=function(){
  var m=UI.month, pr=payroll(S,m), w=[];
  if(!pr.policy) w.push('Chưa có cơ chế lương hiệu lực cho kỳ này.');
  if(!pr.rankingLocked) w.push('Phân hạng '+mlabel(m).toLowerCase()+' chưa chốt – đang dùng hạng đề xuất/tạm.');
  if(!pr.comApproved) w.push('Hoa hồng kỳ này chưa duyệt – P2 khối Kinh doanh đang = 0.');
  var pend=S.bonuses.filter(function(b){return b.month===m && b.status!=='Đã duyệt';}).length; if(pend) w.push(pend+' đợt thưởng P3 kỳ này chưa duyệt nên chưa tính.');
  return pageHead('Nhân sự & lương','Bảng lương '+mlabel(m).toLowerCase(),'Cơ chế '+(pr.policy?pr.policy.id+' (từ '+pr.policy.from+')':'—')+' · BH NLĐ '+S.settings.bhRate+'% trên P1 · thuế TNCN lũy tiến 5 bậc, giảm trừ '+fmt(S.settings.selfDeduct)+' + '+fmt(S.settings.depDeduct)+'/người phụ thuộc',can('bl.export')?'<button class="btn" data-act="csv">'+ic('download')+'Xuất CSV</button>':'')+
  (w.length?note('w',w.map(esc).join('<br>'),'alert'):note('g','Đủ dữ liệu: phân hạng đã chốt, hoa hồng đã duyệt.','check'))+
  '<div class="kpis">'+kpi('Tổng thu nhập',mil(pr.tot.gross)+' <small>triệu ₫</small>','table','',pr.rows.length+' nhân sự')+kpi('P1 / P2 / P3',mil(pr.tot.p1)+' / '+mil(pr.tot.p2)+' / '+mil(pr.tot.p3),'layers','b','triệu ₫')+kpi('BH + thuế TNCN',mil(pr.tot.bh+pr.tot.tax)+' <small>triệu ₫</small>','shield','y')+kpi('Thực nhận',mil(pr.tot.net)+' <small>triệu ₫</small>','cash','g')+'</div>'+
  '<div class="card flush"><div class="tw"><table><thead><tr><th>Nhân sự</th><th>Hạng</th><th class="r">P1 Lương cứng</th><th class="r">P2 Nhiệm vụ</th><th>Căn cứ P2</th><th class="r">P3 Thành tích</th><th class="r">Phạt</th><th class="r">BH NLĐ</th><th class="r">Thuế TNCN</th><th class="r">Thực nhận</th></tr></thead><tbody>'+
  pr.rows.map(function(r){return '<tr><td>'+who(r.emp.name,BLOCKS[r.emp.block])+'</td><td><span class="tag plain">'+r.rank+'</span></td><td class="r">'+fmt(r.p1)+'</td><td class="r">'+fmt(r.p2)+'</td><td class="small mut">'+esc(r.note)+'</td><td class="r">'+fmt(r.p3)+'</td><td class="r '+(r.pen?'red':'')+'">'+neg(r.pen)+'</td><td class="r">'+neg(r.bh)+'</td><td class="r">'+neg(r.tax)+'</td><td class="r"><b>'+fmt(r.net)+'</b></td></tr>';}).join('')+
  '<tr class="tot"><td colspan="2">Tổng</td><td class="r">'+fmt(pr.tot.p1)+'</td><td class="r">'+fmt(pr.tot.p2)+'</td><td></td><td class="r">'+fmt(pr.tot.p3)+'</td><td class="r">'+neg(pr.tot.pen)+'</td><td class="r">'+neg(pr.tot.bh)+'</td><td class="r">'+neg(pr.tot.tax)+'</td><td class="r">'+fmt(pr.tot.net)+'</td></tr></tbody></table></div></div>';
};

/* ---------- Thưởng P3 & phạt ---------- */
P.thuong=function(){
  var acts=can('p3.create')?'<button class="btn" data-act="penForm">Ghi phạt</button><button class="btn p" data-act="bonusForm">'+ic('plus')+'Tạo đợt P3</button>':'';
  return pageHead('Nhân sự & lương','Thưởng P3 & phạt','P3 chi qua đợt thưởng do BGĐ duyệt; chỉ đợt "Đã duyệt" mới vào bảng lương của kỳ chi.',acts)+
  '<div class="card flush"><div class="ch"><h2>Đợt thưởng P3</h2></div><div class="tw"><table><thead><tr><th>Đợt</th><th>Loại khoản P3</th><th>Kỳ chi</th><th class="r">Số người</th><th class="r">Tổng tiền</th><th>Trạng thái</th><th></th></tr></thead><tbody>'+
  (S.bonuses.map(function(b){var t=b.lines.reduce(function(a,l){return a+(+l.amount||0);},0), ok=b.status==='Đã duyệt';return '<tr><td><b>'+esc(b.name)+'</b>'+(b.by?'<div class="small mut">Tạo bởi '+esc(b.by)+'</div>':'')+'</td><td>'+esc(b.type)+'</td><td>'+b.month+'</td><td class="r">'+b.lines.length+'</td><td class="r">'+fmt(t)+'</td><td>'+(ok?'<span class="tag g">Đã duyệt</span>':'<span class="tag w">Chờ BGĐ duyệt</span>')+'</td><td class="r">'+(!ok&&can('p3.approve')?'<button class="btn s p" data-act="bonusApprove" data-id="'+b.id+'">Duyệt</button> ':'')+(!ok&&can('p3.create')?'<button class="btn s d" data-act="bonusDel" data-id="'+b.id+'">Xóa</button>':'')+'</td></tr>';}).join('')||'<tr><td colspan="7" class="empty">Chưa có đợt nào.</td></tr>')+'</tbody></table></div></div>'+
  '<div class="card flush"><div class="ch"><h2>Phạt / khấu trừ</h2></div><div class="tw"><table><thead><tr><th>Nhân sự</th><th>Kỳ</th><th class="r">Số tiền</th><th>Lý do</th><th></th></tr></thead><tbody>'+(S.penalties.map(function(p){return '<tr><td>'+who(emp(p.empId).name,BLOCKS[emp(p.empId).block])+'</td><td>'+p.month+'</td><td class="r">'+fmt(p.amount)+'</td><td>'+esc(p.reason)+'</td><td class="r">'+(can('p3.create')?'<button class="btn s d" data-act="penDel" data-id="'+p.id+'">Xóa</button>':'')+'</td></tr>';}).join('')||'<tr><td colspan="5" class="empty">Chưa có.</td></tr>')+'</tbody></table></div></div>';
};

/* ---------- Cơ chế lương ---------- */
P.cochel=function(){
  if(!UI.polId || !byId(S.policies,UI.polId)) UI.polId=(policyFor(S,UI.month)||S.policies[0]).id;
  var pol=byId(S.policies,UI.polId), draft=pol.status==='draft', b=UI.block, cfg=pol.blocks[b], dis=(draft&&can('cc.edit'))?'':' disabled';
  var vers=S.policies.map(function(p){return '<a href="#/cochel" data-act="pickPol" data-v="'+p.id+'" class="card" style="padding:14px 16px;gap:6px;color:var(--ink);'+(p.id===pol.id?'border-color:var(--brand);box-shadow:0 0 0 4px var(--brand-100)':'')+'"><div class="row" style="justify-content:space-between"><b>'+esc(p.id)+'</b>'+(p.status==='draft'?'<span class="tag w">Nháp</span>':'<span class="tag g">Từ '+p.from+'</span>')+'</div><span class="small mut">'+esc(p.note||'')+'</span></a>';}).join('');
  var tabs='<div class="seg">'+Object.keys(BLOCKS).map(function(k){return '<a href="#/cochel" data-act="setBlock" data-v="'+k+'" class="'+(k===b?'on':'')+'">'+BLOCKS[k]+'</a>';}).join('')+'</div>';
  var ranksH = b==='bo'?'<p class="mut" style="margin:0">Khối BO hưởng một mức lương cứng theo vị trí, nhập ở Hồ sơ nhân sự. Không có P2.</p>':'<div class="tw" style="border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>Hạng</th><th class="r">P1 (₫/tháng)</th></tr></thead><tbody>'+Object.keys(cfg.ranks).map(function(h){return '<tr><td><span class="tag plain">'+h+'</span></td><td class="r"><input class="n" style="width:150px" type="number" data-pol="rank" data-k="'+h+'" value="'+cfg.ranks[h]+'" aria-label="P1 '+h+'"'+dis+'></td></tr>';}).join('')+'</tbody></table></div>';
  var p2=cfg.p2, p2H='';
  if(p2.type==='com') p2H='<p style="margin:0"><b>Công thức hưởng COM</b></p><div class="mono code">P2 = HOA_HONG_DA_DUYET_TRONG_KY</div><p class="mut small" style="margin:0">Tỷ lệ hoa hồng '+S.settings.commissionRate+'% tiền thực thu – đổi ở Cài đặt.</p>';
  else if(p2.type==='none') p2H='<p class="mut" style="margin:0">Không áp dụng.</p>';
  else { p2H='<div class="mono code">'+(p2.type==='rate'?'P2 = P1 × LOOKUP(bảng, KPI%)':'P2 = P2_CHUẨN × KPI% × LOOKUP(bảng, chi phí MKT %)')+'</div>'+(p2.type==='mkt'?'<label class="f">P2 chuẩn (₫)<input type="number" data-pol="base" value="'+p2.base+'"'+dis+'></label>':'')+
    '<div class="tw" style="border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>'+(p2.type==='rate'?'Từ KPI (%)':'Từ chi phí MKT (%)')+'</th><th>'+(p2.type==='rate'?'Tỷ lệ × P1 (%)':'Hệ số')+'</th></tr></thead><tbody>'+p2.table.map(function(t,i){return '<tr><td><input class="n" type="number" step="any" data-pol="t0" data-i="'+i+'" value="'+t[0]+'" aria-label="Mốc '+(i+1)+'"'+dis+'></td><td><input class="n" type="number" step="any" data-pol="t1" data-i="'+i+'" value="'+t[1]+'" aria-label="Giá trị '+(i+1)+'"'+dis+'></td></tr>';}).join('')+'</tbody></table></div>'; }
  var sim='';
  if(draft){ var cur=payroll(S,UI.month), nw=payroll(S,UI.month,pol), d=nw.tot.gross-cur.tot.gross, up=0, dn=0; nw.rows.forEach(function(r,i){var x=r.gross-cur.rows[i].gross; if(x>0)up++; else if(x<0)dn++;});
    sim='<div class="card"><div class="ch"><h2>Chạy thử bản nháp trên '+mlabel(UI.month).toLowerCase()+'</h2></div><div class="kpis">'+kpi('Cơ chế hiện hành ('+(cur.policy?cur.policy.id:'—')+')',mil(cur.tot.gross)+' <small>triệu ₫</small>','table')+kpi('Bản nháp '+esc(pol.id),mil(nw.tot.gross)+' <small>triệu ₫</small>','sliders','b')+kpi('Chênh lệch','<span class="'+(d>0?'amb':'grn')+'">'+(d>0?'+':'')+fmt(d)+'</span>','trend','y',(cur.tot.gross?(d/cur.tot.gross*100).toFixed(1):0)+'% · '+up+' người tăng, '+dn+' người giảm')+'</div>'+
      '<details><summary style="cursor:pointer;font-weight:600">Chi tiết từng người</summary><div class="tw" style="margin-top:10px"><table><thead><tr><th>Nhân sự</th><th class="r">Hiện hành</th><th class="r">Bản nháp</th><th class="r">Chênh</th></tr></thead><tbody>'+nw.rows.map(function(r,i){var x=r.gross-cur.rows[i].gross;return '<tr><td>'+esc(r.emp.name)+'</td><td class="r">'+fmt(cur.rows[i].gross)+'</td><td class="r">'+fmt(r.gross)+'</td><td class="r '+(x>0?'amb':x<0?'red':'')+'">'+fmt(x)+'</td></tr>';}).join('')+'</tbody></table></div></details></div>'; }
  var acts=(can('cc.edit')?'<button class="btn" data-act="polClone">Nhân bản thành nháp</button>':'')+(draft&&can('cc.activate')?'<button class="btn p" data-act="polActivate">'+ic('check')+'Duyệt & kích hoạt</button>':'')+(draft&&can('cc.edit')?'<button class="btn d" data-act="polDel">Xóa nháp</button>':'');
  return pageHead('Nhân sự & lương','Cơ chế lương 3P','Lương tổng = P1 Lương cứng (theo hạng tháng) + P2 Lương nhiệm vụ (theo KPI) + P3 Lương thành tích (đợt thưởng BGĐ duyệt).',acts)+
  '<div class="split"><div style="display:flex;flex-direction:column;gap:10px"><div class="small mut" style="font-weight:600">PHIÊN BẢN</div>'+vers+'</div><div style="display:flex;flex-direction:column;gap:16px;min-width:0">'+tabs+
  (draft?'':note('i','Đang xem phiên bản đã hiệu lực (chỉ đọc). '+(can('cc.edit')?'Bấm "Nhân bản thành nháp" để soạn cơ chế mới.':'')))+
  '<div class="grid2"><div class="card"><div class="ch"><h2>P1 · Lương cứng theo hạng</h2><span class="tag plain">hằng tháng</span></div>'+ranksH+'</div><div class="card"><div class="ch"><h2>P2 · Lương nhiệm vụ</h2><span class="tag plain">hằng tháng</span></div>'+p2H+'</div></div>'+sim+'</div></div>';
};


/* ---------- Tài khoản & phân quyền ---------- */
P.phanquyen=function(){
  var seg='<div class="seg"><a href="#/phanquyen" data-act="setPq" data-v="users" class="'+(UI.pq==='users'?'on':'')+'">Tài khoản ('+S.users.length+')</a><a href="#/phanquyen" data-act="setPq" data-v="roles" class="'+(UI.pq==='roles'?'on':'')+'">Vai trò & quyền ('+Object.keys(S.roles).length+')</a></div>';
  var body='';
  if(UI.pq==='users'){
    body='<div class="card flush"><div class="tw"><table><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Nhân sự liên kết</th><th>Phạm vi dữ liệu</th><th>Trạng thái</th><th></th></tr></thead><tbody>'+S.users.map(function(u){
      var p=userPerms(S,u), sc=[]; if(p['hv.view']) sc.push(p['hv.all']?'Mọi học viên':'Chỉ học viên mình tư vấn'); if(u.blockScope) sc.push('Phân hạng khối '+scopeBlocks(u).map(function(k){return BLOCKS[k];}).join(' + '));
      return '<tr><td>'+who(u.name,u.email)+'</td><td>'+(u.roles||[]).map(function(r){return '<span class="tag br plain">'+esc(S.roles[r]?S.roles[r].name:r)+'</span>';}).join(' ')+'</td><td>'+(u.empId?esc(emp(u.empId).name):'<span class="mut">—</span>')+'</td><td class="small">'+(sc.join('<br>')||'<span class="mut">Theo vai trò</span>')+'</td><td>'+(u.active?'<span class="tag g">Hoạt động</span>':'<span class="tag">Đã khóa</span>')+'</td><td class="r"><button class="btn s" data-act="userForm" data-id="'+u.id+'">Sửa</button> '+(u.id!==ME.id?'<button class="btn s '+(u.active?'d':'')+'" data-act="userToggle" data-id="'+u.id+'">'+(u.active?'Khóa':'Mở khóa')+'</button>':'')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
  } else {
    var rk=Object.keys(S.roles);
    body=note('i','Tick để cấp quyền cho vai trò. Người dùng có nhiều vai trò thì được hợp các quyền. Thiếu quyền "Xem học viên của mọi tư vấn viên" thì chỉ thấy học viên do chính mình tư vấn; Trưởng khối chỉ nhập phân hạng cho khối được gán ở tài khoản.')+
    '<div class="card flush"><div class="tw"><table class="matrix"><thead><tr><th>Quyền</th>'+rk.map(function(r){return '<th title="'+esc(S.roles[r].desc||'')+'">'+esc(S.roles[r].name)+'</th>';}).join('')+'</tr></thead><tbody>'+
    PERMS.map(function(g){ return '<tr class="grp"><td colspan="'+(rk.length+1)+'">'+g[0]+'</td></tr>'+g[1].map(function(p){ return '<tr><td>'+p[1]+'<div class="small mut mono">'+p[0]+'</div></td>'+rk.map(function(r){ var R=S.roles[r], on=R.perms.indexOf(p[0])>=0; return '<td><input type="checkbox" data-perm="'+p[0]+'" data-role="'+r+'" '+(on?'checked':'')+(R.locked?' disabled':'')+' aria-label="'+esc(R.name)+' – '+esc(p[1])+'"></td>'; }).join('')+'</tr>'; }).join(''); }).join('')+'</tbody></table></div></div>';
  }
  return pageHead('Hệ thống','Tài khoản & phân quyền','Quản lý ai được đăng nhập, với vai trò nào và thấy dữ liệu đến đâu.',(UI.pq==='users'?'<button class="btn p" data-act="userForm">'+ic('plus')+'Thêm tài khoản</button>':'<button class="btn p" data-act="roleAdd">'+ic('plus')+'Thêm vai trò</button>'))+seg+body;
};
P.nhatky=function(){ return pageHead('Hệ thống','Nhật ký hoạt động','Ai làm gì, lúc nào (500 dòng gần nhất).')+'<div class="card flush"><div class="tw"><table><thead><tr><th>Thời điểm</th><th>Người thực hiện</th><th>Hoạt động</th></tr></thead><tbody>'+(S.audit.map(function(a){return '<tr><td class="small mut">'+esc(a.t)+'</td><td>'+who(a.u)+'</td><td style="white-space:normal">'+esc(a.text)+'</td></tr>';}).join('')||'<tr><td colspan="3" class="empty">Chưa có hoạt động.</td></tr>')+'</tbody></table></div></div>'; };

P.caidat=function(){
  var s=S.settings, h=pageHead('Hệ thống','Cài đặt & dữ liệu','');
  if(can('sys.settings')) h+='<form class="card" data-form="settings"><div class="ch"><h2>Tham số</h2></div><div class="fg">'+
  '<label class="f">Tỷ lệ hoa hồng (% tiền thực thu)<input name="commissionRate" type="number" step="any" value="'+s.commissionRate+'"></label>'+
  '<label class="f">BH người lao động (% trên P1)<input name="bhRate" type="number" step="any" value="'+s.bhRate+'"></label>'+
  '<label class="f">Giảm trừ bản thân (₫/tháng)<input name="selfDeduct" type="number" value="'+s.selfDeduct+'"></label>'+
  '<label class="f">Giảm trừ mỗi người phụ thuộc (₫/tháng)<input name="depDeduct" type="number" value="'+s.depDeduct+'"></label>'+
  '<label class="f">Giả lập "hôm nay" (để trống = ngày thật)<input name="today" type="date" value="'+(s.today||'')+'"></label>'+
  '<label class="f">Màu thương hiệu<input name="brand" type="color" value="'+s.brand+'" style="padding:4px;width:120px"></label><label class="row small full" style="gap:8px"><input type="checkbox" name="demoMode" '+(s.demoMode?'checked':'')+'>Chế độ demo: hiện danh sách tài khoản và mật khẩu mẫu ở màn đăng nhập (tắt khi dùng thật)</label></div><div><button class="btn p">Lưu tham số</button></div></form>';
  if(can('sys.data')) h+='<div class="card"><div class="ch"><h2>Dữ liệu</h2></div><p class="mut" style="margin:0">Dữ liệu lưu trên máy chủ (file data/db.json), mọi người đăng nhập đều dùng chung. Nhập / khôi phục chỉ thay dữ liệu nghiệp vụ, giữ nguyên tài khoản và phân quyền.</p><div class="row"><button class="btn" data-act="exportJson">'+ic('download')+'Xuất JSON</button><label class="btn">Nhập JSON<input type="file" accept=".json" data-act-change="importJson" style="display:none"></label><button class="btn d" data-act="reset">Khôi phục dữ liệu mẫu</button></div></div>';
  h+='<div class="card"><div class="ch"><h2>Kịch bản test gợi ý</h2></div><ol style="margin:0;padding-left:18px;line-height:1.9">'+
  '<li>Mật khẩu demo của mọi tài khoản: <b>'+esc((META.demo||{}).password||'(hỏi Quản trị viên)')+'</b>. Đăng nhập <b>Kim Oanh (Kế toán viên)</b> → mở Hoàng Gia Huy → Tạo phiếu thu → công nợ giảm, hoa hồng của Trần Quốc Bảo tăng.</li>'+
  '<li>Đăng nhập <b>Trần Thị Mai (Tư vấn viên)</b> → chỉ thấy học viên của mình, không có nút thu tiền, không thấy lương.</li>'+
  '<li>Đăng nhập <b>Nguyễn Văn Long (Kế toán trưởng)</b> → Hoa hồng → Duyệt; <b>Đỗ Thu Hà (HCNS)</b> → Phân hạng → sửa KPI → Chốt.</li>'+
  '<li><b>Trần Quốc Bảo (Tư vấn viên + Trưởng khối)</b> → Phân hạng chỉ thấy khối Kinh doanh, nhập được KPI nhưng không chốt được.</li>'+
  '<li><b>Đỗ Thu Hà</b> → Cơ chế lương → Nhân bản thành nháp → sửa P1 → xem chạy thử; <b>Ban Giám đốc</b> → Duyệt & kích hoạt, duyệt đợt P3.</li>'+
  '<li><b>Quản trị viên</b> → Tài khoản & phân quyền → bỏ tick một quyền của Tư vấn viên → đăng nhập lại tư vấn viên để thấy thay đổi.</li></ol></div>';
  return h;
};


/* ---- đăng nhập ---- */
function renderLogin(){
  var demo=META.demo, acc='';
  if(demo){ acc='<div class="row" style="gap:12px"><span style="flex:1;height:1px;background:var(--line)"></span><span class="small mut">Bấm một tài khoản để vào thử · mật khẩu: <b>'+esc(demo.password)+'</b></span><span style="flex:1;height:1px;background:var(--line)"></span></div><div class="acc">'+
    demo.accounts.map(function(u){return '<button type="button" title="Bấm để đăng nhập bằng tài khoản này" data-act="fillLogin" data-email="'+esc(u.email)+'">'+av(u.name)+'<span><b>'+esc(u.name)+'</b><small>'+esc(u.roles.join(', '))+'</small></span></button>';}).join('')+'</div>'; }
  return '<div class="login"><div class="l"><div class="lgw">'+(LOGO_OK===false?'<b style="color:#0F172A;font-size:20px">Rikkei Education</b>':'<img src="'+LOGO+'" alt="Rikkei Education">')+'</div>'+
  '<div><h2>Hệ thống quản trị nội bộ</h2><p>Học viên, học phí, nhân sự, lương và kế toán trên một nền dữ liệu chung.</p><div class="feats"><span>Học phí & công nợ</span><span>Hoa hồng tư vấn</span><span>Lương 3P</span><span>Kế toán theo chuẩn MISA</span><span>Phân quyền theo vai trò</span></div></div><div style="opacity:.85;font-size:13px">v'+esc(META.version||'')+' · '+esc(META.stage||'')+'</div></div>'+
  '<div class="r"><div class="panel"><div><h1>Đăng nhập</h1><p class="sub">Dùng email công ty và mật khẩu do Quản trị viên cấp.</p></div>'+
  '<form data-login style="display:flex;flex-direction:column;gap:12px"><label class="f">Email<input name="email" type="email" required autocomplete="username"></label><label class="f">Mật khẩu<input name="password" type="password" required autocomplete="current-password"></label><button class="btn p" style="height:46px;justify-content:center">Đăng nhập</button></form>'+acc+'</div></div></div>';
}

/* ---- modal ---- */
function openModal(html){ document.getElementById('mbox').classList.remove('wide'); document.getElementById('mbox').innerHTML=html; document.getElementById('modal').classList.add('open'); var f=document.querySelector('#mbox input:not([type=hidden]),#mbox select'); if(f) f.focus(); }
function closeModal(){ document.getElementById('modal').classList.remove('open'); }
function mfoot(lbl){ return '<div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="close">Hủy</button><button class="btn p">'+lbl+'</button></div>'; }

var A={};
A.enrollForm=function(d){
  if(!can('hv.enroll')) return;
  var mineOnly=!can('hv.all');
  var so='<option value="">— Học viên mới —</option>'+S.students.filter(function(s){return !mineOnly||S.enrollments.some(function(e){return e.studentId===s.id&&visibleEnrollment(S,ME,e);});}).map(function(s){return '<option value="'+s.id+'"'+(s.id===d.sid?' selected':'')+'>'+esc(s.name)+' · '+s.code+'</option>';}).join('');
  var co=heList(S,true).map(function(H){ var h=H.id; return '<optgroup label="'+esc(H.name)+'">'+S.classes.filter(function(c){return programHe(prog(c.programId))===h;}).map(function(c){var p=prog(c.programId);return '<option value="'+c.id+'"'+(c.id===d.cls?' selected':'')+'>'+esc(c.code)+' · '+esc(p.name)+' · '+fmt(p.price)+' ₫/'+(p.unit||'khóa')+' · KG '+c.start+'</option>';}).join('')+'</optgroup>'; }).join('');
  var po=Object.keys(PLANS).map(function(k){return '<option value="'+k+'"'+(k==='d3'?' selected':'')+'>'+PLANS[k].name+'</option>';}).join('');
  var eo=empOpts(ME.empId,function(e){return e.block==='kd';});
  openModal('<div><h2 style="font-size:20px">Ghi danh mới</h2><p class="sub">Hệ thống tự lấy học phí theo lớp và sinh lịch thu theo mẫu đã chọn.</p></div><form data-form="enroll"><div class="fg"><label class="f">Học viên<select name="sid">'+so+'</select></label><label class="f">Họ tên (nếu học viên mới)<input name="name"></label>'+
  '<label class="f">SĐT<input name="phone"></label><label class="f">Nguồn<select name="source"><option>Facebook</option><option>Giới thiệu</option><option>Đối tác trường</option><option>Sự kiện</option><option>Website</option></select></label>'+
  '<label class="f full">Lớp<select name="classId">'+co+'</select></label><label class="f">Ưu đãi (%)<input name="disc" type="number" value="0" min="0" max="100"></label><label class="f">Mẫu lịch thu<select name="plan">'+po+'</select></label>'+
  '<label class="f">Tư vấn viên 1<select name="c1"'+(mineOnly?' disabled':'')+'>'+eo+'</select></label><label class="f">Tỷ lệ TVV 1 (%)<input name="p1" type="number" value="100"></label>'+
  '<label class="f">Tư vấn viên 2 (nếu có)<select name="c2"><option value="">—</option>'+empOpts('',function(e){return e.block==='kd';})+'</select></label><label class="f">Tỷ lệ TVV 2 (%)<input name="p2" type="number" value="0"></label>'+
  '<label class="f">Ngày ghi danh<input name="date" type="date" value="'+TODAY()+'"></label><label class="f">Trạng thái<select name="status"><option>Đã đặt cọc</option><option>Đang học</option></select></label></div>'+(mineOnly?'<input type="hidden" name="c1" value="'+ME.empId+'">':'')+mfoot('Lưu ghi danh')+'</form>');
};
A.receiptForm=function(d){ var en=byId(S.enrollments,d.id), st=enrollmentState(S,en,TODAY()); var def=st.next?st.next.rest:st.debt;
  openModal('<div><h2 style="font-size:20px">Tạo phiếu thu</h2><p class="sub">Còn nợ '+fmt(st.debt)+' ₫. Tiền thu tự phân bổ vào các đợt theo thứ tự.</p></div><form data-form="receipt"><input type="hidden" name="id" value="'+en.id+'"><div class="fg"><label class="f">Số tiền (₫)<input name="amount" type="number" value="'+def+'" min="1"></label><label class="f">Ngày thu<input name="date" type="date" value="'+TODAY()+'"></label><label class="f">Hình thức<select name="method"><option>Chuyển khoản</option><option>Tiền mặt</option><option>Quẹt thẻ</option><option>Trả góp qua đối tác</option></select></label></div>'+mfoot('Lưu phiếu thu')+'</form>'); };
A.refundForm=function(d){ var en=byId(S.enrollments,d.id), st=enrollmentState(S,en,TODAY());
  openModal('<div><h2 style="font-size:20px">Hoàn học phí</h2><p class="sub">Đã thu ròng '+fmt(st.net)+' ₫. Hoàn phí sinh khoản thu hồi hoa hồng âm cho tư vấn viên.</p></div><form data-form="refund"><input type="hidden" name="id" value="'+en.id+'"><div class="fg"><label class="f">Số tiền hoàn (₫)<input name="amount" type="number" min="1" max="'+st.net+'" value="'+(d.amt||'')+'"></label><label class="f">Ngày<input name="date" type="date" value="'+TODAY()+'"></label><label class="f full">Lý do<input name="reason" required value="'+(st.term?'Hoàn tiền theo thanh lý hợp đồng'+(st.term.contractNo?' '+esc(st.term.contractNo):''):'')+'"></label>'+(['Thôi học','Chấm dứt HĐ'].indexOf(en.status)<0?'<label class="row small full" style="gap:8px"><input type="checkbox" name="quit" checked>Chuyển trạng thái sang Thôi học</label>':'')+'</div>'+mfoot('Lưu hoàn phí')+'</form>'); };
/* A.statusForm: xem public/js/dashboards.js */
A.empForm=function(d){ var e=byId(S.employees,d.id)||{block:'kd',dependents:0,defaultRank:'L3',boSalary:0,name:'',dept:''};
  openModal('<div><h2 style="font-size:20px">'+(d.id?'Sửa':'Thêm')+' nhân sự</h2></div><form data-form="emp"><input type="hidden" name="id" value="'+(d.id||'')+'"><div class="fg"><label class="f">Họ tên<input name="name" required value="'+esc(e.name)+'"></label><label class="f">Phòng ban<input name="dept" value="'+esc(e.dept)+'"></label>'+
  '<label class="f">Khối lương<select name="block">'+Object.keys(BLOCKS).map(function(k){return '<option value="'+k+'"'+(k===e.block?' selected':'')+'>'+BLOCKS[k]+'</option>';}).join('')+'</select></label><label class="f">Hạng mặc định<select name="defaultRank">'+['L1','L2','L3','L4','L5'].map(function(x){return '<option'+(x===e.defaultRank?' selected':'')+'>'+x+'</option>';}).join('')+'</select></label>'+
  '<label class="f">Ngày nghỉ việc (nếu có)<input name="leftDate" type="date" value="'+(e.leftDate||'')+'"></label><label class="f">Số người phụ thuộc<input name="dependents" type="number" min="0" value="'+(e.dependents||0)+'"></label><label class="f">Lương cứng (chỉ khối BO)<input name="boSalary" type="number" value="'+(e.boSalary||0)+'"></label></div>'+mfoot('Lưu')+'</form>'); };
A.bonusForm=function(){
  openModal('<div><h2 style="font-size:20px">Tạo đợt P3</h2><p class="sub">Đợt mới ở trạng thái chờ BGĐ duyệt.</p></div><form data-form="bonusCreate"><div class="fg"><label class="f full">Tên đợt<input name="name" required placeholder="VD: Thưởng bù cuối năm 2026"></label><label class="f">Loại khoản<select name="type">'+BONUS_TYPES.map(function(t){return '<option>'+t+'</option>';}).join('')+'</select></label><label class="f">Kỳ chi<select name="month">'+monthOpts(UI.month)+'</select></label></div>'+
  '<div class="tw" style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:12px"><table><thead><tr><th>Nhân sự</th><th class="r">Số tiền (₫)</th></tr></thead><tbody>'+S.employees.map(function(e){return '<tr><td>'+who(e.name,BLOCKS[e.block])+'</td><td class="r"><input class="n" style="width:150px" type="number" name="amt_'+e.id+'" min="0" aria-label="Số tiền '+esc(e.name)+'"></td></tr>';}).join('')+'</tbody></table></div>'+mfoot('Lưu đợt P3')+'</form>'); };
A.penForm=function(){ openModal('<div><h2 style="font-size:20px">Ghi phạt / khấu trừ</h2></div><form data-form="penCreate"><div class="fg"><label class="f">Nhân sự<select name="empId">'+empOpts('')+'</select></label><label class="f">Kỳ<select name="month">'+monthOpts(UI.month)+'</select></label><label class="f">Số tiền (₫)<input name="amount" type="number" min="1" required></label><label class="f">Lý do<input name="reason" required></label></div>'+mfoot('Lưu')+'</form>'); };
A.userForm=function(d){ var u=byId(S.users,d.id)||{name:'',email:'',roles:[],empId:'',blockScope:'',active:true};
  openModal('<div><h2 style="font-size:20px">'+(d.id?'Sửa':'Thêm')+' tài khoản</h2><p class="sub">Liên kết với nhân sự để hệ thống biết học viên, hoa hồng nào là "của mình".</p></div><form data-form="userSave"><input type="hidden" name="id" value="'+(d.id||'')+'"><div class="fg"><label class="f">Họ tên<input name="name" required value="'+esc(u.name)+'"></label><label class="f">Email công ty<input name="email" type="email" required value="'+esc(u.email)+'"></label>'+
  '<label class="f">'+(d.id?'Đặt lại mật khẩu (để trống = giữ nguyên)':'Mật khẩu ban đầu')+'<input name="password" type="password" minlength="8" autocomplete="new-password"'+(d.id?'':' required')+'></label><label class="f">&nbsp;<span class="small mut">Người dùng sẽ được nhắc đổi mật khẩu khi đăng nhập.</span></label>'+'<label class="f">Nhân sự liên kết<select name="empId"><option value="">—</option>'+empOpts(u.empId)+'</select></label><label class="f">Phạm vi khối (cho Trưởng khối)<select name="blockScope"><option value="">—</option>'+SCOPE_OPTS.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===u.blockScope?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'+
  '<div class="full"><div class="small" style="font-weight:600;margin-bottom:8px">Vai trò</div><div class="fg" style="gap:8px">'+Object.keys(S.roles).map(function(r){return '<label class="row small" style="gap:8px;border:1px solid var(--line);border-radius:10px;padding:10px;align-items:flex-start"><input type="checkbox" name="role_'+r+'" '+((u.roles||[]).indexOf(r)>=0?'checked':'')+'><span><b>'+esc(S.roles[r].name)+'</b><br><span class="mut">'+esc(S.roles[r].desc||'')+'</span></span></label>';}).join('')+'</div></div></div>'+mfoot('Lưu tài khoản')+'</form>'); };

A.pwForm=function(d,e){ e.preventDefault(); openModal('<div><h2 style="font-size:20px">Đổi mật khẩu</h2></div><form data-form="changePassword"><div class="fg"><label class="f full">Mật khẩu hiện tại<input name="old" type="password" required autocomplete="current-password"></label><label class="f">Mật khẩu mới (tối thiểu 8 ký tự)<input name="new" type="password" minlength="8" required autocomplete="new-password"></label><label class="f">Nhập lại mật khẩu mới<input name="new2" type="password" minlength="8" required autocomplete="new-password"></label></div>'+mfoot('Đổi mật khẩu')+'</form>'); };
A.close=closeModal;
A.nav=function(){ var a=document.querySelector('.app'); if(a) a.classList.toggle('nav-open'); };
A.fillLogin=function(d){ var f=document.querySelector('form[data-login]'); f.email.value=d.email; f.password.value=(META.demo||{}).password||''; if(f.requestSubmit) f.requestSubmit(); else f.password.focus(); };
A.logout=function(d,e){ e.preventDefault(); http('POST','/api/logout',{}).finally(function(){ ME=null; S=null; render(); }); };
A.pop=function(d){ var el=document.getElementById('pop-'+d.v), was=el.classList.contains('open'); document.querySelectorAll('.pop').forEach(function(p){p.classList.remove('open');}); if(!was) el.classList.add('open'); };
A.setSt=function(d,e){ e.preventDefault(); UI.st=d.v; render(); };
A.setPq=function(d,e){ e.preventDefault(); UI.pq=d.v; render(); };
A.setBlock=function(d,e){ e.preventDefault(); UI.block=d.v; render(); };
A.pickPol=function(d,e){ e.preventDefault(); UI.polId=d.v; render(); };
A.comApprove=function(d){ api('comApprove',{month:UI.month,approve:d.v==='1'}); };
A.rankLock=function(d){ api('rankLock',{month:UI.month,lock:d.v==='1'}); };
A.bonusApprove=function(d){ api('bonusApprove',{id:d.id}); };
A.bonusDel=function(d){ if(confirm('Xóa đợt thưởng này?')) api('bonusDel',{id:d.id}); };
A.penDel=function(d){ if(confirm('Xóa khoản phạt này?')) api('penDel',{id:d.id}); };
A.polClone=function(){ var id=prompt('Tên phiên bản nháp mới','v'+addMonths(UI.month+'-01',1).slice(0,7).replace('-','.')); if(id) api('polClone',{fromId:UI.polId,id:id}); };
A.polActivate=function(){ var from=prompt('Áp dụng từ kỳ (YYYY-MM)', addMonths(UI.month+'-01',1).slice(0,7)); if(from) api('polActivate',{polId:UI.polId,from:from}); };
A.polDel=function(){ if(confirm('Xóa bản nháp?')) api('polDel',{polId:UI.polId}).then(function(ok){ if(ok){ UI.polId=null; render(); } }); };
A.userToggle=function(d){ api('userToggle',{id:d.id}); };
A.roleAdd=function(){ var n=prompt('Tên vai trò mới (VD: Trưởng chi nhánh)'); if(n) api('roleAdd',{name:n}); };
A.csv=function(){ var pr=payroll(S,UI.month), lines=[['Nhân sự','Khối','Hạng','P1','P2','Căn cứ P2','P3','Phạt','BH NLĐ','Thuế TNCN','Thực nhận']];
  pr.rows.forEach(function(r){ lines.push([r.emp.name,BLOCKS[r.emp.block],r.rank,r.p1,r.p2,r.note,r.p3,r.pen,r.bh,r.tax,r.net]); });
  download('bang-luong-'+UI.month+'.csv','﻿'+lines.map(function(l){return l.map(function(v){return '"'+String(v).replace(/"/g,'""')+'"';}).join(',');}).join('\r\n'),'text/csv');
  http('POST','/api/action',{type:'exportLog',payload:{month:UI.month}}).catch(function(){}); };
A.exportJson=function(){ location.href='/api/export'; };
A.reset=function(){ if(confirm('Thay toàn bộ dữ liệu nghiệp vụ bằng dữ liệu mẫu? (Tài khoản và phân quyền giữ nguyên)')) api('dataReset',{}); };
function download(name, text, type){ var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type:type})); a.download=name; document.body.appendChild(a); a.click(); a.remove(); }

/* ---- sự kiện ---- */
document.addEventListener('click',function(e){
  var bt=e.target.closest('.btn,.flow,.acc button');
  if(bt){ var rc=bt.getBoundingClientRect(), d=Math.max(rc.width,rc.height), rp=document.createElement('span'); rp.className='rp'; rp.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-rc.left-d/2)+'px;top:'+(e.clientY-rc.top-d/2)+'px'; if(bt.classList.contains('btn')){ bt.appendChild(rp); setTimeout(function(){rp.remove();},600); } }
  var a=e.target.closest('[data-act]'); if(a&&A[a.dataset.act]){ if(a.tagName==='A'&&a.getAttribute('href')==='#') e.preventDefault(); A[a.dataset.act](a.dataset,e); }
  if(!e.target.closest('.pop,[data-act=pop]')) document.querySelectorAll('.pop.open').forEach(function(p){p.classList.remove('open');});
  if(e.target.id==='modal') closeModal(); });
document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeModal(); if(e.key==='Enter' && e.target.id==='gsearch'){ UI.q=e.target.value; UI.debt=false; UI.st=''; if(location.hash!=='#/hocvien') location.hash='#/hocvien'; else render(); } });
document.addEventListener('submit',function(e){ var f=e.target; e.preventDefault();
  if(f.hasAttribute('data-login')){ var btn=f.querySelector('button'); btn.disabled=true;
    http('POST','/api/login',{email:f.email.value,password:f.password.value}).then(loadState).then(function(){ var fa=firstAllowed(); location.hash='#/'+(can('dash.view')?'':(fa||'')); render(); if(ME&&ME.mustChangePassword) A.pwForm({}, {preventDefault:function(){}}); })
      .catch(function(err){ toast(err.message,true); btn.disabled=false; }); return; }
  if(!f.dataset.form) return;
  var o={}; new FormData(f).forEach(function(v,k){o[k]=v;}); f.querySelectorAll('input[type=checkbox][name]').forEach(function(c){o[c.name]=c.checked;});
  var b=f.querySelector('button.p'); if(b){ b.disabled=true; b.classList.add('busy'); }
  api(f.dataset.form,o).then(function(ok){ if(ok) closeModal(); else if(b){ b.disabled=false; b.classList.remove('busy'); } }); });
document.addEventListener('change',function(e){ var t=e.target;
  if(t.dataset.ui){ UI[t.dataset.ui]= t.type==='checkbox'?t.checked:t.value; render(); return; }
  if(t.dataset.rk){ api('rankSet',{month:UI.month,empId:t.dataset.id,field:t.dataset.rk,value:t.value}); return; }
  if(t.dataset.pol){ api('polSet',{polId:UI.polId,block:UI.block,field:t.dataset.pol,key:t.dataset.k,index:t.dataset.i,value:t.value}); return; }
  if(t.dataset.perm){ api('rolePerm',{role:t.dataset.role,perm:t.dataset.perm,on:t.checked}); return; }
  if(t.dataset.actChange==='importJson' && t.files[0]){ var rd=new FileReader(); rd.onload=function(){ var d; try{ d=JSON.parse(rd.result); }catch(x){ toast('File không phải JSON hợp lệ',true); return; } api('dataImport',{data:d}); }; rd.readAsText(t.files[0]); }
});
document.addEventListener('input',function(e){ if(e.target.dataset.ui==='q'){ UI.q=e.target.value; clearTimeout(window._qt); window._qt=setTimeout(function(){ render(); var i=document.querySelector('[data-ui=q]'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length);} },300); } });

function applyBrand(){ document.documentElement.style.setProperty('--brand', (S&&S.settings.brand)||'#0E7C66'); }
function render(){
  var root=document.getElementById('root');
  if(!ME||!S){ root.innerHTML=renderLogin(); return; }
  var parts=(location.hash.replace(/^#\/?/,'')||'').split('/'), r=parts[0]||'';
  if(!P[r]) r='';
  if(r==='' && !can('dash.view')){ var fa=firstAllowed(); if(fa){ location.hash='#/'+fa; return; } }
  var changed=render._r!==location.hash; render._r=location.hash;
  root.innerHTML=renderShell(r==='hv'?'hocvien':r);
  if(changed) document.getElementById('main').classList.add('enter');
  document.getElementById('main').innerHTML = can(ROUTE_PERM[r]||'dash.view') ? P[r](parts[1]) : deny();
  if(ME.mustChangePassword) document.getElementById('main').insertAdjacentHTML('afterbegin', note('w','Bạn đang dùng mật khẩu do Quản trị viên cấp. <a href="#" data-act="pwForm"><b>Đổi mật khẩu ngay</b></a>.','lock'));
}
window.addEventListener('hashchange',function(){ render(); window.scrollTo(0,0); });
(function(){ var im=new Image(); im.onload=function(){ LOGO_OK=true; }; im.onerror=function(){ LOGO_OK=false; render(); }; im.src=LOGO; })();
http('GET','/api/meta').then(function(m){ META=m; }).catch(function(){}).then(loadState).then(render);
