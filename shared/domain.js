/* Logic nghiệp vụ dùng chung cho server (Node) và trình duyệt.
   KHÔNG truy cập DOM / localStorage ở đây. */
/* ====================== DỮ LIỆU & LOGIC (thuần, không phụ thuộc giao diện) ====================== */
var BLOCKS = {kd:'Kinh doanh', dt:'Đào tạo', tg:'Trợ giảng', mkt:'PR – Marketing', bo:'BO / Vận hành & hỗ trợ'};
var STATUSES = ['Đã đặt cọc','Đang học','Bảo lưu','Thôi học','Chấm dứt HĐ','Hoàn thành'];
var PLANS = {full:{name:'Thu 1 lần',parts:[[100,0]]}, d2:{name:'2 đợt 50 – 50% (cách 2 tháng)',parts:[[50,0],[50,2]]}, d3:{name:'3 đợt 30 – 30 – 40% (hằng tháng)',parts:[[30,0],[30,1],[40,2]]}};
/* Trạng thái được phép chuyển sang (đã đặt cọc → đang học → bảo lưu / thôi học / hoàn thành; thôi học có thể quay lại học) */
var TRANSITIONS = {'Đã đặt cọc':['Đang học','Thôi học','Chấm dứt HĐ'], 'Đang học':['Bảo lưu','Thôi học','Chấm dứt HĐ','Hoàn thành'], 'Bảo lưu':['Đang học','Thôi học','Chấm dứt HĐ'], 'Chấm dứt HĐ':[], 'Thôi học':['Đang học'], 'Hoàn thành':[]};
/* Chấm dứt hợp đồng đào tạo: thanh lý có quyết toán – học viên chịu phần học phí theo thời gian đã học (+ phí phạt nếu có);
   đã đóng nhiều hơn thì phải hoàn, ít hơn thì còn phải thu. Khác "Thôi học" (phần chưa đóng bỏ qua, không quyết toán). */
var TERM_REASONS = ['Học viên đơn phương chấm dứt','Vi phạm nội quy / quy chế đào tạo','Không đóng học phí quá hạn','Thỏa thuận hai bên','Chuyển sang chương trình / đơn vị khác','Khác'];
var TERM_BY = ['Học viên','Trung tâm','Hai bên'];
var QUIT_REASONS = ['Khó khăn tài chính','Không theo kịp chương trình','Bận công việc / chuyển chỗ ở','Sức khỏe / gia đình','Không hài lòng chất lượng','Khác'];
/* Hệ đào tạo: Dài hạn = chương trình đại học liên kết PTIT (thu theo học kỳ); Ngắn hạn = các khóa chứng chỉ (theo rikkei.edu.vn, 12/2026) */
var HE = {dh:'Hệ dài hạn', nh:'Hệ ngắn hạn'};
var HE_DESC = {dh:'Chương trình đại học liên kết PTIT x Rikkeisoft, bằng do PTIT cấp, học phí thu theo học kỳ', nh:'Khóa chứng chỉ nghề, vài tháng đến khoảng 1 năm, học phí thu theo khóa'};
var PROGRAM_GROUPS = {dh:['Đại học liên kết PTIT'], nh:['Lập trình & công nghệ','Dữ liệu & phân tích','Trí tuệ nhân tạo (AI)','Thị trường Nhật & ngoại ngữ']};
/* months = thời lượng dùng để phân bổ doanh thu (hệ dài hạn: 1 học kỳ); price = học phí 1 khóa / 1 học kỳ. est:true = học phí giả lập (website không công bố). */
var PROGRAMS_SEED = [
  {id:'p5',he:'dh',group:'Đại học liên kết PTIT',partner:'PTIT x Rikkeisoft',name:'Kỹ sư Công nghệ thông tin (PTIT x Rikkeisoft)',type:'Dài hạn',duration:'4,5 năm + 6 tháng thực tập',unit:'học kỳ',months:5,price:32000000,est:true,url:'https://rikkei.edu.vn/ky-su-cong-nghe-thong-tin-ptit-x-rikkeisoft/'},
  {id:'p7',he:'dh',group:'Đại học liên kết PTIT',partner:'PTIT x Rikkeisoft',name:'Cử nhân Quản trị kinh doanh – Kinh doanh số (PTIT x Rikkeisoft)',type:'Dài hạn',duration:'4 năm',unit:'học kỳ',months:5,price:28000000,est:true,url:'https://rikkei.edu.vn/cu-nhan-quan-tri-kinh-doanh-dinh-huong-kinh-doanh-so-ptit-x-rikkeisoft/'},
  {id:'p1',he:'nh',group:'Lập trình & công nghệ',partner:'Rikkei Academy',name:'Java Backend Full-skill',type:'Ngắn hạn',duration:'8,5 tháng + 2 tháng dự án',unit:'khóa',months:10,price:50000000,est:true,url:'https://rikkei.edu.vn/chuong-trinh-dao-tao-java-backend-full-skill/'},
  {id:'p8',he:'nh',group:'Lập trình & công nghệ',partner:'Rikkei Academy',name:'Cyber Security',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:45000000,est:true,url:'https://security.rikkei.edu.vn/'},
  {id:'p9',he:'nh',group:'Lập trình & công nghệ',partner:'HUST x Rikkeisoft',name:'Lập trình nhúng (Embedded System)',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:42000000,est:true,url:'https://rikkei.edu.vn/embedded-system/'},
  {id:'p10',he:'nh',group:'Lập trình & công nghệ',partner:'Rikkei Academy',name:'IT TSUBASA',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:40000000,est:true,url:''},
  {id:'p4',he:'nh',group:'Dữ liệu & phân tích',partner:'HUST x Rikkeisoft',name:'Data Analysis (HUST x Rikkeisoft)',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:40000000,est:true,url:'https://rikkei.edu.vn/chuong-trinh-dao-tao-data-analysis-hust-x-rikkeisoft/'},
  {id:'p11',he:'nh',group:'Dữ liệu & phân tích',partner:'NEU x Rikkeisoft',name:'Business Analyst (NEU x Rikkeisoft)',type:'Ngắn hạn',duration:'khoảng 4 tháng',unit:'khóa',months:4,price:30000000,est:true,url:'https://rikkei.edu.vn/business-analyst/'},
  {id:'p12',he:'nh',group:'Dữ liệu & phân tích',partner:'HUST x Rikkeisoft',name:'AI-Native Data Engineer (HUST x Rikkeisoft)',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:48000000,est:true,url:'https://rikkei.edu.vn/chuong-trinh-dao-tao-ai-native-data-engineer-hust-x-rikkeisoft/'},
  {id:'p6',he:'nh',group:'Trí tuệ nhân tạo (AI)',partner:'Rikkei Academy',name:'AI Builder',type:'Ngắn hạn',duration:'3 tháng',unit:'khóa',months:3,price:28000000,est:true,url:''},
  {id:'p13',he:'nh',group:'Trí tuệ nhân tạo (AI)',partner:'Rikkei Academy',name:'AI Engineer',type:'Ngắn hạn',duration:'khoảng 6 tháng',unit:'khóa',months:6,price:52000000,est:true,url:'https://ai-engineer.rikkei.edu.vn/'},
  {id:'p14',he:'nh',group:'Trí tuệ nhân tạo (AI)',partner:'Rikkei Academy',name:'AI-Driven SDLC – phát triển phần mềm cùng AI Agent',type:'Ngắn hạn',duration:'khoảng 2 tháng',unit:'khóa',months:2,price:18000000,est:true,url:'https://rikkei.edu.vn/chuong-trinh-dao-tao-ai-driven-sdlc-phat-trien-phan-mem-cung-ai-agent/'},
  {id:'p2',he:'nh',group:'Thị trường Nhật & ngoại ngữ',partner:'Rikkei Academy',name:'BrSE IT',type:'Ngắn hạn',duration:'9 tháng',unit:'khóa',months:9,price:58000000,est:true,url:''},
  {id:'p15',he:'nh',group:'Thị trường Nhật & ngoại ngữ',partner:'Rikkei Academy',name:'BrSE IT (cho người trái ngành)',type:'Ngắn hạn',duration:'khoảng 12 tháng',unit:'khóa',months:12,price:65000000,est:true,url:''},
  {id:'p3',he:'nh',group:'Thị trường Nhật & ngoại ngữ',partner:'Mankai Academy',name:'Luyện thi JLPT N2 (Mankai)',type:'Ngắn hạn',duration:'6 tháng',unit:'khóa',months:6,price:12000000,est:true,url:'https://jlpt12.mankai.edu.vn/'},
  {id:'p16',he:'nh',group:'Thị trường Nhật & ngoại ngữ',partner:'Mankai Academy',name:'IT Talk – tiếng Nhật giao tiếp ngành IT (Mankai)',type:'Ngắn hạn',duration:'khoảng 3 tháng',unit:'khóa',months:3,price:9000000,est:true,url:'https://mankai.edu.vn/it-talk/'},
  {id:'p17',he:'nh',group:'Thị trường Nhật & ngoại ngữ',partner:'Xueba',name:'Tiếng Trung thực chiến (Xueba)',type:'Ngắn hạn',duration:'khoảng 3 tháng',unit:'khóa',months:3,price:8000000,est:true,url:'https://xueba.edu.vn/'}
];
function programHe(p){ return p && (p.he || (p.type==='Dài hạn'?'dh':'nh')); }
/* Danh mục hệ đào tạo – là CẤU HÌNH của từng đơn vị (S.heSystems), thêm / sửa / ẩn được. HE_SEED là mặc định cho Rikkei Education. */
var HE_SEED = [
  {id:'dh', name:'Hệ dài hạn', short:'Dài hạn', unit:'học kỳ', desc:HE_DESC.dh, groups:PROGRAM_GROUPS.dh.slice(), active:true},
  {id:'nh', name:'Hệ ngắn hạn', short:'Ngắn hạn', unit:'khóa', desc:HE_DESC.nh, groups:PROGRAM_GROUPS.nh.slice(), active:true}];
function heList(S, all){ var L=(S && S.heSystems && S.heSystems.length) ? S.heSystems : HE_SEED; return all ? L : L.filter(function(h){ return h.active!==false; }); }
function heOf(S, id){ return heList(S,true).find(function(h){ return h.id===id; }) || {id:id, name:id||'Chưa phân hệ', short:id||'?', unit:'khóa', desc:'', groups:[], active:true}; }
/* Hệ của một lớp (qua chương trình) */
function classHe(S, c){ var p=c && S.programs.find(function(x){ return x.id===c.programId; }); return programHe(p); }
/* Chuẩn hóa dữ liệu cũ: thêm danh mục hệ, nguồn kết nối mẫu. Gọi được nhiều lần. */
function ensureCatalog(S){
  var changed=false;
  if(!S.heSystems || !S.heSystems.length){ S.heSystems = HE_SEED.map(function(h){ return Object.assign({}, h, {groups:h.groups.slice()}); }); changed=true; }
  if(!S.integrations){ S.integrations = {sources: INT_SOURCES_SEED.map(function(x){ return JSON.parse(JSON.stringify(x)); }), runs:[]}; changed=true; }
  S.students.forEach(function(s){ if(!s.ext){ s.ext={}; changed=true; } });
  return changed;
}

/* ====================== KẾT NỐI DỮ LIỆU HỌC VIÊN TỪ HỆ THỐNG KHÁC ======================
   Nguồn: LMS Moodle (Web service REST), Lark Base (Bitable Open API), file Excel / CSV (dán hoặc tải lên).
   Mọi nguồn đều đi qua 1 đường: dòng thô → ghép cột (map) → dòng chuẩn → so khớp học viên hiện có → người dùng duyệt → nhập. */
var INT_FIELDS = [
  ['name','Họ tên',true],['email','Email'],['phone','Số điện thoại'],['extId','Mã ở hệ thống nguồn'],
  ['classCode','Mã lớp'],['dob','Ngày sinh'],['lmsLast','Lần cuối vào LMS'],['lmsProgress','Tiến độ học (%)'],['note','Ghi chú']];
var INT_KINDS = {
  moodle:{name:'LMS Moodle', desc:'Lấy học viên đã ghi danh vào các khóa trên Moodle qua Web service (token), kèm lần cuối truy cập để cảnh báo học viên bỏ học.',
    map:{name:'fullname', email:'email', phone:'phone1', extId:'id', classCode:'course', lmsLast:'lastaccess', lmsProgress:'progress'}},
  lark:{name:'Lark Base', desc:'Đọc bảng học viên trên Lark Base (Bitable) qua ứng dụng nội bộ Lark (App ID / App Secret).',
    map:{name:'Họ tên', email:'Email', phone:'Số điện thoại', extId:'record_id', classCode:'Lớp', dob:'Ngày sinh', note:'Ghi chú'}},
  csv:{name:'File Excel / CSV', desc:'Dán bảng copy từ Excel, Google Sheets, Lark Base hoặc tải file .csv.', map:{}}};
var INT_SOURCES_SEED = [
  {id:'src1', kind:'moodle', name:'Moodle – lms.rikkei.edu.vn (mẫu)', demo:true, cfg:{url:'https://lms.rikkei.edu.vn', courses:'12, 15', token:''}, map:INT_KINDS.moodle.map, active:true},
  {id:'src2', kind:'lark', name:'Lark Base – Bảng tuyển sinh (mẫu)', demo:true, cfg:{domain:'open.larksuite.com', appId:'', appSecret:'', appToken:'', tableId:''}, map:INT_KINDS.lark.map, active:true}];
/* Đoán cột từ tiêu đề (file CSV / bảng dán) */
var INT_GUESS = {name:/^(h[oọ]( và)? t[eê]n|t[eê]n h[oọ]c vi[eê]n|full ?name|name|t[eê]n)$/i, email:/^e-?mail/i, phone:/(s[oố] )?đi[eệ]n tho[aạ]i|sđt|sdt|phone|mobile/i,
  extId:/^(m[aã] (h[oọ]c vi[eê]n|hv)|student ?id|id|m[aã])$/i, classCode:/^(m[aã] )?l[oớ]p|class|course|kh[oó]a/i, dob:/ng[aà]y sinh|dob|birth/i, lmsLast:/truy c[aậ]p|last ?access/i, lmsProgress:/ti[eế]n đ[oộ]|progress/i, note:/ghi ch[uú]|note/i};
function guessMap(headers){ var m={}; INT_FIELDS.forEach(function(f){ var h=headers.find(function(x){ return INT_GUESS[f[0]] && INT_GUESS[f[0]].test(String(x).trim()); }); if(h!==undefined) m[f[0]]=h; }); return m; }
/* Tách CSV / TSV (dán từ Excel là TSV). Hỗ trợ ngoặc kép, dấu phân cách , ; hoặc tab. */
function parseTable(text){
  text=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'); var first=text.split('\n')[0]||'';
  var sep = first.indexOf('\t')>=0 ? '\t' : (first.split(';').length>first.split(',').length ? ';' : ',');
  var rows=[], row=[], cell='', q=false;
  for(var i=0;i<text.length;i++){ var ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){ cell+='"'; i++; } else q=false; } else cell+=ch; continue; }
    if(ch==='"' && cell==='') q=true; else if(ch===sep){ row.push(cell); cell=''; } else if(ch==='\n'){ row.push(cell); rows.push(row); row=[]; cell=''; } else cell+=ch; }
  if(cell!=='' || row.length){ row.push(cell); rows.push(row); }
  rows=rows.filter(function(r){ return r.some(function(c){ return String(c).trim()!==''; }); });
  if(!rows.length) return {headers:[], rows:[]};
  var headers=rows[0].map(function(h,i){ return String(h).trim()||('Cột '+(i+1)); });
  return {headers:headers, rows:rows.slice(1).map(function(r){ var o={}; headers.forEach(function(h,i){ o[h]=r[i]!==undefined?String(r[i]).trim():''; }); return o; })};
}
/* Giá trị ô Lark có thể là chuỗi, số, mảng [{text}], {text}, số điện thoại, ngày (ms) */
function flatVal(v){ if(v===null||v===undefined) return ''; if(Array.isArray(v)) return v.map(flatVal).filter(Boolean).join(', '); if(typeof v==='object') return flatVal(v.text!==undefined?v.text:v.name!==undefined?v.name:v.value!==undefined?v.value:v.link||''); return String(v).trim(); }
function normPhone(p){ var d=String(p||'').replace(/[^\d+]/g,''); if(/^\+?84/.test(d)) d='0'+d.replace(/^\+?84/,''); return d.replace(/\D/g,''); }
function normDate(v, field){ if(v==='') return ''; var n=Number(v);
  if(/^\d{9,13}$/.test(String(v))){ var ms = n>1e11 ? n : n*1000; return n===0 ? '' : new Date(ms).toISOString().slice(0,10); }
  var m=String(v).match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/); if(m) return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);
  m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
/* Dòng thô → dòng chuẩn theo bảng ghép cột */
function normalizeRows(map, raw){
  return (raw||[]).map(function(r, i){
    var o={_i:i}; INT_FIELDS.forEach(function(f){ var k=map[f[0]]; o[f[0]] = k ? flatVal(r[k]) : ''; });
    o.name=o.name.replace(/\s+/g,' '); o.email=o.email.toLowerCase(); o.phone=normPhone(o.phone); o.dob=normDate(o.dob); o.lmsLast=normDate(o.lmsLast);
    var pg=parseFloat(String(o.lmsProgress).replace('%','').replace(',','.')); o.lmsProgress = isFinite(pg) ? Math.max(0,Math.min(100,Math.round(pg))) : '';
    return o; });
}
function findStudent(S, srcId, r){
  if(r.extId){ var a=S.students.find(function(s){ return s.ext && s.ext[srcId]===String(r.extId); }); if(a) return {s:a, by:'mã nguồn'}; }
  if(r.email){ var b=S.students.find(function(s){ return (s.email||'').toLowerCase()===r.email; }); if(b) return {s:b, by:'email'}; }
  if(r.phone && r.phone.length>=9){ var c=S.students.find(function(s){ return normPhone(s.phone)===r.phone; }); if(c) return {s:c, by:'SĐT'}; }
  return null;
}
/* Kế hoạch nhập: mỗi dòng → new / update / same / error; không ghi đè họ tên đã có, chỉ bổ sung trường trống + cập nhật số liệu LMS */
function importPlan(S, srcId, rows){
  var seen={};
  return rows.map(function(r){
    var key=r.email||r.phone||r.extId, out={r:r, act:'new', diff:[], by:'', sid:'', cls:''};
    if(!r.name && !(r.email||r.phone||r.extId)){ out.act='error'; out.err='Dòng trống'; return out; }
    if(r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)){ out.act='error'; out.err='Email sai định dạng'; return out; }
    if(key && seen[key]){ out.act='error'; out.err='Trùng với dòng '+(seen[key])+' trong file'; return out; } if(key) seen[key]=r._i+1;
    var c = r.classCode && S.classes.find(function(x){ return x.code.toUpperCase()===String(r.classCode).toUpperCase(); }); if(c) out.cls=c.id;
    var f=findStudent(S, srcId, r);
    if(!f){ if(!r.name){ out.act='error'; out.err='Thiếu họ tên'; } return out; }
    out.sid=f.s.id; out.by=f.by; out.act='update';
    if(r.email && !f.s.email) out.diff.push('email'); if(r.phone && !f.s.phone) out.diff.push('SĐT'); if(r.dob && !f.s.dob) out.diff.push('ngày sinh');
    if(r.extId && !(f.s.ext && f.s.ext[srcId])) out.diff.push('liên kết nguồn');
    var L=(f.s.lms||{});
    if(r.lmsLast && r.lmsLast!==L.last) out.diff.push('lần cuối vào LMS'); if(r.lmsProgress!=='' && r.lmsProgress!==L.progress) out.diff.push('tiến độ');
    if(!out.diff.length) out.act='same';
    return out; });
}
/* Học viên có dữ liệu LMS nhưng lâu không vào học (nguy cơ bỏ học) */
function lmsInactive(S, today, days){
  return S.students.filter(function(s){ return s.lms && s.lms.last && daysBetween(s.lms.last, today)>=days && S.enrollments.some(function(e){ return e.studentId===s.id && e.status==='Đang học'; }); })
    .map(function(s){ return {s:s, days:daysBetween(s.lms.last, today)}; }).sort(function(a,b){ return b.days-a.days; });
}
/* Dữ liệu giả lập cho nguồn mẫu (demo:true) – bản xem thử không gọi được hệ thống ngoài. Lấy vài học viên có thật để minh họa so khớp + vài người mới. */
function demoPull(S, src, today){
  today=today||new Date().toISOString().slice(0,10);
  var act=S.enrollments.filter(function(e){ return e.status==='Đang học'; }).slice(0,6), raw=[];
  var lastTs=function(d){ return Math.floor(new Date(addDaysISO(today,-d)+'T09:00:00Z').getTime()/1000); };
  if(src.kind==='moodle'){
    act.forEach(function(e,i){ var s=S.students.find(function(x){return x.id===e.studentId;}), c=S.classes.find(function(x){return x.id===e.classId;});
      raw.push({id:String(2000+i), fullname:s.name, email:slugMail(s.name), phone1:s.phone, course:c.code, lastaccess:lastTs([1,3,22,0,30,2][i]||5), progress:[68,45,12,80,8,55][i]||40}); });
    raw.push({id:'2101', fullname:'Trịnh Gia Huy', email:'huy.tg@gmail.com', phone1:'0903 456 112', course:(S.classes[0]||{}).code||'', lastaccess:lastTs(0), progress:5});
    raw.push({id:'2102', fullname:'Lê Ngọc Ánh', email:'anh.ln@gmail.com', phone1:'0917 220 845', course:(S.classes[1]||{}).code||'', lastaccess:lastTs(2), progress:9});
  } else {
    act.slice(0,3).forEach(function(e,i){ var s=S.students.find(function(x){return x.id===e.studentId;}), c=S.classes.find(function(x){return x.id===e.classId;});
      raw.push({record_id:'rec'+(i+11), 'Họ tên':s.name, 'Email':[{text:slugMail(s.name),type:'text'}], 'Số điện thoại':s.phone, 'Lớp':c.code, 'Ngày sinh':Date.UTC(2003,i,15), 'Ghi chú':'Đã ghi danh'}); });
    raw.push({record_id:'rec21', 'Họ tên':'Phan Minh Khôi', 'Email':[{text:'khoi.pm@gmail.com',type:'text'}], 'Số điện thoại':'+84 912 004 771', 'Lớp':'', 'Ngày sinh':Date.UTC(2004,4,2), 'Ghi chú':'Lead từ hội thảo AI, hẹn tư vấn'});
    raw.push({record_id:'rec22', 'Họ tên':'Đặng Thảo Vy', 'Email':[{text:'vy.dt@gmail.com',type:'text'}], 'Số điện thoại':'0988 113 650', 'Lớp':'', 'Ngày sinh':Date.UTC(2002,10,21), 'Ghi chú':'Quan tâm hệ dài hạn PTIT'});
    raw.push({record_id:'rec23', 'Họ tên':'', 'Email':[{text:'sai-email',type:'text'}], 'Số điện thoại':'', 'Lớp':'', 'Ngày sinh':'', 'Ghi chú':'Dòng lỗi để minh họa'});
  }
  return raw;
}
function slugMail(name){ var t=String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().split(/\s+/); return (t[t.length-1]+'.'+t.slice(0,-1).map(function(w){return w[0];}).join(''))+'@gmail.com'; }
var BONUS_TYPES = ['Lương vượt KPI / TOP xuất sắc','Lương thưởng bù cuối năm','Phụ cấp quản lý team / công việc đặc thù'];

/* ----- Phân quyền ----- */
var PERMS = [
  ['Tổng quan',[['dash.view','Xem tổng quan điều hành']]],
  ['Học viên & công nợ',[['hv.view','Xem học viên & công nợ'],['hv.all','Xem học viên của mọi tư vấn viên'],['hv.enroll','Ghi danh học viên'],['hv.receipt','Tạo phiếu thu'],['hv.status','Đổi trạng thái học viên'],['hv.refund','Hoàn học phí'],['ct.edit','Quản lý hệ đào tạo, chương trình, lớp, học phí'],['hv.import','Nhập / đồng bộ học viên từ LMS, Lark Base, Excel']]],
  ['Hoa hồng tư vấn',[['hh.view','Xem hoa hồng'],['hh.all','Xem hoa hồng của mọi người'],['hh.approve','Duyệt hoa hồng']]],
  ['Nhân sự & lương',[['ns.view','Xem hồ sơ nhân sự'],['ns.edit','Thêm / sửa hồ sơ nhân sự'],['ph.view','Xem phân hạng tháng'],['ph.edit','Nhập KPI, điều chỉnh hạng'],['ph.lock','Chốt / mở lại phân hạng'],['bl.view','Xem bảng lương'],['bl.export','Xuất bảng lương'],['p3.view','Xem thưởng P3 & phạt'],['p3.create','Tạo đợt P3, ghi phạt'],['p3.approve','Duyệt đợt P3'],['cc.view','Xem cơ chế lương'],['cc.edit','Soạn bản nháp cơ chế lương'],['cc.activate','Duyệt & kích hoạt cơ chế lương']]],
  ['Tài chính – Kế toán',[['kt.view','Xem chứng từ, sổ quỹ, tiền gửi, công nợ'],['kt.voucher','Lập / sửa chứng từ (chưa ghi sổ)'],['kt.post','Ghi sổ / bỏ ghi chứng từ'],['kt.close','Nghiệp vụ cuối kỳ: phân bổ doanh thu, hạch toán lương, kết chuyển lãi lỗ'],['kt.lock','Khóa / mở khóa sổ kỳ kế toán'],['kt.report','Xem sổ sách & báo cáo tài chính'],['kt.catalog','Sửa danh mục kế toán (tài khoản, ngân hàng, nhà cung cấp, khách hàng)']]],
  ['Hành chính',[['hc.view','Xem tài sản, kho, phòng, hợp đồng, mua sắm'],['hc.request','Gửi đề nghị cấp phát, đề xuất mua, báo sự cố, đặt phòng họp'],['hc.asset','Quản lý tài sản, bảo trì, sự cố, kiểm kê'],['hc.stock','Nhập / xuất kho văn phòng phẩm, định mức'],['hc.room','Quản lý phòng & lịch phòng'],['hc.contract','Hợp đồng thuê & dịch vụ, đề nghị thanh toán'],['hc.buy','Xử lý mua sắm: báo giá, đặt hàng, nhận hàng'],['hc.approve1','Duyệt cấp 1 (trưởng bộ phận)'],['hc.approve2','Duyệt cấp 2 (trưởng phòng HCNS)'],['hc.approve3','Duyệt cấp 3 (Ban giám đốc)']]],
  ['Hệ thống',[['sys.settings','Sửa tham số hệ thống'],['sys.users','Quản lý tài khoản & phân quyền'],['sys.data','Xuất / nhập / khôi phục dữ liệu'],['sys.audit','Xem nhật ký hoạt động']]]
];
function allPerms(){ var a=[]; PERMS.forEach(function(g){ g[1].forEach(function(p){ a.push(p[0]); }); }); return a; }
function seedAuth(S){
  S.roles = {
    admin:{name:'Quản trị viên',locked:true,desc:'Toàn quyền, quản lý tài khoản',perms:allPerms()},
    bgd:{name:'Ban giám đốc',desc:'Xem toàn bộ, duyệt hoa hồng, P3, phân hạng, cơ chế lương',perms:['dash.view','hv.view','hv.all','hh.view','hh.all','hh.approve','ns.view','ph.view','ph.lock','bl.view','bl.export','p3.view','p3.approve','cc.view','cc.activate','sys.audit','kt.view','kt.report','hc.view','hc.request','hc.approve3']},
    ktt:{name:'Kế toán trưởng',desc:'Xem toàn bộ các phòng ban; học phí, hoa hồng, ghi sổ, cuối kỳ, khóa sổ kế toán',perms:['ns.view','ph.view','dash.view','hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hv.refund','ct.edit','hh.view','hh.all','hh.approve','bl.view','bl.export','p3.view','cc.view','sys.settings','sys.audit','kt.view','kt.voucher','kt.post','kt.close','kt.lock','kt.report','kt.catalog','hc.view','hc.request','hc.approve1','hv.import']},
    kt:{name:'Kế toán viên',desc:'Ghi danh, thu tiền, lập chứng từ thu chi (chưa ghi sổ)',perms:['hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hh.view','hh.all','kt.view','kt.voucher','kt.report','hc.request','hv.import']},
    hcns:{name:'Trưởng phòng HCNS',desc:'Phòng Hành chính Nhân sự: nhân sự, phân hạng, bảng lương, cơ chế lương, tài sản, kho, phòng, mua sắm',perms:['ns.view','ns.edit','ph.view','ph.edit','ph.lock','bl.view','bl.export','p3.view','p3.create','cc.view','cc.edit','hc.view','hc.request','hc.asset','hc.stock','hc.room','hc.contract','hc.buy','hc.approve1','hc.approve2']},
    cb:{name:'Chuyên viên C&B',desc:'Hồ sơ, KPI, bảng lương (không chốt, không duyệt)',perms:['ns.view','ns.edit','ph.view','ph.edit','bl.view','p3.view','p3.create','cc.view','hc.request']},
    tpkd:{name:'Trưởng phòng Tuyển sinh – Kinh doanh',desc:'Phòng Kinh doanh: học viên, ghi danh, công nợ học phí, hoa hồng tư vấn, KPI khối Kinh doanh',perms:['dash.view','hv.view','hv.all','hv.enroll','hv.status','hv.import','hh.view','hh.all','ph.view','ph.edit','hc.request','hc.approve1']},
    tpdt:{name:'Trưởng phòng Đào tạo',desc:'Phòng Đào tạo: hệ đào tạo, chương trình, lớp, tình trạng học viên, dữ liệu LMS, KPI khối Đào tạo / Trợ giảng',perms:['hv.view','hv.all','hv.status','ct.edit','hv.import','ph.view','ph.edit','hc.request','hc.approve1']},
    tk:{name:'Trưởng bộ phận khác',desc:'Marketing, bộ phận khác: nhập KPI, điều chỉnh hạng khối mình; duyệt đề nghị cấp phát, đề xuất mua cấp 1',perms:['ph.view','ph.edit','hc.request','hc.approve1']},
    hc:{name:'Chuyên viên hành chính',desc:'Tài sản, kho văn phòng phẩm, phòng học, hợp đồng dịch vụ, mua sắm',perms:['hc.view','hc.request','hc.asset','hc.stock','hc.room','hc.contract','hc.buy']},
    tvv:{name:'Tư vấn viên',desc:'Chỉ học viên mình tư vấn: ghi danh, xem công nợ, hoa hồng của mình',perms:['hv.view','hv.enroll','hh.view','hc.request']}
  };
  S.users = [
    {id:'u1',name:'Quản trị hệ thống',email:'admin@rikkei.edu.vn',roles:['admin'],empId:'',active:true},
    {id:'u2',name:'Ban Giám đốc',email:'bgd@rikkei.edu.vn',roles:['bgd'],empId:'',active:true},
    {id:'u3',name:'Nguyễn Văn Long',email:'long.nv@rikkei.edu.vn',roles:['ktt'],empId:'e11',active:true},
    {id:'u4',name:'Kim Oanh',email:'oanh.k@rikkei.edu.vn',roles:['kt'],empId:'',active:true},
    {id:'u5',name:'Đỗ Thu Hà',email:'ha.dt@rikkei.edu.vn',roles:['hcns'],empId:'e12',active:true},
    {id:'u6',name:'Trần Quốc Bảo',email:'bao.tq@rikkei.edu.vn',roles:['tvv','tpkd'],empId:'e1',blockScope:'kd',active:true},
    {id:'u7',name:'Trần Thị Mai',email:'mai.tt@rikkei.edu.vn',roles:['tvv'],empId:'e2',active:true},
    {id:'u8',name:'Nguyễn Thu Trang',email:'trang.nt@rikkei.edu.vn',roles:['tvv'],empId:'e3',active:true},
    {id:'u9',name:'Phạm Thu Hằng',email:'hang.pt@rikkei.edu.vn',roles:['hc'],empId:'',active:true},
    {id:'u10',name:'Phạm Đức Toàn',email:'toan.pd@rikkei.edu.vn',roles:['tpdt'],empId:'e6',blockScope:'dt,tg',active:true}
  ];
  S.audit = [];
  return S;
}
function userPerms(S, u){ var p={}; if(!u) return p; (u.roles||[]).forEach(function(r){ var R=S.roles[r]; if(R) R.perms.forEach(function(k){ p[k]=true; }); }); return p; }
/* v0.10: mỗi trưởng phòng chỉ thấy chức năng phòng mình, kế toán trưởng thấy hết. Nâng cấp dữ liệu cũ một lần. */
function migrateRoles(S){
  S.migr=S.migr||{}; if(S.migr.roles010) return false;
  var fresh=seedAuth({}).roles;
  ['tpkd','tpdt'].forEach(function(r){ if(!S.roles[r]) S.roles[r]=fresh[r]; });
  if(S.roles.tk){ S.roles.tk.name=fresh.tk.name; S.roles.tk.desc=fresh.tk.desc; }
  if(S.roles.hcns){ S.roles.hcns.perms=S.roles.hcns.perms.filter(function(k){ return ['dash.view','hh.view','hh.all'].indexOf(k)<0; }); S.roles.hcns.desc=fresh.hcns.desc; }
  if(S.roles.ktt){ ['ns.view','ph.view'].forEach(function(k){ if(S.roles.ktt.perms.indexOf(k)<0) S.roles.ktt.perms.push(k); }); S.roles.ktt.desc=fresh.ktt.desc; }
  S.users.forEach(function(u){ if(u.email==='bao.tq@rikkei.edu.vn' && u.roles.indexOf('tk')>=0) u.roles=u.roles.map(function(r){ return r==='tk'?'tpkd':r; }); });
  S.migr.roles010=true; return true;
}
/* Phạm vi khối của trưởng bộ phận: 'kd' hoặc nhiều khối 'dt,tg' */
function scopeBlocks(u){ return u && u.blockScope ? String(u.blockScope).split(',').filter(function(k){ return BLOCKS[k]; }) : []; }
var SCOPE_OPTS = [['kd','Kinh doanh'],['dt,tg','Đào tạo + Trợ giảng'],['dt','Đào tạo'],['tg','Trợ giảng'],['mkt','PR – Marketing'],['bo','BO / Vận hành & hỗ trợ']];
function visibleEnrollment(S, u, en){ var p=userPerms(S,u); if(p['hv.all']) return true; return !!u.empId && en.consultants.some(function(c){ return c.empId===u.empId; }); }

function addMonths(d, n){ var y=+d.slice(0,4), m=+d.slice(5,7)-1+n, day=+d.slice(8,10); y+=Math.floor(m/12); m=((m%12)+12)%12; var last=new Date(Date.UTC(y,m+1,0)).getUTCDate(); return y+'-'+String(m+1).padStart(2,'0')+'-'+String(Math.min(day,last)).padStart(2,'0'); }
function daysBetween(a,b){ return Math.round((Date.parse(b)-Date.parse(a))/864e5); }
function prevMonth(m){ return addMonths(m+'-01',-1).slice(0,7); }

function makeInstallments(total, planKey, startDate){
  var parts = PLANS[planKey].parts, out=[], acc=0;
  parts.forEach(function(p,i){ var amt = i===parts.length-1 ? total-acc : Math.round(total*p[0]/100/1000)*1000; acc+=amt; out.push({no:i+1, due:addMonths(startDate,p[1]), amount:amt}); });
  return out;
}

function seed(){
  var S = {
    settings:{commissionRate:4, bhRate:10.5, selfDeduct:15500000, depDeduct:6200000, today:''},
    programs: PROGRAMS_SEED.map(function(p){ return Object.assign({}, p); }),
    classes:[
      {id:'c1',code:'JV2408',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2026-08-05'},
      {id:'c2',code:'JV2412',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2027-01-05'},
      {id:'c3',code:'BR2405',programId:'p2',branch:'TP.HCM – Quận 3',start:'2026-05-10'},
      {id:'c4',code:'JP2412',programId:'p3',branch:'TP.HCM – Bình Thạnh',start:'2026-12-12'},
      {id:'c5',code:'DA2410',programId:'p4',branch:'Hà Nội – Thanh Xuân',start:'2026-10-20'},
      {id:'c6',code:'K2025-HK3',programId:'p5',branch:'Hà Nội – Cầu Giấy',start:'2026-09-01'},
      {id:'c7',code:'AI2407',programId:'p6',branch:'Hà Nội – Thanh Xuân',start:'2026-07-15'},
      {id:'c8',code:'DA2403',programId:'p4',branch:'Hà Nội – Thanh Xuân',start:'2026-03-02'},
      {id:'c9',code:'QTKD-K2025-HK3',programId:'p7',branch:'Hà Nội – Cầu Giấy',start:'2026-09-01'},
      {id:'c10',code:'SEC2410',programId:'p8',branch:'Hà Nội – Thanh Xuân',start:'2026-10-15'},
      {id:'c11',code:'BA2411',programId:'p11',branch:'TP.HCM – Quận 3',start:'2026-11-10'},
      {id:'c12',code:'SDLC2412',programId:'p14',branch:'Hà Nội – Cầu Giấy',start:'2026-12-15'}],
    employees:[
      {id:'e1',name:'Trần Quốc Bảo',block:'kd',dept:'Tuyển sinh',dependents:0,defaultRank:'L2'},
      {id:'e2',name:'Trần Thị Mai',block:'kd',dept:'Tuyển sinh',dependents:0,defaultRank:'L2'},
      {id:'e3',name:'Nguyễn Thu Trang',block:'kd',dept:'Tuyển sinh',dependents:1,defaultRank:'L3'},
      {id:'e4',name:'Vũ Mai Anh',block:'kd',dept:'Tuyển sinh',dependents:0,defaultRank:'L3'},
      {id:'e5',name:'Lê Hoàng Yến',block:'kd',dept:'Tuyển sinh',dependents:0,defaultRank:'L3'},
      {id:'e6',name:'Phạm Đức Toàn',block:'dt',dept:'Đào tạo',dependents:2,defaultRank:'L3'},
      {id:'e7',name:'Hoàng Thị Thu',block:'dt',dept:'Đào tạo',dependents:0,defaultRank:'L2'},
      {id:'e8',name:'Ngô Minh Châu',block:'tg',dept:'Đào tạo',dependents:0,defaultRank:'L2'},
      {id:'e9',name:'Lý Văn Đạt',block:'tg',dept:'Đào tạo',dependents:0,defaultRank:'L3'},
      {id:'e10',name:'Đinh Hồng Nhung',block:'mkt',dept:'Marketing',dependents:0,defaultRank:'L3'},
      {id:'e11',name:'Nguyễn Văn Long',block:'bo',dept:'Kế toán',dependents:1,defaultRank:'L3',boSalary:12000000},
      {id:'e12',name:'Đỗ Thu Hà',block:'bo',dept:'HCNS',dependents:0,defaultRank:'L3',boSalary:10000000}],
    students:[], enrollments:[], receipts:[],
    commissionApprovals:{},
    policies:[{id:'v2025.11',status:'active',from:'2025-11',note:'Theo sơ đồ "Công thức lương thưởng – tạo động lực"',blocks:{
      kd:{ranks:{L1:10000000,L2:9000000,L3:8000000,L4:7000000,L5:6000000},p2:{type:'com'}},
      dt:{ranks:{L1:20000000,L2:18000000,L3:15000000,L4:12000000,L5:10000000},p2:{type:'rate',table:[[0,10],[80,15],[95,20],[105,25],[120,30]]}},
      tg:{ranks:{L1:10000000,L2:9000000,L3:8000000,L4:7000000},p2:{type:'rate',table:[[0,0],[90,5],[110,10]]}},
      mkt:{ranks:{L1:20000000,L2:15000000,L3:12000000,L4:10000000,L5:8000000},p2:{type:'mkt',base:3000000,table:[[0,1.1],[90,1.0],[100.01,0.8]]}},
      bo:{ranks:{},p2:{type:'none'}}}}],
    rankings:{}, bonuses:[], penalties:[]
  };
  var n=0;
  function enroll(name, phone, classId, disc, plan, cons, status, created, pays, ext){
    n++; var sid='s'+n, c=S.classes.find(function(x){return x.id===classId;}), p=S.programs.find(function(x){return x.id===c.programId;});
    S.students.push({id:sid,code:'HV'+String(900+n).padStart(5,'0'),name:name,phone:phone,email:'',source:'Facebook'});
    var payable=Math.round(p.price*(1-disc/100)), eid='en'+n;
    S.enrollments.push({id:eid,studentId:sid,classId:classId,listPrice:p.price,discountPct:disc,payable:payable,plan:plan,status:status,consultants:cons,created:created,installments:makeInstallments(payable,plan,c.start),log:[{date:created,text:'Ghi danh, trạng thái: '+status}],hist:[]});
    var en=S.enrollments[S.enrollments.length-1];
    ((ext&&ext.hist)||[]).forEach(function(h){ en.hist.push(h); en.log.push({date:h.date,text:'Trạng thái: '+h.from+' → '+h.to+' · '+h.reason}); });
    if(ext&&ext.reserve) en.reserve=ext.reserve; if(ext&&ext.quit) en.quit=ext.quit;
    (pays||[]).forEach(function(x,i){ S.receipts.push({id:'r'+n+'_'+i,no:'PT-'+String(S.receipts.length+1).padStart(4,'0'),enrollmentId:eid,date:x[0],amount:x[1],method:x[2]||'Chuyển khoản',kind:x[3]||'thu'}); });
  }
  enroll('Phạm Minh Khang','0912345678','c1',10,'d3',[{empId:'e3',pct:70},{empId:'e4',pct:30}],'Đang học','2026-07-20',[['2026-08-03',13500000],['2026-09-04',13500000,'Tiền mặt']]);
  enroll('Đỗ Thị Lan','0987111222','c3',0,'d3',[{empId:'e1',pct:100}],'Đang học','2026-04-25',[['2026-05-08',17400000],['2026-06-20',16100000]]);
  enroll('Bùi Ngọc Ánh','0909555666','c4',0,'d2',[{empId:'e5',pct:100}],'Đã đặt cọc','2026-11-20',[['2026-11-20',2000000,'Tiền mặt']]);
  enroll('Lý Thảo Vy','0938222333','c5',10,'d3',[{empId:'e3',pct:100}],'Đang học','2026-10-10',[['2026-10-18',10800000],['2026-11-19',10800000]]);
  enroll('Trần Gia Bảo','0977333444','c2',10,'d3',[{empId:'e2',pct:100}],'Đã đặt cọc','2026-11-25',[['2026-11-25',5000000]]);
  enroll('Phan Quang Dũng','0966444555','c6',0,'d2',[{empId:'e2',pct:50},{empId:'e1',pct:50}],'Đang học','2026-08-20',[['2026-08-28',16000000],['2026-11-03',16000000]]);
  enroll('Hoàng Gia Huy','0911666777','c5',10,'d3',[{empId:'e1',pct:100}],'Đang học','2026-10-12',[['2026-10-19',10800000]]);
  enroll('Mai Thu Hằng','0922777888','c4',0,'full',[{empId:'e5',pct:100}],'Đã đặt cọc','2026-11-08',[['2026-11-10',12000000]]);
  enroll('Vũ Đức Anh','0933888999','c7',0,'d2',[{empId:'e5',pct:100}],'Đang học','2026-07-01',[['2026-07-10',14000000]]);
  enroll('Ngô Thanh Hương','0944999000','c1',10,'d3',[{empId:'e2',pct:100}],'Đang học','2026-07-25',[['2026-08-02',13500000],['2026-09-05',13500000],['2026-11-12',18000000]]);
  enroll('Đặng Hải Yến','0955000111','c7',0,'d2',[{empId:'e4',pct:100}],'Thôi học','2026-07-05',[['2026-07-12',14000000],['2026-11-15',4200000,'Chuyển khoản','hoan']],
    {hist:[{date:'2026-11-15',from:'Đang học',to:'Thôi học',reason:'Bận công việc / chuyển chỗ ở'}],quit:{date:'2026-11-15',reason:'Bận công việc / chuyển chỗ ở',note:'Chuyển công tác vào TP.HCM'}});
  enroll('Nguyễn Hoàng Nam','0901222333','c8',0,'full',[{empId:'e1',pct:100}],'Hoàn thành','2026-02-10',[['2026-02-12',40000000]],{hist:[{date:'2026-03-02',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-09-03',from:'Đang học',to:'Hoàn thành',reason:'Hoàn thành khóa, đạt chứng chỉ'}]});
  enroll('Lê Phương Thảo','0902333444','c8',10,'d2',[{empId:'e2',pct:100}],'Hoàn thành','2026-02-18',[['2026-02-20',18000000],['2026-04-25',18000000]],{hist:[{date:'2026-03-02',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-09-03',from:'Đang học',to:'Hoàn thành',reason:'Hoàn thành khóa'}]});
  enroll('Trịnh Minh Tuấn','0903444555','c3',0,'d3',[{empId:'e3',pct:100}],'Bảo lưu','2026-04-28',[['2026-05-05',17400000],['2026-06-08',17400000]],
    {hist:[{date:'2026-05-10',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-09-15',from:'Đang học',to:'Bảo lưu',reason:'Đi công tác nước ngoài 4 tháng'}],reserve:{from:'2026-09-15',until:'2027-01-15',reason:'Đi công tác nước ngoài 4 tháng'}});
  enroll('Cao Thùy Linh','0904555666','c1',10,'d3',[{empId:'e2',pct:100}],'Bảo lưu','2026-07-22',[['2026-08-01',13500000]],
    {hist:[{date:'2026-08-05',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-10-20',from:'Đang học',to:'Bảo lưu',reason:'Nghỉ ốm, có giấy viện'}],reserve:{from:'2026-10-20',until:'2026-12-28',reason:'Nghỉ ốm, có giấy viện'}});
  enroll('Đinh Văn Phúc','0905666777','c6',0,'d2',[{empId:'e1',pct:100}],'Thôi học','2026-08-18',[['2026-08-25',16000000]],
    {hist:[{date:'2026-09-01',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-10-06',from:'Đang học',to:'Thôi học',reason:'Khó khăn tài chính'}],quit:{date:'2026-10-06',reason:'Khó khăn tài chính',note:'Không đóng đợt 2, không yêu cầu hoàn phí'}});
  enroll('Hồ Ngọc Mai','0906777888','c3',0,'d3',[{empId:'e4',pct:100}],'Đang học','2026-04-30',[['2026-05-06',17400000]],{hist:[{date:'2026-05-10',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'}]});
  enroll('Kiều Anh Tú','0907888999','c7',0,'full',[{empId:'e5',pct:100}],'Hoàn thành','2026-06-28',[['2026-07-02',28000000]],{hist:[{date:'2026-07-15',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-10-16',from:'Đang học',to:'Hoàn thành',reason:'Hoàn thành khóa'}]});
  enroll('Tạ Quang Vinh','0908999000','c5',0,'d2',[{empId:'e3',pct:100}],'Thôi học','2026-10-08',[['2026-10-15',20000000],['2026-11-28',6000000,'Chuyển khoản','hoan']],
    {hist:[{date:'2026-10-20',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-11-28',from:'Đang học',to:'Thôi học',reason:'Không theo kịp chương trình'}],quit:{date:'2026-11-28',reason:'Không theo kịp chương trình',note:'Hoàn 6 triệu theo chính sách'}});
  enroll('Lương Bảo Châu','0910111222','c9',0,'d2',[{empId:'e1',pct:100}],'Đang học','2026-08-12',[['2026-08-20',14000000],['2026-10-20',14000000]],{hist:[{date:'2026-09-01',from:'Đã đặt cọc',to:'Đang học',reason:'Vào học kỳ 3'}]});
  enroll('Võ Minh Quân','0910222333','c9',10,'full',[{empId:'e2',pct:100}],'Đang học','2026-08-15',[['2026-08-25',25200000]],{hist:[{date:'2026-09-01',from:'Đã đặt cọc',to:'Đang học',reason:'Vào học kỳ 3'}]});
  enroll('Nguyễn Đức Thịnh','0910333444','c10',0,'d3',[{empId:'e3',pct:100}],'Đang học','2026-10-02',[['2026-10-10',13500000],['2026-11-12',13500000]],{hist:[{date:'2026-10-15',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'}]});
  enroll('Phùng Thị Ngân','0910444555','c11',0,'d2',[{empId:'e5',pct:100}],'Đang học','2026-10-25',[['2026-11-02',15000000]],{hist:[{date:'2026-11-10',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'}]});
  enroll('Dương Khánh Linh','0910555666','c12',0,'full',[{empId:'e5',pct:100}],'Đã đặt cọc','2026-11-26',[['2026-11-28',5000000]]);
  S.rankings['2026-11']={locked:false,rows:{e1:{kpi:137},e2:{kpi:106},e3:{kpi:99,final:'L2',reason:'Kèm cặp 2 nhân sự mới'},e4:{kpi:80},e5:{kpi:58},e6:{kpi:98},e7:{kpi:112},e8:{kpi:96},e9:{kpi:85},e10:{kpi:105,cost:92},e11:{},e12:{}}};
  S.rankings['2026-10']={locked:true,rows:{e1:{kpi:104,final:'L2'},e2:{kpi:101,final:'L2'},e3:{kpi:88,final:'L3'},e4:{kpi:84,final:'L3'},e5:{kpi:82,final:'L3'},e6:{kpi:96,final:'L3'},e7:{kpi:101,final:'L2'},e8:{kpi:100,final:'L2'},e9:{kpi:90,final:'L3'},e10:{kpi:95,cost:97,final:'L3'},e11:{final:'L3'},e12:{final:'L3'}}};
  S.commissionApprovals['2026-10']=true;
  S.bonuses.push({id:'b1',name:'TOP xuất sắc tuyển sinh T11',type:BONUS_TYPES[0],month:'2026-11',status:'Đã duyệt',lines:[{empId:'e1',amount:2000000}]});
  S.bonuses.push({id:'b2',name:'Vượt KPI lớp JV2408',type:BONUS_TYPES[0],month:'2026-11',status:'Chờ duyệt',lines:[{empId:'e6',amount:1000000}]});
  S.penalties.push({id:'pn1',empId:'e5',month:'2026-11',amount:200000,reason:'Đi muộn 2 lần'});
  S.settings.brand='#0E7C66';
  seedAuth(S);
  seedHC(S);
  seedAcct(S);
  ensureCatalog(S);
  S.migr={roles010:true};
  return S;
}

/* ----- Học phí & công nợ ----- */
function netPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id;}).reduce(function(a,r){return a+(r.kind==='hoan'?-r.amount:r.amount);},0); }
function grossPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id && r.kind!=='hoan';}).reduce(function(a,r){return a+r.amount;},0); }
function enrollmentState(S, en, today){
  var paid=grossPaid(S,en), net=netPaid(S,en), left=paid, inst=en.installments.map(function(i){ var p=Math.min(i.amount,Math.max(0,left)); left-=p; return {no:i.no,due:i.due,amount:i.amount,paid:p,rest:i.amount-p}; });
  var closed = en.status==='Thôi học' || en.status==='Chấm dứt HĐ'; // Hoàn thành mà chưa đóng đủ vẫn còn nợ
  var term = en.status==='Chấm dứt HĐ' && en.term ? en.term : null;
  var debt = term ? Math.max(0, term.keep-net) : closed ? 0 : Math.max(0, en.payable-paid);
  var refundDue = term ? Math.max(0, net-term.keep) : 0;
  var frozen = en.status==='Bảo lưu';
  var next = closed ? null : inst.find(function(i){return i.rest>0;}) || null;
  var overdueAmt=0, overdueDays=0;
  if(!closed && !frozen){ inst.forEach(function(i){ if(i.rest>0 && i.due<today){ overdueAmt+=i.rest; overdueDays=Math.max(overdueDays, daysBetween(i.due,today)); } }); }
  return {paid:paid, net:net, debt:debt, inst:inst, next:next, overdueAmt:overdueAmt, overdueDays:overdueDays, refunded:paid-net, refundDue:refundDue, term:term};
}
/* Gợi ý quyết toán khi chấm dứt HĐ: học phí tương ứng số ngày đã học (từ khai giảng đến ngày chấm dứt, trừ thời gian bảo lưu) trên thời lượng khóa, làm tròn nghìn */
function termSuggest(S, en, date){
  var c=S.classes.find(function(x){return x.id===en.classId;})||{}, p=S.programs.find(function(x){return x.id===c.programId;})||{months:6};
  var start=c.start||en.created, finish=addMonths(start, p.months||6), off=0;
  statusEvents(en).forEach(function(e,i,a){ if(e.to==='Bảo lưu'){ var back=a.slice(i+1).find(function(x){return x.from==='Bảo lưu';}); off+=Math.max(0, daysBetween(e.date, back?back.date:date)); } });
  var frac = en.status==='Đã đặt cọc' || date<start ? 0 : Math.min(1, Math.max(0, (daysBetween(start,date)-off)/Math.max(1,daysBetween(start,finish))));
  return {frac:frac, studied:Math.round(en.payable*frac/1000)*1000, net:netPaid(S,en)};
}

/* ----- Theo dõi tình hình học viên ----- */
/* Lịch sử chuyển trạng thái có cấu trúc (en.hist); bản ghi cũ không có thì lấy ngày ghi danh làm mốc trạng thái đầu */
function statusEvents(en){
  var h=(en.hist||[]).slice();
  if(!h.length && en.status!=='Đã đặt cọc' && en.status!=='Đang học') h.push({date:en.created,from:'',to:en.status,reason:''});
  return h;
}
function studentStats(S, today, months, filter){
  var by={}, flow={}, reserve=[], quit=[], lost=0;
  STATUSES.forEach(function(x){ by[x]=0; });
  months.forEach(function(m){ flow[m]={'Ghi danh mới':0,'Bảo lưu':0,'Thôi học':0,'Chấm dứt HĐ':0,'Hoàn thành':0}; }); var term=[];
  S.enrollments.forEach(function(en){
    if(filter && !filter(en)) return;
    by[en.status]=(by[en.status]||0)+1;
    var cm=en.created.slice(0,7); if(flow[cm]) flow[cm]['Ghi danh mới']++;
    statusEvents(en).forEach(function(e){ var m=e.date.slice(0,7); if(flow[m] && flow[m][e.to]!==undefined) flow[m][e.to]++; });
    var paid=grossPaid(S,en), net=netPaid(S,en);
    if(en.status==='Bảo lưu'){
      var r=en.reserve||{}, last=null; statusEvents(en).forEach(function(e){ if(e.to==='Bảo lưu') last=e; });
      var from=r.from||(last&&last.date)||en.created, until=r.until||'';
      reserve.push({en:en, from:from, until:until, reason:r.reason||(last&&last.reason)||'', days:daysBetween(from,today), left:until?daysBetween(today,until):null, debt:Math.max(0,en.payable-paid)});
    }
    if(en.status==='Thôi học'){
      var q=en.quit||{}, lq=null; statusEvents(en).forEach(function(e){ if(e.to==='Thôi học') lq=e; });
      var unpaid=Math.max(0,en.payable-paid); lost+=unpaid;
      quit.push({en:en, date:q.date||(lq&&lq.date)||en.created, reason:q.reason||(lq&&lq.reason)||'Khác', note:q.note||'', paid:paid, refunded:paid-net, unpaid:unpaid});
    }
    if(en.status==='Chấm dứt HĐ'){ var t=en.term||{keep:net,penalty:0,reason:'Khác',by:'',date:en.created};
      term.push({en:en, date:t.date, reason:t.reason, by:t.by, note:t.note||'', keep:t.keep, penalty:t.penalty||0, net:net, debt:Math.max(0,t.keep-net), refundDue:Math.max(0,net-t.keep)}); }
  });
  var total=S.enrollments.filter(function(en){return !filter||filter(en);}).length, active=by['Đang học']+by['Đã đặt cọc'];
  var reasons={}; quit.forEach(function(q){ reasons[q.reason]=(reasons[q.reason]||0)+1; });
  reserve.sort(function(a,b){ return (a.left===null?1e9:a.left)-(b.left===null?1e9:b.left); });
  quit.sort(function(a,b){ return a.date<b.date?1:-1; }); term.sort(function(a,b){ return a.date<b.date?1:-1; });
  return {by:by, total:total, active:active, flow:flow, reserve:reserve, quit:quit, term:term, reasons:reasons, lost:lost, termRate: total? by['Chấm dứt HĐ']/total : 0,
    quitRate: total? by['Thôi học']/total : 0, reserveRate: total? by['Bảo lưu']/total : 0};
}
/* Tuổi nợ học phí: chia phần còn phải đóng của từng đợt theo số ngày quá hạn */
var AGING = [['nd','Chưa đến hạn'],['a30','Quá hạn 1–30 ngày'],['a60','31–60 ngày'],['a90','61–90 ngày'],['a90p','Trên 90 ngày'],['bl','Đang bảo lưu (tạm dừng)'],['td','Chấm dứt HĐ – còn phải thu theo thanh lý']];
function receivableAging(S, today, filter){
  var B={}, rows=[]; AGING.forEach(function(a){ B[a[0]]={amt:0,n:0}; });
  S.enrollments.forEach(function(en){
    if(filter && !filter(en)) return; if(en.status==='Thôi học') return;
    var st=enrollmentState(S,en,today), seen={};
    if(en.status==='Chấm dứt HĐ'){ if(st.debt>0){ B.td.amt+=st.debt; B.td.n++; } return; }
    st.inst.forEach(function(i){ if(i.rest<=0) return;
      var k; if(en.status==='Bảo lưu') k='bl'; else if(i.due>=today) k='nd'; else { var d=daysBetween(i.due,today); k=d<=30?'a30':d<=60?'a60':d<=90?'a90':'a90p'; }
      B[k].amt+=i.rest; if(!seen[k]){ B[k].n++; seen[k]=1; }
    });
  });
  return B;
}
function upcomingDue(S, today, days, filter){
  var lim=new Date(today+"T00:00:00Z"); lim.setUTCDate(lim.getUTCDate()+days); var to=lim.toISOString().slice(0,10), out=[];
  S.enrollments.forEach(function(en){
    if(filter && !filter(en)) return; if(en.status==='Thôi học'||en.status==='Bảo lưu'||en.status==='Chấm dứt HĐ') return;
    enrollmentState(S,en,today).inst.forEach(function(i){ if(i.rest>0 && i.due>=today && i.due<=to) out.push({en:en, no:i.no, due:i.due, rest:i.rest}); });
  });
  return out.sort(function(a,b){ return a.due<b.due?-1:1; });
}
/* Công nợ theo nhóm: key(en) trả về [mã, tên] hoặc danh sách [[mã, tên, tỷ lệ]] (chia theo tư vấn viên) */
function debtBy(S, today, key, filter){
  var M={};
  S.enrollments.forEach(function(en){
    if(filter && !filter(en)) return; var st=enrollmentState(S,en,today); if(!st.debt) return;
    var ks=key(en); if(!Array.isArray(ks[0])) ks=[[ks[0],ks[1],100]];
    ks.forEach(function(k){ var r=M[k[0]]||(M[k[0]]={id:k[0],name:k[1],debt:0,od:0,n:0}); r.debt+=Math.round(st.debt*k[2]/100); r.od+=Math.round(st.overdueAmt*k[2]/100); r.n++; });
  });
  return Object.keys(M).map(function(k){return M[k];}).sort(function(a,b){return b.debt-a.debt;});
}

/* ----- Hoa hồng (P2 khối Kinh doanh) ----- */
function commissions(S){
  if(S.comPre) return S.comPre; // bản đã tính sẵn ở máy chủ cho người xem bảng lương mà không được xem học viên
  var out=[], rate=S.settings.commissionRate/100;
  S.receipts.forEach(function(r){
    var en=S.enrollments.find(function(e){return e.id===r.enrollmentId;}); if(!en) return;
    en.consultants.forEach(function(c){
      var amt=Math.round(r.amount*rate*c.pct/100)*(r.kind==='hoan'?-1:1);
      out.push({month:r.date.slice(0,7),date:r.date,empId:c.empId,pct:c.pct,receiptNo:r.no,base:r.kind==='hoan'?-r.amount:r.amount,amount:amt,enrollmentId:en.id,kind:r.kind});
    });
  });
  return out;
}

/* ----- Cơ chế lương & phân hạng ----- */
function policyFor(S, month){
  var act=S.policies.filter(function(p){return p.status==='active' && p.from<=month;}).sort(function(a,b){return a.from<b.from?1:-1;});
  return act[0]||null;
}
function lookup(table, v){ var r=table[0][1]; table.forEach(function(t){ if(v>=t[0]) r=t[1]; }); return r; }
function proposeRank(block, kpi){
  if(block==='bo' || kpi===undefined || kpi===null || kpi==='') return null;
  var k=+kpi;
  if(block==='tg') return k>=120?'L1':k>=100?'L2':k>=80?'L3':'L4';
  return k>=120?'L1':k>=100?'L2':k>=80?'L3':k>=60?'L4':'L5';
}
function rankRow(S, month, emp){
  var rk=S.rankings[month], row=(rk&&rk.rows[emp.id])||{};
  var proposed=proposeRank(emp.block,row.kpi);
  var final=row.final || proposed || emp.defaultRank;
  return {kpi:row.kpi, cost:row.cost, proposed:proposed, final:final, reason:row.reason||'', changed: !!(row.final && proposed && row.final!==proposed)};
}
function pitTax(taxable){
  if(taxable<=0) return 0;
  var br=[[10e6,.05],[30e6,.10],[60e6,.20],[100e6,.30],[Infinity,.35]], tax=0, lo=0;
  br.forEach(function(b){ if(taxable>lo){ tax+=(Math.min(taxable,b[0])-lo)*b[1]; } lo=b[0]; });
  return Math.round(tax);
}
function payroll(S, month, policyOverride){
  var pol=policyOverride||policyFor(S,month), com=commissions(S), approved=!!S.commissionApprovals[month];
  var rows=S.employees.map(function(emp){
    var cfg=pol?pol.blocks[emp.block]:null, rr=rankRow(S,month,emp), p1=0, p2=0, note=[];
    if(!cfg){ note.push('Không có cơ chế hiệu lực'); }
    else{
      p1 = emp.block==='bo' ? (emp.boSalary||0) : (cfg.ranks[rr.final]||0);
      var t=cfg.p2.type;
      if(t==='com'){ var c=com.filter(function(x){return x.month===month && x.empId===emp.id;}).reduce(function(a,x){return a+x.amount;},0); p2=approved?c:0; note.push(approved?'COM':'COM chưa duyệt ('+c.toLocaleString('vi-VN')+')'); }
      else if(t==='rate'){ if(rr.kpi===undefined||rr.kpi===''){note.push('Thiếu KPI');} else { var pct=lookup(cfg.p2.table,+rr.kpi); p2=Math.round(p1*pct/100); note.push(pct+'% · KPI '+rr.kpi+'%'); } }
      else if(t==='mkt'){ if(rr.kpi===undefined||rr.kpi===''){note.push('Thiếu KPI');} else { var f=lookup(cfg.p2.table,+(rr.cost||100)); p2=Math.round(cfg.p2.base*(+rr.kpi)/100*f); note.push('KPI '+rr.kpi+'% · CP '+(rr.cost||100)+'% · ×'+f); } }
    }
    var p3=S.bonuses.filter(function(b){return b.month===month && b.status==='Đã duyệt';}).reduce(function(a,b){return a+b.lines.filter(function(l){return l.empId===emp.id;}).reduce(function(x,l){return x+(+l.amount||0);},0);},0);
    var pen=S.penalties.filter(function(p){return p.month===month && p.empId===emp.id;}).reduce(function(a,p){return a+(+p.amount||0);},0);
    var gross=p1+p2+p3-pen;
    var bh=Math.round(p1*S.settings.bhRate/100);
    var taxable=gross-bh-S.settings.selfDeduct-S.settings.depDeduct*(emp.dependents||0);
    var tax=pitTax(taxable);
    return {emp:emp, rank:emp.block==='bo'?(rr.final+' (kỳ)'):rr.final, p1:p1,p2:p2,p3:p3,pen:pen,gross:gross,bh:bh,tax:tax,net:gross-bh-tax,note:note.join(' · ')};
  });
  var tot=rows.reduce(function(a,r){['p1','p2','p3','pen','gross','bh','tax','net'].forEach(function(k){a[k]=(a[k]||0)+r[k];});return a;},{});
  return {policy:pol, rows:rows, tot:tot, rankingLocked:!!(S.rankings[month]&&S.rankings[month].locked), comApproved:approved};
}
/* ====================== TÀI CHÍNH – KẾ TOÁN (GĐ4) ======================
   Tổ chức theo phân hệ giống MISA AMIS Kế toán: Quỹ, Ngân hàng, Mua hàng, Bán hàng, Tổng hợp, Báo cáo.
   Mọi nghiệp vụ là CHỨNG TỪ; chứng từ có dòng HẠCH TOÁN (TK Nợ, TK Có, số tiền); chỉ chứng từ ĐÃ GHI SỔ mới lên sổ sách.
   Hệ thống tài khoản theo Thông tư 99/2025/TT-BTC (hiệu lực 01/01/2026). */
var ACCOUNTS = [
  ['111','Tiền mặt'],['1111','Tiền Việt Nam','111'],
  ['112','Tiền gửi không kỳ hạn'],['1121','Tiền Việt Nam','112'],
  ['131','Phải thu của khách hàng'],
  ['133','Thuế GTGT được khấu trừ'],['1331','Thuế GTGT được khấu trừ của hàng hóa, dịch vụ','133'],
  ['138','Phải thu khác'],['1381','Tài sản thiếu chờ xử lý','138'],['1388','Phải thu khác','138'],
  ['141','Tạm ứng'],
  ['152','Nguyên liệu, vật liệu'],['153','Công cụ, dụng cụ'],['154','Chi phí sản xuất, kinh doanh dở dang'],
  ['211','Tài sản cố định hữu hình'],['2112','Máy móc, thiết bị','211'],['2114','Thiết bị, dụng cụ quản lý','211'],
  ['214','Hao mòn tài sản cố định'],['2141','Hao mòn TSCĐ hữu hình','214'],
  ['242','Chi phí chờ phân bổ'],
  ['331','Phải trả cho người bán'],
  ['333','Thuế và các khoản phải nộp Nhà nước'],['3331','Thuế GTGT phải nộp','333'],['3334','Thuế thu nhập doanh nghiệp','333'],['3335','Thuế thu nhập cá nhân','333'],['3339','Phí, lệ phí và các khoản phải nộp khác','333'],
  ['334','Phải trả người lao động'],['3341','Phải trả công nhân viên','334'],
  ['338','Phải trả, phải nộp khác'],['3381','Tài sản thừa chờ giải quyết','338'],['3382','Kinh phí công đoàn','338'],['3383','Bảo hiểm xã hội','338'],['3384','Bảo hiểm y tế','338'],['3386','Bảo hiểm thất nghiệp','338'],['3387','Doanh thu chờ phân bổ','338'],['3388','Phải trả, phải nộp khác','338'],
  ['341','Vay và nợ thuê tài chính'],
  ['411','Vốn đầu tư của chủ sở hữu'],['4111','Vốn góp của chủ sở hữu','411'],
  ['421','Lợi nhuận sau thuế chưa phân phối'],['4211','LNST chưa phân phối lũy kế đến cuối năm trước','421'],['4212','LNST chưa phân phối năm nay','421'],
  ['511','Doanh thu bán hàng và cung cấp dịch vụ'],['5113','Doanh thu cung cấp dịch vụ','511'],['5118','Doanh thu khác','511'],
  ['515','Doanh thu hoạt động tài chính'],
  ['521','Các khoản giảm trừ doanh thu'],['5211','Chiết khấu thương mại','521'],['5213','Giảm giá hàng bán','521'],
  ['632','Giá vốn hàng bán'],['635','Chi phí tài chính'],
  ['641','Chi phí bán hàng'],['6411','Chi phí nhân viên','641'],['6413','Chi phí dụng cụ, đồ dùng','641'],['6414','Chi phí khấu hao TSCĐ','641'],['6415','Thuế, phí, lệ phí','641'],['6417','Chi phí dịch vụ mua ngoài','641'],['6418','Chi phí bằng tiền khác','641'],
  ['642','Chi phí quản lý doanh nghiệp'],['6421','Chi phí nhân viên quản lý','642'],['6422','Chi phí vật liệu quản lý','642'],['6423','Chi phí đồ dùng văn phòng','642'],['6424','Chi phí khấu hao TSCĐ','642'],['6425','Thuế, phí và lệ phí','642'],['6427','Chi phí dịch vụ mua ngoài','642'],['6428','Chi phí bằng tiền khác','642'],
  ['711','Thu nhập khác'],['811','Chi phí khác'],
  ['821','Chi phí thuế thu nhập doanh nghiệp'],['8211','Chi phí thuế TNDN hiện hành','821'],
  ['911','Xác định kết quả kinh doanh']
];
/* Loại chứng từ (tên theo MISA). money: tài khoản tiền cố định của chứng từ; side: tiền nằm bên Nợ (thu) hay Có (chi). */
var VTYPES = {
  PT:{name:'Phiếu thu tiền mặt', short:'Thu tiền mặt', mod:'quy', money:'1111', side:'dr'},
  PC:{name:'Phiếu chi tiền mặt', short:'Chi tiền mặt', mod:'quy', money:'1111', side:'cr'},
  NTTK:{name:'Thu tiền gửi', short:'Thu tiền gửi', mod:'nh', money:'1121', side:'dr'},
  UNC:{name:'Chi tiền gửi (Ủy nhiệm chi)', short:'Ủy nhiệm chi', mod:'nh', money:'1121', side:'cr'},
  CTNB:{name:'Chuyển tiền nội bộ', short:'Chuyển tiền nội bộ', mod:'nh'},
  MDV:{name:'Chứng từ mua dịch vụ', short:'Mua dịch vụ', mod:'mb', fixed:'331', side:'cr', vat:'1331'},
  BDV:{name:'Chứng từ bán dịch vụ', short:'Bán dịch vụ', mod:'mb', fixed:'131', side:'dr', vat:'3331'},
  NVK:{name:'Chứng từ nghiệp vụ khác', short:'Nghiệp vụ khác', mod:'th'}
};
/* Lý do thu / chi: chọn lý do thì tự điền tài khoản đối ứng và loại đối tượng (giống MISA). */
var REASONS = {
  PT:[['Thu hoàn ứng','141','nv'],['Rút tiền gửi về nhập quỹ','1121',''],['Thu tiền khách hàng','131','kh'],['Thu khác','711','']],
  PC:[['Trả tiền nhà cung cấp','331','ncc'],['Tạm ứng cho nhân viên','141','nv'],['Trả lương nhân viên','3341','nv'],['Gửi tiền vào ngân hàng','1121',''],['Chi mua văn phòng phẩm','6423',''],['Chi khác','6428','']],
  NTTK:[['Thu tiền khách hàng','131','kh'],['Thu lãi tiền gửi','515',''],['Thu hoàn ứng','141','nv'],['Thu khác','711','']],
  UNC:[['Trả tiền nhà cung cấp','331','ncc'],['Trả lương nhân viên','3341','nv'],['Nộp thuế TNCN','3335',''],['Nộp bảo hiểm xã hội','3383',''],['Phí ngân hàng','6427',''],['Chi khác','6428','']],
  CTNB:[['Chuyển tiền giữa các tài khoản','','']],
  MDV:[['Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)','6427','ncc'],['Mua hàng hóa, vật tư, tài sản (từ Hành chính)','152','ncc']],
  BDV:[['Bán dịch vụ đào tạo doanh nghiệp','5113','kh']],
  NVK:[['Nghiệp vụ khác','','']]
};
var PARTNER_KINDS = {nv:'Nhân viên', ncc:'Nhà cung cấp', kh:'Khách hàng', hv:'Học viên'};
var PARTNER_ACC = {'131':'kh','331':'ncc','141':'nv','334':'nv'}; // tài khoản bắt buộc chọn đối tượng
var COST_ACC = {kd:'6411', mkt:'6411', dt:'154', tg:'154', bo:'6421'}; // chi phí lương theo khối
var BH_RATES = {nld:[['3383',8],['3384',1.5],['3386',1]], dn:[['3383',17.5],['3384',3],['3386',1],['3382',2]]};
var SYS_SOURCES = {misa:'Nhập từ MISA', hocphi:'Học phí', alloc:'Phân bổ doanh thu', payroll:'Hạch toán lương', hc:'Khấu hao, phân bổ CCDC, xuất kho', salarypay:'Trả lương', close:'Kết chuyển lãi lỗ'};

function monthEnd(m){ var y=+m.slice(0,4), mo=+m.slice(5,7); return m+'-'+String(new Date(Date.UTC(y,mo,0)).getUTCDate()).padStart(2,'0'); }
function pad5(n){ return String(n).padStart(5,'0'); }
function acctOf(S, no){ return S.acct ? S.acct.accounts.find(function(a){return a.no===no;}) : null; }
function isLeaf(S, no){ return !!acctOf(S,no) && !S.acct.accounts.some(function(a){return a.parent===no;}); }
function accNature(no){ var c=no[0]; if(/^(131|331|333|421|911)/.test(no)) return 'LT'; if(/^214/.test(no)) return 'C'; if(/^521/.test(no)) return 'D'; return (c==='1'||c==='2'||c==='6'||c==='8')?'D':'C'; }
function partnerReq(no){ for(var k in PARTNER_ACC){ if(no.indexOf(k)===0) return PARTNER_ACC[k]; } return ''; }
function isLocked(S, date){ return !!(S.acct && S.acct.lockedTo && String(date).slice(0,7) <= S.acct.lockedTo); }
function partnerName(S, p){
  if(!p||!p.k) return '';
  var list = p.k==='nv'?S.employees : p.k==='hv'?S.students : p.k==='ncc'?(S.acct?S.acct.suppliers:[]) : p.k==='kh'?(S.acct?S.acct.customers:[]) : [];
  var x=list.find(function(o){return o.id===p.id;}); return x?x.name:'?';
}
function nextNo(S, type){ S.acct.seq[type]=(S.acct.seq[type]||0)+1; return type+pad5(S.acct.seq[type]); }
function voucherTotal(v){ return v.lines.reduce(function(a,l){return a+l.amt;},0); }

/* Chứng từ tự sinh từ phiếu thu / chi hoàn học phí (kế toán không nhập lại): Nợ 111/112 – Có 3387 */
function autoVouchers(S){
  if(!S.acct) return [];
  var bank=(S.acct.banks[0]||{}).id||'', out=[];
  var mf=misaMode(S) ? S.acct.misa.from : '';
  S.receipts.forEach(function(r){
    if(r.date<S.acct.start) return;
    if(mf && r.date>=mf) return; // sổ lấy từ MISA: phiếu thu học phí đã được hạch toán bên MISA
    var en=S.enrollments.find(function(e){return e.id===r.enrollmentId;}); if(!en) return;
    var st=S.students.find(function(x){return x.id===en.studentId;})||{name:'?'}, c=S.classes.find(function(x){return x.id===en.classId;})||{};
    var cash=r.method==='Tiền mặt', refund=r.kind==='hoan', money=cash?'1111':'1121';
    var type=refund?(cash?'PC':'UNC'):(cash?'PT':'NTTK');
    var desc=(refund?'Hoàn học phí ':'Thu học phí ')+st.name+' – lớp '+(c.code||'');
    var l={desc:desc, amt:r.amount, cls:en.classId, en:en.id};
    if(refund){ l.dr='3387'; l.cr=money; if(!cash) l.crB=bank; } else { l.dr=money; l.cr='3387'; if(!cash) l.drB=bank; }
    out.push({id:'auto_'+r.id, type:type, no:r.no, date:r.date, reason:refund?'Hoàn học phí':'Thu học phí', p:{k:'hv',id:st.id}, desc:desc, bank:cash?'':bank, lines:[l], posted:true, source:'hocphi', auto:true});
  });
  return out;
}
function allVouchers(S){
  if(!S.acct) return [];
  return S.acct.vouchers.concat(autoVouchers(S)).sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:(a.no<b.no?-1:a.no>b.no?1:0); });
}

/* ====================== NHẬP SỔ KẾ TOÁN TỪ MISA ======================
   Kế toán vẫn nhập liệu trên MISA; hệ thống nhận file Excel xuất từ MISA (copy dán hoặc lưu CSV):
   - Sổ nhật ký chung / Danh sách chứng từ: Ngày hạch toán, Số chứng từ, Diễn giải, TK Nợ, TK Có, Số tiền, Đối tượng
     (hoặc dạng Tài khoản / TK đối ứng / Phát sinh Nợ / Phát sinh Có – mỗi bút toán 2 dòng, chỉ lấy dòng Nợ).
   - Bảng cân đối tài khoản: Số tài khoản, Dư Nợ đầu kỳ, Dư Có đầu kỳ → số dư đầu kỳ.
   Chế độ "misa": phiếu thu học phí của hệ thống không tự lên sổ nữa (MISA đã hạch toán), chỉ dùng để đối chiếu. */
function misaMode(S){ return !!(S.acct && S.acct.misa && S.acct.misa.mode==='misa' && S.acct.misa.from); }
function parseGrid(text){
  text=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'); var lines=text.split('\n'), probe=lines.slice(0,40).join('\n');
  var sep = probe.indexOf('\t')>=0 ? '\t' : (probe.split(';').length>probe.split(',').length ? ';' : ',');
  var rows=[], row=[], cell='', q=false;
  for(var i=0;i<text.length;i++){ var ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){ cell+='"'; i++; } else q=false; } else cell+=ch; continue; }
    if(ch==='"' && cell==='') q=true; else if(ch===sep){ row.push(cell.trim()); cell=''; } else if(ch==='\n'){ row.push(cell.trim()); rows.push(row); row=[]; cell=''; } else cell+=ch; }
  if(cell!=='' || row.length){ row.push(cell.trim()); rows.push(row); }
  return rows.filter(function(r){ return r.some(function(c){ return c!==''; }); });
}
function parseMoney(v){ var t=String(v==null?'':v).replace(/\s|₫|đ/g,''); if(!t) return 0; var neg=/^\(.*\)$/.test(t)||/^-/.test(t); t=t.replace(/[()\-]/g,'');
  t=t.replace(/[.,]\d{1,2}$/,''); t=t.replace(/[.,]/g,''); var n=parseInt(t,10); return isFinite(n)?(neg?-n:n):0; }
var MISA_COLS = {date:/^ngày hạch toán$|^ngày ht$/i, vdate:/^ngày chứng từ$|^ngày ct$/i, no:/^số chứng từ$|^số ct$|^số hiệu$/i, desc:/^diễn giải$/i,
  dr:/^(tk|tài khoản) nợ$/i, cr:/^(tk|tài khoản) có$/i, amt:/^số tiền$|^số tiền quy đổi$|^thành tiền$/i,
  acc:/^tài khoản$|^số tài khoản$|^tk$/i, contra:/^tk đối ứng$|^tài khoản đối ứng$/i, pdr:/^phát sinh nợ$|^ps nợ$/i, pcr:/^phát sinh có$|^ps có$/i,
  partner:/^(tên )?đối tượng$|^tên đối tượng$|^đối tượng nợ$/i, pcode:/^mã đối tượng$/i, odr:/^dư nợ đầu kỳ$|^số dư đầu kỳ nợ$|^nợ đầu kỳ$/i, ocr:/^dư có đầu kỳ$|^số dư đầu kỳ có$|^có đầu kỳ$/i, bankno:/^tài khoản ngân hàng$|^số tk ngân hàng$/i};
function misaHeader(grid){
  for(var i=0;i<Math.min(grid.length,30);i++){ var row=grid[i], m={};
    row.forEach(function(c,j){ var t=String(c).trim().replace(/\s+/g,' '); Object.keys(MISA_COLS).forEach(function(k){ if(m[k]===undefined && MISA_COLS[k].test(t)) m[k]=j; }); });
    if(m.no!==undefined && (m.dr!==undefined || m.acc!==undefined)) return {i:i, m:m, kind:'journal'};
    if(m.acc!==undefined && (m.odr!==undefined || m.ocr!==undefined)) return {i:i, m:m, kind:'opening'};
  }
  return null;
}
/* Tìm tài khoản trong danh mục: đúng số; không có thì lấy tài khoản chi tiết dài nhất là tiền tố (11211 → 1121); TK tổng hợp có 1 TK con → TK con */
function misaAcc(S, no){ no=String(no||'').replace(/\D/g,''); if(!no) return '';
  if(acctOf(S,no)){ if(isLeaf(S,no)) return no; var kids=S.acct.accounts.filter(function(a){ return a.no.indexOf(no)===0 && a.no!==no && isLeaf(S,a.no); }); return kids.length? kids[0].no : ''; }
  for(var k=no.length-1;k>=3;k--){ var p=no.slice(0,k); if(acctOf(S,p) && isLeaf(S,p)) return p; } return ''; }
function misaVType(no, dr, cr){ var n=String(no).toUpperCase();
  var pre=[['NTTK','NTTK'],['CTNB','CTNB'],['UNC','UNC'],['PT','PT'],['PC','PC'],['BC','NTTK'],['BN','UNC'],['MDV','MDV'],['MH','MDV'],['BDV','BDV'],['BH','BDV']];
  for(var i=0;i<pre.length;i++) if(n.indexOf(pre[i][0])===0 && VTYPES[pre[i][1]]) return pre[i][1];
  if(/^111/.test(dr)) return 'PT'; if(/^111/.test(cr)) return 'PC'; if(/^112/.test(dr)&&/^112/.test(cr)) return 'CTNB'; if(/^112/.test(dr)) return 'NTTK'; if(/^112/.test(cr)) return 'UNC'; return 'NVK'; }
function misaPartner(S, name, code){ var n=String(name||'').trim().toLowerCase(), c=String(code||'').trim(); if(!n && !c) return null;
  var lists=[['ncc',S.acct.suppliers],['kh',S.acct.customers],['nv',S.employees],['hv',S.students]];
  for(var i=0;i<lists.length;i++){ var x=lists[i][1].find(function(o){ return (n && o.name.toLowerCase()===n) || (c && (o.tax===c || o.code===c || o.misa===c)); }); if(x) return {k:lists[i][0], id:x.id}; }
  return null; }
/* Đọc file MISA → kế hoạch nhập (chưa ghi). Trả về {kind, vouchers|opening, errors, rows} */
function misaPlan(S, text){
  var grid=parseGrid(text), h=misaHeader(grid);
  if(!h) return {kind:'', errors:['Không tìm thấy dòng tiêu đề. Cần có cột "Số chứng từ" và "TK Nợ / TK Có" (hoặc "Tài khoản / TK đối ứng / Phát sinh Nợ"), hoặc bảng cân đối có "Số tài khoản / Dư Nợ đầu kỳ / Dư Có đầu kỳ".'], vouchers:[], rows:0};
  var m=h.m, body=grid.slice(h.i+1), errors=[], g=function(r,k){ return m[k]===undefined?'':String(r[m[k]]==null?'':r[m[k]]).trim(); };
  if(h.kind==='opening'){
    var op={}, dr=0, cr=0;
    body.forEach(function(r,ri){ var raw=g(r,'acc'); if(!/^\d{3,}$/.test(raw)) return; var acc=misaAcc(S,raw); var v=parseMoney(g(r,'odr'))-parseMoney(g(r,'ocr')); if(!v) return;
      if(acctOf(S,raw) && !isLeaf(S,raw)) return; // dòng tổng hợp: bỏ, chỉ lấy tài khoản chi tiết
      if(!acc){ errors.push('Dòng '+(h.i+ri+2)+': TK '+raw+' chưa có trong danh mục'); return; }
      op[acc]=(op[acc]||0)+v; if(v>0) dr+=v; else cr-=v; });
    if(dr!==cr) errors.push('Số dư đầu kỳ không cân: Nợ '+dr+' ≠ Có '+cr);
    return {kind:'opening', opening:op, dr:dr, cr:cr, errors:errors, rows:body.length};
  }
  var byNo={}, order=[], skipped=0;
  body.forEach(function(r,ri){
    var line=h.i+ri+2, no=g(r,'no'), date=normDate(g(r,'date')||g(r,'vdate')); if(!no || !date){ skipped++; return; }
    var dr, cr, amt;
    if(m.dr!==undefined){ dr=g(r,'dr'); cr=g(r,'cr'); amt=parseMoney(g(r,'amt')); }
    else { var pd=parseMoney(g(r,'pdr')); if(!pd){ skipped++; return; } dr=g(r,'acc'); cr=g(r,'contra'); amt=pd; } // dạng 2 dòng: chỉ lấy dòng phát sinh Nợ
    if(!amt){ skipped++; return; }
    var D_=misaAcc(S,dr), C_=misaAcc(S,cr);
    if(!D_ || !C_){ errors.push('Dòng '+line+' ('+no+'): TK '+(!D_?dr:cr)+' chưa có trong danh mục'); return; }
    if(amt<0){ var t=D_; D_=C_; C_=t; amt=-amt; }
    var key=no+'|'+date, v=byNo[key];
    if(!v){ v=byNo[key]={no:no, date:date, desc:g(r,'desc'), lines:[], pName:g(r,'partner'), pCode:g(r,'pcode')}; order.push(key); }
    if(!v.pName && g(r,'partner')) v.pName=g(r,'partner');
    v.lines.push({dr:D_, cr:C_, amt:amt, desc:g(r,'desc')||v.desc, pName:g(r,'partner'), pCode:g(r,'pcode')});
  });
  var vouchers=order.map(function(k){ var v=byNo[k]; v.type=misaVType(v.no, v.lines[0].dr, v.lines[0].cr); v.id='misa_'+v.date.replace(/-/g,'')+'_'+v.no.replace(/[^\w]/g,'');
    v.exists=!!S.acct.vouchers.find(function(x){ return x.id===v.id; }); v.locked=isLocked(S,v.date); v.total=v.lines.reduce(function(a,l){return a+l.amt;},0);
    v.p=misaPartner(S, v.pName, v.pCode); return v; });
  return {kind:'journal', vouchers:vouchers, errors:errors, skipped:skipped, rows:body.length,
    from:vouchers.reduce(function(a,v){ return !a||v.date<a?v.date:a; },''), to:vouchers.reduce(function(a,v){ return v.date>a?v.date:a; },'')};
}
/* Đối chiếu học phí: tiền thu trên hệ thống (phiếu thu) với bút toán thu tiền ghi Có 3387 / 131 / 511x trên sổ MISA, theo tháng */
function misaRecon(S, month){
  var from=month+'-01', to=monthEnd(month), sys=[], misa=[];
  S.receipts.forEach(function(r){ if(r.date<from||r.date>to) return; var en=S.enrollments.find(function(e){return e.id===r.enrollmentId;})||{}, st=S.students.find(function(x){return x.id===en.studentId;})||{};
    sys.push({date:r.date, amt:r.kind==='hoan'?-r.amount:r.amount, no:r.no, name:st.name||'', id:r.id}); });
  S.acct.vouchers.forEach(function(v){ if(v.source!=='misa'||!v.posted||v.date<from||v.date>to) return;
    v.lines.forEach(function(l){ var tuition=function(a){ return /^(3387|131|511)/.test(a); };
      if(/^11[12]/.test(l.dr) && tuition(l.cr)) misa.push({date:v.date, amt:l.amt, no:v.no, name:l.pName||v.pName||'', vid:v.id});
      else if(/^11[12]/.test(l.cr) && tuition(l.dr)) misa.push({date:v.date, amt:-l.amt, no:v.no, name:l.pName||v.pName||'', vid:v.id}); }); });
  var used={}, onlySys=[];
  sys.forEach(function(x){ var k=misa.findIndex(function(y,i){ return !used[i] && y.amt===x.amt && Math.abs(daysBetween(x.date,y.date))<=5; }); if(k>=0) used[k]=1; else onlySys.push(x); });
  var onlyMisa=misa.filter(function(y,i){ return !used[i]; });
  var tS=sys.reduce(function(a,x){return a+x.amt;},0), tM=misa.reduce(function(a,x){return a+x.amt;},0);
  return {sys:tS, misa:tM, diff:tS-tM, nSys:sys.length, nMisa:misa.length, onlySys:onlySys, onlyMisa:onlyMisa, ok:!onlySys.length&&!onlyMisa.length};
}
/* File mẫu "Sổ nhật ký chung" giống MISA xuất ra (cho bản xem thử): phiếu thu học phí trong tháng (thiếu 1, thêm 1 để minh họa đối chiếu) + chi phí */
function misaSample(S, month){
  var to=monthEnd(month), rows=[['CÔNG TY CP RIKKEI EDUCATION'],['SỔ NHẬT KÝ CHUNG'],['Từ ngày 01/'+month.slice(5)+'/'+month.slice(0,4)+' đến ngày '+to.slice(8)+'/'+month.slice(5)+'/'+month.slice(0,4)],[],
    ['Ngày hạch toán','Ngày chứng từ','Số chứng từ','Diễn giải','Tài khoản','TK đối ứng','Phát sinh Nợ','Phát sinh Có','Đối tượng']];
  var d=function(x){ return x.slice(8)+'/'+x.slice(5,7)+'/'+x.slice(0,4); }, n=function(v){ return String(v).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }, seq={PT:0,NTTK:0,PC:0,UNC:0,NVK:0};
  var add=function(type,date,desc,dr,cr,amt,who,same){ var no; if(same) no=same; else { seq[type]++; no=type+String(seq[type]).padStart(5,'0'); } rows.push([d(date),d(date),no,desc,dr,cr,n(amt),'0',who||'']); rows.push([d(date),d(date),no,desc,cr,dr,'0',n(amt),who||'']); return no; };
  var rec=S.receipts.filter(function(r){ return r.date>=month+'-01' && r.date<=to; });
  rec.forEach(function(r,i){ if(i===1) return; var en=S.enrollments.find(function(e){return e.id===r.enrollmentId;}), st=S.students.find(function(x){return x.id===en.studentId;}), c=S.classes.find(function(x){return x.id===en.classId;});
    var cash=r.method==='Tiền mặt', refund=r.kind==='hoan', money=cash?'1111':'1121';
    if(refund) add(cash?'PC':'UNC', r.date, 'Hoàn học phí '+st.name+' lớp '+c.code, '3387', money, r.amount, st.name); else add(cash?'PT':'NTTK', r.date, 'Thu học phí '+st.name+' lớp '+c.code, money, '3387', r.amount, st.name); });
  add('NTTK', month+'-08', 'Thu học phí Nguyễn Thị Hảo – nộp hộ, chưa ghi danh trên hệ thống', '1121', '3387', 7500000, 'Nguyễn Thị Hảo');
  var thue=add('UNC', month+'-05', 'Thanh toán tiền thuê văn phòng, phòng học tháng '+(+month.slice(5)), '6427', '1121', 85000000, 'Công ty CP Đầu tư Tòa nhà Đông Đô');
  add('UNC', month+'-05', 'Thuế GTGT tiền thuê tháng '+(+month.slice(5)), '1331', '1121', 8500000, 'Công ty CP Đầu tư Tòa nhà Đông Đô', thue);
  add('UNC', month+'-15', 'Trả tiền dọn vệ sinh tháng '+(+month.slice(5)), '331', '1121', 6600000, 'Công ty TNHH Vệ sinh Công nghiệp Ánh Sao');
  add('PC', month+'-10', 'Chi tiếp khách, nước uống lớp học', '6428', '1111', 3200000, '');
  add('UNC', month+'-12', 'Chạy quảng cáo tuyển sinh Facebook', '6417', '1121', 42000000, 'Công ty TNHH Quảng cáo Trực tuyến Sao Việt');
  add('NVK', to, 'Trích trước chi phí điện nước tháng '+(+month.slice(5)), '6427', '3388', 12600000, '');
  return rows.map(function(r){ return r.join('\t'); }).join('\n');
}

/* Dòng sổ (chỉ chứng từ đã ghi sổ). opt.from/opt.to: ngày; opt.skip(v): bỏ qua chứng từ */
function postedLines(S, opt){
  opt=opt||{}; var out=[];
  allVouchers(S).forEach(function(v){
    if(!v.posted) return; if(opt.from && v.date<opt.from) return; if(opt.to && v.date>opt.to) return; if(opt.skip && opt.skip(v)) return;
    v.lines.forEach(function(l,i){ out.push({v:v, l:l, i:i, date:v.date, p:l.p||v.p}); });
  });
  return out;
}
/* Số dư & phát sinh từng tài khoản chi tiết, cộng dồn lên tài khoản tổng hợp. Số dư: dương = bên Nợ. */
function balances(S, from, to, skip){
  var B={};
  function row(no){ return B[no]||(B[no]={open:0,dr:0,cr:0,close:0}); }
  Object.keys(S.acct.opening||{}).forEach(function(no){ row(no).open+=S.acct.opening[no]; });
  postedLines(S,{to:to, skip:skip}).forEach(function(x){
    var d=row(x.l.dr), c=row(x.l.cr);
    if(x.date<from){ d.open+=x.l.amt; c.open-=x.l.amt; } else { d.dr+=x.l.amt; c.cr+=x.l.amt; }
  });
  Object.keys(B).forEach(function(no){ var b=B[no]; b.close=b.open+b.dr-b.cr; });
  var R={};
  S.acct.accounts.forEach(function(a){ var t={open:0,dr:0,cr:0,close:0};
    Object.keys(B).forEach(function(no){ if(no.indexOf(a.no)===0){ ['open','dr','cr','close'].forEach(function(k){ t[k]+=B[no][k]; }); } });
    R[a.no]=t; });
  return R;
}
function accBalance(S, no, to){ var b=balances(S, '0000-00-00', to)[no]; return b?b.close:0; }
/* Sổ quỹ / sổ tiền gửi / sổ chi tiết tài khoản: liệt kê phát sinh kèm số tồn lũy kế */
function accountBook(S, no, from, to, bank){
  var open=0, rows=[];
  Object.keys(S.acct.opening||{}).forEach(function(k){ if(k.indexOf(no)===0 && !bank) open+=S.acct.opening[k]; });
  if(bank) open+=((S.acct.bankOpening||{})[bank]||0);
  postedLines(S,{to:to}).forEach(function(x){
    var l=x.l, isD=l.dr.indexOf(no)===0 && (!bank||l.drB===bank), isC=l.cr.indexOf(no)===0 && (!bank||l.crB===bank);
    if(!isD && !isC) return;
    var dr=isD?l.amt:0, cr=isC?l.amt:0;
    if(x.date<from){ open+=dr-cr; return; }
    rows.push({v:x.v, date:x.date, desc:l.desc||x.v.desc, counter:isD&&isC?no:(isD?l.cr:l.dr), dr:dr, cr:cr, p:x.p, cls:l.cls});
  });
  var bal=open; rows.forEach(function(r){ bal+=r.dr-r.cr; r.bal=bal; });
  return {open:open, rows:rows, dr:rows.reduce(function(a,r){return a+r.dr;},0), cr:rows.reduce(function(a,r){return a+r.cr;},0), close:bal};
}
/* Công nợ theo đối tượng cho một tài khoản (131, 331, 141, 334…) */
function partnerLedger(S, no, from, to){
  var M={};
  postedLines(S,{to:to}).forEach(function(x){
    var l=x.l, d=l.dr.indexOf(no)===0, c=l.cr.indexOf(no)===0; if(!d&&!c) return;
    var p=x.p||{k:'',id:''}, key=p.k+':'+p.id, r=M[key]||(M[key]={p:p,open:0,dr:0,cr:0});
    var amt=(d?l.amt:0)-(c?l.amt:0);
    if(x.date<from) r.open+=amt; else { if(d) r.dr+=l.amt; if(c) r.cr+=l.amt; }
  });
  return Object.keys(M).map(function(k){ var r=M[k]; r.close=r.open+r.dr-r.cr; r.name=partnerName(S,r.p)||'(không có đối tượng)'; return r; })
    .filter(function(r){ return r.open||r.dr||r.cr; }).sort(function(a,b){ return Math.abs(b.close)-Math.abs(a.close); });
}
/* Kiểm tra quỹ / tài khoản ngân hàng bị âm (MISA cảnh báo "xuất quỹ âm") */
function negativeMoney(S){
  var checks=[{no:'1111',bank:'',name:'Quỹ tiền mặt'}].concat((S.acct.banks||[]).map(function(b){return {no:'1121',bank:b.id,name:'Tài khoản '+b.name};}));
  for(var i=0;i<checks.length;i++){
    var c=checks[i], bk=accountBook(S,c.no,'0000-00-00','9999-12-31',c.bank);
    for(var j=0;j<bk.rows.length;j++){ if(bk.rows[j].bal<0) return c.name+' bị âm '+Math.abs(bk.rows[j].bal).toLocaleString('vi-VN')+' ₫ tại ngày '+bk.rows[j].date+' (chứng từ '+bk.rows[j].v.no+').'; }
  }
  return '';
}

/* ----- Doanh thu chờ phân bổ (TK 3387): phân bổ theo tiến độ khóa học, không vượt số đã thu ----- */
function enrollmentClosedDate(en){
  if(['Thôi học','Chấm dứt HĐ','Hoàn thành'].indexOf(en.status)<0) return null;
  if(en.status==='Chấm dứt HĐ' && en.term) return en.term.date;
  var d=null; (en.log||[]).forEach(function(l){ if(/Thôi học|Chấm dứt HĐ|Hoàn thành/.test(l.text)) d=l.date; });
  return d||en.created;
}
function allocatedBefore(S, enId, month){
  var t=0; S.acct.vouchers.forEach(function(v){ if(v.source!=='alloc'||v.period>=month) return; v.lines.forEach(function(l){ if(l.en===enId) t+= l.cr.indexOf('511')===0?l.amt:-l.amt; }); });
  return t;
}
function revenueSchedule(S, month){
  var end=monthEnd(month), rows=[];
  S.enrollments.forEach(function(en){
    var c=S.classes.find(function(x){return x.id===en.classId;}), p=c&&S.programs.find(function(x){return x.id===c.programId;}); if(!c||!p) return;
    var start=c.start, finish=addMonths(start, p.months||6);
    var received=S.receipts.filter(function(r){return r.enrollmentId===en.id && r.date<=end;}).reduce(function(a,r){return a+(r.kind==='hoan'?-r.amount:r.amount);},0);
    var prior=allocatedBefore(S,en.id,month), closed=enrollmentClosedDate(en), target, frac=0, note='';
    if(en.status==='Bảo lưu'){ target=prior; note='Bảo lưu – tạm dừng phân bổ'; }
    else if(closed && closed<=end){ target=received; note=en.status+' – ghi nhận hết phần đã thu'; }
    else { frac = end<start?0:Math.min(1,(daysBetween(start,end)+1)/Math.max(1,daysBetween(start,finish))); target=Math.max(Math.min(received, Math.round(en.payable*frac)), Math.min(prior, received)); note='Đã học '+Math.round(frac*100)+'% khóa'; }
    var st=S.students.find(function(x){return x.id===en.studentId;})||{};
    rows.push({en:en, student:st, cls:c, received:received, prior:prior, target:target, amount:target-prior, deferred:received-target, frac:frac, note:note});
  });
  return rows;
}
function buildAllocation(S, month){
  var rows=revenueSchedule(S,month), lines=[];
  rows.forEach(function(r){ if(!r.amount) return;
    var base={amt:Math.abs(r.amount), cls:r.cls.id, en:r.en.id, p:{k:'hv',id:r.student.id}};
    if(r.amount>0) lines.push(Object.assign(base,{dr:'3387',cr:'5113',desc:'Phân bổ học phí '+r.student.name+' – lớp '+r.cls.code}));
    else lines.push(Object.assign(base,{dr:'5113',cr:'3387',desc:'Điều chỉnh giảm doanh thu (hoàn phí) '+r.student.name}));
  });
  return {id:'sys_alloc_'+month, type:'NVK', no:'PBDT'+month.replace('-',''), date:monthEnd(month), period:month, reason:'Phân bổ doanh thu chờ phân bổ', desc:'Phân bổ doanh thu học phí '+month.slice(5)+'/'+month.slice(0,4)+' (TK 3387 → 5113)', p:null, lines:lines, posted:true, source:'alloc'};
}
/* ----- Hạch toán lương từ bảng lương đã chốt (Mục 6.13 PRD) ----- */
function buildPayrollVoucher(S, month){
  var pr=payroll(S,month), lines=[];
  pr.rows.forEach(function(r){
    var e=r.emp, cost=COST_ACC[e.block]||'6421', p={k:'nv',id:e.id};
    if(r.gross>0) lines.push({dr:cost, cr:'3341', amt:r.gross, p:p, desc:'Lương '+month.slice(5)+'/'+month.slice(0,4)+' – '+e.name});
    var acc=0; BH_RATES.nld.forEach(function(b,i){ var a = i===BH_RATES.nld.length-1 ? r.bh-acc : Math.round(r.p1*b[1]/100); acc+=a; if(a>0) lines.push({dr:'3341', cr:b[0], amt:a, p:p, desc:'Khấu trừ BH ('+b[0]+') – '+e.name}); });
    if(r.tax>0) lines.push({dr:'3341', cr:'3335', amt:r.tax, p:p, desc:'Khấu trừ thuế TNCN – '+e.name});
    BH_RATES.dn.forEach(function(b){ var a=Math.round(r.p1*b[1]/100); if(a>0) lines.push({dr:cost, cr:b[0], amt:a, p:p, desc:'BH doanh nghiệp đóng ('+b[0]+') – '+e.name}); });
  });
  return {id:'sys_payroll_'+month, type:'NVK', no:'HTL'+month.replace('-',''), date:monthEnd(month), period:month, reason:'Hạch toán chi phí lương', desc:'Hạch toán lương, bảo hiểm, thuế TNCN tháng '+month.slice(5)+'/'+month.slice(0,4), p:null, lines:lines, posted:true, source:'payroll'};
}
function buildSalaryPayment(S, month, bank, date){
  var pr=payroll(S,month), lines=[];
  pr.rows.forEach(function(r){ if(r.net>0) lines.push({dr:'3341', cr:'1121', crB:bank, amt:r.net, p:{k:'nv',id:r.emp.id}, desc:'Trả lương '+month.slice(5)+'/'+month.slice(0,4)+' – '+r.emp.name}); });
  return {id:'sys_salarypay_'+month, type:'UNC', no:'', date:date, period:month, reason:'Trả lương nhân viên', desc:'Trả lương tháng '+month.slice(5)+'/'+month.slice(0,4)+' qua ngân hàng', p:null, bank:bank, lines:lines, posted:false, source:'salarypay'};
}
/* ----- Kết chuyển lãi lỗ cuối kỳ: 154→632; doanh thu, chi phí → 911; 911 → 4212 ----- */
var INCOME_ACC=['511','515','711'], EXPENSE_ACC=['521','632','635','641','642','811','821'];
function periodActivity(S, month){
  var from=month+'-01', to=monthEnd(month), A={};
  postedLines(S,{from:from,to:to,skip:function(v){return v.source==='close';}}).forEach(function(x){ A[x.l.dr]=(A[x.l.dr]||0)+x.l.amt; A[x.l.cr]=(A[x.l.cr]||0)-x.l.amt; });
  return A; // dương = phát sinh Nợ ròng
}
function buildClosing(S, month){
  var A=periodActivity(S,month), lines=[], to=monthEnd(month);
  var b154=balances(S,'0000-00-00',to,function(v){return v.source==='close' && v.period===month;})['154'].close;
  if(b154>0){ lines.push({dr:'632',cr:'154',amt:b154,desc:'Kết chuyển chi phí dở dang sang giá vốn'}); A['632']=(A['632']||0)+b154; }
  var inc=0, exp=0;
  Object.keys(A).sort().forEach(function(no){
    var v=A[no]; if(!v) return;
    if(INCOME_ACC.some(function(p){return no.indexOf(p)===0;})){ inc+=-v; lines.push(v<0?{dr:no,cr:'911',amt:-v,desc:'Kết chuyển '+no}:{dr:'911',cr:no,amt:v,desc:'Kết chuyển '+no}); }
    else if(EXPENSE_ACC.some(function(p){return no.indexOf(p)===0;})){ exp+=v; lines.push(v>0?{dr:'911',cr:no,amt:v,desc:'Kết chuyển '+no}:{dr:no,cr:'911',amt:-v,desc:'Kết chuyển '+no}); }
  });
  var pl=inc-exp;
  if(pl>0) lines.push({dr:'911',cr:'4212',amt:pl,desc:'Kết chuyển lãi'}); else if(pl<0) lines.push({dr:'4212',cr:'911',amt:-pl,desc:'Kết chuyển lỗ'});
  return {id:'sys_close_'+month, type:'NVK', no:'KCLL'+month.replace('-',''), date:to, period:month, reason:'Kết chuyển lãi lỗ', desc:'Kết chuyển lãi lỗ tháng '+month.slice(5)+'/'+month.slice(0,4), p:null, lines:lines, posted:true, source:'close', profit:pl};
}
function putSystemVoucher(S, v){ S.acct.vouchers=S.acct.vouchers.filter(function(x){return x.id!==v.id;}); if(v.lines.length) S.acct.vouchers.push(v); return v; }
function sysVoucher(S, source, month){ return S.acct.vouchers.find(function(v){return v.source===source && v.period===month;})||null; }

/* ----- Báo cáo kết quả hoạt động kinh doanh (mẫu B02 rút gọn) ----- */
function incomeStatement(S, from, to){
  var A={}, f=from+'-01', t=monthEnd(to);
  postedLines(S,{from:f,to:t,skip:function(v){return v.source==='close';}}).forEach(function(x){ A[x.l.dr]=(A[x.l.dr]||0)+x.l.amt; A[x.l.cr]=(A[x.l.cr]||0)-x.l.amt; });
  function sum(p){ var s=0; Object.keys(A).forEach(function(no){ if(no.indexOf(p)===0) s+=A[no]; }); return s; }
  var r={}; r.c01=-sum('511'); r.c02=sum('521'); r.c10=r.c01-r.c02; r.c11=sum('632')+sum('154'); r.c20=r.c10-r.c11;
  r.c21=-sum('515'); r.c22=sum('635'); r.c25=sum('641'); r.c26=sum('642'); r.c30=r.c20+r.c21-r.c22-r.c25-r.c26;
  r.c31=-sum('711'); r.c32=sum('811'); r.c40=r.c31-r.c32; r.c50=r.c30+r.c40; r.c51=sum('8211'); r.c60=r.c50-r.c51;
  Object.keys(r).forEach(function(k){ r[k]=r[k]+0; });
  return r;
}

/* ----- Số liệu cho dashboard tài chính ----- */
function isCash(no){ return no.indexOf('111')===0 || no.indexOf('112')===0 || no.indexOf('113')===0; }
function financeTrend(S, months){
  return months.map(function(m){
    var is=incomeStatement(S,m,m), from=m+'-01', to=monthEnd(m), cin=0, cout=0;
    postedLines(S,{from:from,to:to}).forEach(function(x){ var d=isCash(x.l.dr), c=isCash(x.l.cr); if(d&&!c) cin+=x.l.amt; else if(c&&!d) cout+=x.l.amt; });
    var B=balances(S,'0000-00-00',to);
    return {m:m, rev:is.c10+is.c21+is.c31, exp:is.c11+is.c22+is.c25+is.c26+is.c32+is.c51, profit:is.c60, cin:cin, cout:cout, cash:B['111'].close+B['112'].close, deferred:-B['3387'].close, ar:B['131'].close, ap:-B['331'].close};
  });
}
/* Cơ cấu chi phí theo tài khoản chi tiết (lấy phát sinh Nợ ròng của TK chi phí, bỏ bút toán kết chuyển) */
function expenseMix(S, fromM, toM){
  var A={};
  postedLines(S,{from:fromM+'-01',to:monthEnd(toM),skip:function(v){return v.source==='close';}}).forEach(function(x){ A[x.l.dr]=(A[x.l.dr]||0)+x.l.amt; A[x.l.cr]=(A[x.l.cr]||0)-x.l.amt; });
  var out=[];
  Object.keys(A).forEach(function(no){
    if(!(no.indexOf('154')===0 || EXPENSE_ACC.some(function(p){return p!=='521' && no.indexOf(p)===0;})) || A[no]<=0) return;
    var a=acctOf(S,no); out.push({no:no, name:a?a.name:no, amt:A[no]});
  });
  return out.sort(function(a,b){return b.amt-a.amt;});
}
/* Thực thu học phí (trừ hoàn) theo chương trình trong khoảng tháng */
function collectedByProgram(S, fromM, toM){
  var M={};
  S.receipts.forEach(function(r){ var m=r.date.slice(0,7); if(m<fromM||m>toM) return;
    var en=S.enrollments.find(function(e){return e.id===r.enrollmentId;}); if(!en) return;
    var c=S.classes.find(function(x){return x.id===en.classId;}), p=c&&S.programs.find(function(x){return x.id===c.programId;}); if(!p) return;
    M[p.id]=M[p.id]||{id:p.id,name:p.name,amt:0}; M[p.id].amt+=r.kind==='hoan'?-r.amount:r.amount; });
  return Object.keys(M).map(function(k){return M[k];}).sort(function(a,b){return b.amt-a.amt;});
}

/* ====================== HÀNH CHÍNH (GĐ3) ======================
   Tài sản & CCDC, văn phòng phẩm & kho, phòng học & lịch, hợp đồng dịch vụ, sự cố, mua sắm, kiểm kê.
   Mọi phát sinh tiền đẩy sang Kế toán: mua sắm / hợp đồng → chứng từ mua (chưa ghi sổ) để kế toán ghi sổ;
   khấu hao TSCĐ, phân bổ CCDC, xuất kho vật tư → chứng từ cuối kỳ "hc" do hệ thống sinh. */
var ASSET_STATUS = ['Đang dùng','Trong kho','Đang sửa','Hỏng','Đã thanh lý','Mất'];
var ASSET_GROUPS = ['Máy tính, laptop','Máy chiếu, màn hình','Điều hòa, thiết bị điện','Máy in, thiết bị văn phòng','Mạng, máy chủ','Bàn ghế, nội thất','Khác'];
var ROOM_TYPES = ['Phòng học','Phòng lab','Phòng họp','Văn phòng','Kho'];
var CONTRACT_TYPES = ['Thuê mặt bằng','Điện','Nước','Internet','Vệ sinh','Bảo vệ','Bảo trì thiết bị','Khác'];
var INCIDENT_STATUS = ['Mới','Đang xử lý','Đã xong'];
var PURCHASE_KINDS = {vpp:'Văn phòng phẩm / vật tư', ccdc:'Công cụ dụng cụ', tscd:'Tài sản cố định', dv:'Dịch vụ'};
var DOW = ['CN','T2','T3','T4','T5','T6','T7'];

function ym(d){ return d.slice(0,7); }
function monthsBetween(a, b){ return (+b.slice(0,4)-+a.slice(0,4))*12 + (+b.slice(5,7)-+a.slice(5,7)); } // b - a (YYYY-MM)
function hcNo(S, prefix){ S.hc.seq[prefix]=(S.hc.seq[prefix]||0)+1; return prefix+'-'+String(S.hc.seq[prefix]).padStart(4,'0'); }
function hcRoom(S, id){ return S.hc.rooms.find(function(r){return r.id===id;})||null; }
function hcItem(S, id){ return S.hc.items.find(function(r){return r.id===id;})||null; }
function isTscd(a){ return a.kind==='TSCĐ'; }

/* ----- Khấu hao TSCĐ / phân bổ CCDC: đường thẳng, bắt đầu từ tháng sau tháng mua, tháng cuối lấy phần còn lại ----- */
function depStart(a){ return addMonths(a.buyDate.slice(0,7)+'-01',1).slice(0,7); }
function depMonthly(a){ return Math.round(a.cost/Math.max(1,a.months)); }
function depTo(a, month){ // lũy kế khấu hao / phân bổ đến hết tháng month
  var end=month; if(a.disposed){ var dm=prevMonth(ym(a.disposed.date)); if(dm<end) end=dm; }
  var k=Math.max(0, Math.min(a.months, monthsBetween(depStart(a), end)+1));
  return k>=a.months ? a.cost : depMonthly(a)*k;
}
function depInMonth(a, month){ return depTo(a,month)-depTo(a,prevMonth(month)); }
function assetBook(a, month){ var acc=depTo(a,month); return {monthly:depMonthly(a), acc:acc, remain:a.cost-acc, done:acc>=a.cost, start:depStart(a), end:addMonths(depStart(a)+'-01',a.months-1).slice(0,7)}; }
function depSchedule(a){ var out=[], m=depStart(a), acc=0; for(var i=0;i<a.months;i++){ var v=depInMonth(a,m); acc+=v; out.push({m:m,amt:v,acc:acc,remain:a.cost-acc}); m=addMonths(m+'-01',1).slice(0,7); } return out; }
function assetAcc(a){ return a.kind==='TSCĐ' ? (a.group==='Máy tính, laptop'||a.group==='Máy in, thiết bị văn phòng'||a.group==='Bàn ghế, nội thất' ? '2114' : '2112') : '242'; }
/* Chi phí khấu hao / phân bổ / vật tư về đâu: phòng học, lab → 154 (chi phí đào tạo); theo khối của người giữ / phòng ban */
function hcCostAcc(S, a, kind){
  var r=a&&a.roomId&&hcRoom(S,a.roomId);
  if(r && (r.type==='Phòng học'||r.type==='Phòng lab')) return '154';
  var e=a&&a.holder&&S.employees.find(function(x){return x.id===a.holder;}), b=e?e.block:(a&&a.block)||'bo';
  if(b==='dt'||b==='tg') return '154';
  if(b==='kd'||b==='mkt') return kind==='tscd'?'6414':'6413';
  return kind==='tscd'?'6424':'6423';
}
function deptBlock(S, dept){ var e=S.employees.find(function(x){return x.dept===dept;}); return e?e.block:'bo'; }

/* ----- Kho vật tư: nhập / xuất / chuyển; giá xuất = bình quân gia quyền các lần nhập ----- */
function avgPrice(S, itemId, to){
  var q=0, v=0; S.hc.moves.forEach(function(m){ if(m.type!=='nhap'||(to&&m.date>to)) return; m.lines.forEach(function(l){ if(l.itemId===itemId){ q+=l.qty; v+=l.qty*l.price; } }); });
  return q? Math.round(v/q) : ((hcItem(S,itemId)||{}).price||0);
}
function stock(S, branch, to){ // {itemId: qty}
  var R={}; S.hc.items.forEach(function(i){ R[i.id]=0; });
  S.hc.moves.forEach(function(m){ if(to&&m.date>to) return; m.lines.forEach(function(l){ if(R[l.itemId]===undefined) R[l.itemId]=0;
    if(m.type==='nhap' && (!branch||m.branch===branch)) R[l.itemId]+=l.qty;
    if(m.type==='xuat' && (!branch||m.branch===branch)) R[l.itemId]-=l.qty;
    if(m.type==='chuyen'){ if(branch){ if(m.branch===branch) R[l.itemId]-=l.qty; if(m.toBranch===branch) R[l.itemId]+=l.qty; } } }); });
  return R;
}
function lowStock(S){ var out=[]; S.hc.branches.forEach(function(b){ var st=stock(S,b); S.hc.items.forEach(function(i){ if(i.min && st[i.id]<i.min && everIn(S,b,i.id)) out.push({branch:b,item:i,qty:st[i.id]}); }); }); return out; }
function everIn(S, b, itemId){ return S.hc.moves.some(function(m){ return ((m.type==='nhap'&&m.branch===b)||(m.type==='chuyen'&&m.toBranch===b)) && m.lines.some(function(l){return l.itemId===itemId;}); }); }
function hasStockAt(S, b){ return S.hc.moves.some(function(m){ return m.branch===b || m.toBranch===b; }); }
function issueValue(S, m){ return m.lines.reduce(function(a,l){ return a+l.qty*(l.price||avgPrice(S,l.itemId,m.date)); },0); }
/* Nhập – xuất – tồn theo tháng (số lượng và giá trị) */
function nxt(S, month, branch){
  var from=month+'-01', to=monthEnd(month), prev=addMonths(from,-1).slice(0,7);
  var o=stock(S,branch,monthEnd(prev)), c=stock(S,branch,to);
  return S.hc.items.map(function(i){ var inn=0, out=0;
    S.hc.moves.forEach(function(m){ if(m.date<from||m.date>to) return; m.lines.forEach(function(l){ if(l.itemId!==i.id) return;
      if(m.type==='nhap'&&(!branch||m.branch===branch)) inn+=l.qty; else if(m.type==='xuat'&&(!branch||m.branch===branch)) out+=l.qty;
      else if(m.type==='chuyen'&&branch){ if(m.toBranch===branch) inn+=l.qty; if(m.branch===branch) out+=l.qty; } }); });
    var p=avgPrice(S,i.id,to); return {item:i, open:o[i.id]||0, inn:inn, out:out, close:c[i.id]||0, price:p, value:(c[i.id]||0)*p};
  });
}
/* Dùng vật tư theo phòng ban trong tháng so với định mức (giá trị) */
function deptUsage(S, month){
  var R={}; Object.keys(S.hc.quotas||{}).forEach(function(d){ R[d]={dept:d, quota:S.hc.quotas[d], used:0}; });
  S.hc.moves.forEach(function(m){ if(m.type!=='xuat'||ym(m.date)!==month) return; var d=m.dept||'Khác'; R[d]=R[d]||{dept:d,quota:0,used:0}; R[d].used+=issueValue(S,m); });
  return Object.keys(R).map(function(k){ return R[k]; }).sort(function(a,b){ return b.used-a.used; });
}

/* ----- Mua sắm: số cấp duyệt theo ngưỡng tiền ----- */
function purchaseTotal(p){ return p.lines.reduce(function(a,l){ return a+Math.round(l.qty*l.price); },0); }
function approvalLevels(S, total){ var t=S.hc.settings.approve; return total<t[0]?1:total<=t[1]?2:3; }
var APPROVER = {1:'Trưởng bộ phận',2:'Trưởng phòng HCNS',3:'Ban giám đốc'};

/* ----- Hợp đồng dịch vụ: kỳ thanh toán tiếp theo, ngày hết hạn ----- */
function contractNext(c){ var p=addMonths((c.paidTo||prevMonth(ym(c.start)))+'-01',1).slice(0,7); return {period:p, due:p+'-'+String(c.dueDay||5).padStart(2,'0'), periodEnd:addMonths(p+'-01',(c.cycle||1)-1).slice(0,7)}; }
function contractAlerts(S, today, days){
  var out=[], lim=addDaysISO(today,days);
  S.hc.contracts.forEach(function(c){ if(c.ended) return; var n=contractNext(c);
    if(n.due<=lim && (!c.end||n.period<=ym(c.end))) out.push({c:c, kind:'pay', date:n.due, days:daysBetween(today,n.due), next:n});
    if(c.end && c.end<=addDaysISO(today,Math.max(days,45))) out.push({c:c, kind:'renew', date:c.end, days:daysBetween(today,c.end)}); });
  return out.sort(function(a,b){ return a.date<b.date?-1:1; });
}
function addDaysISO(d, n){ var x=new Date(d+'T00:00:00Z'); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); }

/* ----- Bảo trì định kỳ ----- */
function maintDue(S, today, days){
  var lim=addDaysISO(today,days||30);
  return S.hc.assets.filter(function(a){ return a.maintEvery && ['Đã thanh lý','Mất'].indexOf(a.status)<0; }).map(function(a){
    var next=addMonths(a.lastMaint||a.buyDate, a.maintEvery); return {a:a, next:next, days:daysBetween(today,next)}; })
    .filter(function(x){ return x.next<=lim; }).sort(function(a,b){ return a.next<b.next?-1:1; });
}

/* ----- Lịch phòng: buổi học sinh từ lịch lớp + đặt phòng lẻ; phát hiện trùng ----- */
function classSessions(S, from, to){
  var out=[];
  S.classes.forEach(function(c){ var sc=c.schedule; if(!sc||!sc.roomId) return; var p=S.programs.find(function(x){return x.id===c.programId;})||{};
    var finish=addMonths(c.start,p.months||6);
    for(var d=from; d<=to; d=addDaysISO(d,1)){ if(d<c.start||d>finish) continue; var dw=new Date(d+'T00:00:00Z').getUTCDay();
      if(sc.days.indexOf(dw)>=0) out.push({id:'cls_'+c.id+'_'+d, roomId:sc.roomId, date:d, from:sc.from, to:sc.to, title:'Lớp '+c.code, classId:c.id, kind:'class'}); } });
  return out;
}
function roomEvents(S, from, to){ return classSessions(S,from,to).concat(S.hc.bookings.filter(function(b){ return b.date>=from && b.date<=to; }).map(function(b){ return Object.assign({kind:'booking'},b); })); }
function overlaps(a, b){ return a.roomId===b.roomId && a.date===b.date && a.from<b.to && b.from<a.to; }
function bookingConflicts(S, bk){ return roomEvents(S,bk.date,bk.date).filter(function(e){ return e.id!==bk.id && overlaps(e,bk); }); }

/* ----- Kiểm kê: so danh sách tài sản của chi nhánh với kết quả quét ----- */
function auditResult(S, au){
  var expect=S.hc.assets.filter(function(a){ return a.branch===au.branch && ['Đã thanh lý','Mất'].indexOf(a.status)<0 && a.buyDate<=au.date; });
  var found=au.found||{}, rows=expect.map(function(a){ var f=found[a.id]; return {a:a, state: !f?'Thiếu':(f.roomId&&a.roomId&&f.roomId!==a.roomId)?'Sai vị trí':'Khớp', at:f&&f.roomId}; });
  var extra=Object.keys(found).filter(function(id){ return !expect.some(function(a){return a.id===id;}); }).map(function(id){ var a=S.hc.assets.find(function(x){return x.id===id;}); return {a:a, state:'Thừa', at:found[id].roomId}; });
  return rows.concat(extra);
}

/* ----- Chứng từ cuối kỳ "hc": khấu hao TSCĐ, phân bổ CCDC, ghi giảm tài sản thanh lý / mất, xuất kho vật tư ----- */
function buildHcVoucher(S, month){
  var lines=[], from=month+'-01', to=monthEnd(month);
  S.hc.assets.forEach(function(a){
    if(a.inBooks===false) return;
    var v=depInMonth(a,month), acc=assetAcc(a);
    if(v>0) lines.push(isTscd(a)?{dr:hcCostAcc(S,a,'tscd'),cr:'2141',amt:v,desc:'Khấu hao '+a.code+' '+a.name,asset:a.id}:{dr:hcCostAcc(S,a,'ccdc'),cr:'242',amt:v,desc:'Phân bổ CCDC '+a.code+' '+a.name,asset:a.id});
    if(a.disposed && ym(a.disposed.date)===month){
      var done=depTo(a,prevMonth(month)), remain=a.cost-done, why=(a.disposed.kind||'Thanh lý').toLowerCase();
      if(isTscd(a)){ if(done) lines.push({dr:'2141',cr:acc,amt:done,desc:'Ghi giảm hao mòn '+a.code+' ('+why+')',asset:a.id}); if(remain) lines.push({dr:'811',cr:acc,amt:remain,desc:'Giá trị còn lại '+a.code+' ('+why+')',asset:a.id}); }
      else if(remain) lines.push({dr:'811',cr:'242',amt:remain,desc:'Giá trị CCDC chưa phân bổ '+a.code+' ('+why+')',asset:a.id});
    }
  });
  var by={};
  S.hc.moves.forEach(function(m){ if(m.type!=='xuat'||m.date<from||m.date>to) return; var accN=hcCostAcc(S,{block:deptBlock(S,m.dept)},'vt'); by[accN]=(by[accN]||0)+issueValue(S,m); });
  Object.keys(by).sort().forEach(function(k){ if(by[k]) lines.push({dr:k,cr:'152',amt:by[k],desc:'Xuất kho văn phòng phẩm, vật tư tháng '+month.slice(5)+'/'+month.slice(0,4)}); });
  return {id:'sys_hc_'+month, type:'NVK', no:'HC'+month.replace('-',''), date:to, period:month, reason:'Khấu hao, phân bổ CCDC, xuất kho vật tư', desc:'Khấu hao TSCĐ, phân bổ CCDC và xuất kho vật tư tháng '+month.slice(5)+'/'+month.slice(0,4), p:null, lines:lines, posted:true, source:'hc'};
}
/* Chứng từ mua (chưa ghi sổ) gửi kế toán từ đơn mua đã nhận hàng */
function purchaseVoucher(S, p, date){
  var lines=[], vatT=0;
  p.lines.forEach(function(l){ var amt=Math.round(l.qty*l.price), acc=l.kind==='vpp'?'152':l.kind==='ccdc'?'242':l.kind==='tscd'?(l.acc||'2112'):'6427';
    lines.push({dr:acc,cr:'331',amt:amt,desc:l.name+' × '+l.qty}); vatT+=Math.round(amt*(p.vat==null?10:p.vat)/100); });
  if(vatT) lines.push({dr:'1331',cr:'331',amt:vatT,desc:'Thuế GTGT đầu vào'});
  return {type:'MDV', date:date, reason:'Mua hàng hóa, vật tư, tài sản (từ Hành chính)', p:{k:'ncc',id:p.supplier}, desc:'Mua theo đề xuất '+p.no+': '+p.title, posted:false, lines:lines, from:'hc', ref:p.id};
}
function contractVoucher(S, c, n, date){
  var amt=c.amount*(c.cycle||1), vat=Math.round(amt*(c.vat||0)/100), per=n.period===n.periodEnd?('tháng '+n.period.slice(5)+'/'+n.period.slice(0,4)):('kỳ '+n.period+' → '+n.periodEnd);
  var lines=[{dr:c.acc||'6427',cr:'331',amt:amt,desc:c.name+' '+per}]; if(vat) lines.push({dr:'1331',cr:'331',amt:vat,desc:'Thuế GTGT '+(c.vat)+'%'});
  return {type:'MDV', date:date, reason:'Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)', p:{k:'ncc',id:c.supplier}, desc:'Đề nghị thanh toán '+c.name+' '+per, posted:false, lines:lines, from:'hc', ref:c.id};
}
/* Chi phí hành chính theo tháng (khấu hao + phân bổ + vật tư + dịch vụ hợp đồng), dùng cho báo cáo */
function hcCosts(S, month){
  var v=buildHcVoucher(S,month), dep=0, ccdc=0, vt=0;
  v.lines.forEach(function(l){ if(l.cr==='2141'&&l.dr!=='2141') dep+=l.amt; else if(l.cr==='242'&&l.dr!=='811') ccdc+=l.amt; else if(l.cr==='152') vt+=l.amt; });
  var svc=0; (S.acct?S.acct.vouchers:[]).forEach(function(x){ if(x.type==='MDV'&&ym(x.date)===month&&(x.from==='hc'||/thuê|Thuê/.test(x.desc||''))) x.lines.forEach(function(l){ if(/^64|^154/.test(l.dr)) svc+=l.amt; }); });
  return {dep:dep, ccdc:ccdc, vt:vt, svc:svc, total:dep+ccdc+vt+svc};
}

/* ----- Dữ liệu mẫu Hành chính ----- */
function seedHC(S){
  var CG='Hà Nội – Cầu Giấy', TX='Hà Nội – Thanh Xuân', Q3='TP.HCM – Quận 3', BT='TP.HCM – Bình Thạnh';
  S.hc = { branches:[CG,TX,Q3,BT], settings:{tscdMin:30000000, approve:[5000000,50000000]}, seq:{},
    rooms:[
      {id:'r1',branch:CG,floor:'Tầng 3',name:'P301',type:'Phòng học',cap:30},{id:'r2',branch:CG,floor:'Tầng 3',name:'P302',type:'Phòng học',cap:30},
      {id:'r3',branch:CG,floor:'Tầng 4',name:'LAB 1',type:'Phòng lab',cap:24},{id:'r4',branch:CG,floor:'Tầng 4',name:'Phòng họp Sakura',type:'Phòng họp',cap:10},
      {id:'r5',branch:CG,floor:'Tầng 5',name:'Văn phòng Cầu Giấy',type:'Văn phòng',cap:25},{id:'r6',branch:CG,floor:'Tầng 1',name:'Kho Cầu Giấy',type:'Kho',cap:0},
      {id:'r7',branch:TX,floor:'Tầng 2',name:'P201',type:'Phòng học',cap:28},{id:'r8',branch:TX,floor:'Tầng 2',name:'P202',type:'Phòng lab',cap:24},
      {id:'r9',branch:TX,floor:'Tầng 3',name:'Phòng họp Fuji',type:'Phòng họp',cap:8},
      {id:'r10',branch:Q3,floor:'Tầng 1',name:'P101',type:'Phòng học',cap:30},{id:'r11',branch:Q3,floor:'Tầng 1',name:'P102',type:'Phòng học',cap:24},{id:'r12',branch:Q3,floor:'Tầng 2',name:'Phòng họp Hồ Gươm',type:'Phòng họp',cap:8},
      {id:'r13',branch:BT,floor:'Tầng 5',name:'P501',type:'Phòng học',cap:25}],
    assets:[], items:[], moves:[], requests:[], quotas:{'Tuyển sinh':1500000,'Đào tạo':2500000,'Marketing':600000,'Kế toán':800000,'HCNS':1200000},
    bookings:[], contracts:[], incidents:[], purchases:[], audits:[], maint:[] };
  var H=S.hc;
  function asset(o){ o.id='a'+(H.assets.length+1); o.code=(o.kind==='TSCĐ'?'TS':'CC')+'-'+String(H.assets.length+1).padStart(4,'0'); o.status=o.status||'Đang dùng'; o.log=[{date:o.buyDate,text:'Ghi tăng '+(o.kind==='TSCĐ'?'tài sản cố định':'công cụ dụng cụ')+' – '+o.branch}]; H.assets.push(o); return o; }
  asset({name:'Máy chủ Dell PowerEdge T350',kind:'TSCĐ',group:'Mạng, máy chủ',serial:'DL-T350-8821',supplier:'ncc4',buyDate:'2025-06-10',cost:85000000,months:60,warrantyTo:'2028-06-10',branch:CG,roomId:'r5',holder:''});
  asset({name:'Điều hòa Daikin 5HP',kind:'TSCĐ',group:'Điều hòa, thiết bị điện',serial:'DK-FVA125-0031',supplier:'ncc4',buyDate:'2025-03-01',cost:32000000,months:60,warrantyTo:'2027-03-01',branch:CG,roomId:'r1',holder:'',maintEvery:6,lastMaint:'2026-06-10'});
  asset({name:'Điều hòa Daikin 5HP',kind:'TSCĐ',group:'Điều hòa, thiết bị điện',serial:'DK-FVA125-0032',supplier:'ncc4',buyDate:'2025-03-01',cost:32000000,months:60,warrantyTo:'2027-03-01',branch:TX,roomId:'r7',holder:'',maintEvery:6,lastMaint:'2026-05-20'});
  asset({name:'Màn hình tương tác Samsung 75"',kind:'TSCĐ',group:'Máy chiếu, màn hình',serial:'SS-WM75B-5512',supplier:'ncc4',buyDate:'2026-02-15',cost:48000000,months:60,warrantyTo:'2029-02-15',branch:CG,roomId:'r3',holder:''});
  var lap=[['e1','2025-09-05'],['e2','2025-09-05'],['e6','2025-10-12'],['e11','2025-10-12'],['e12','2026-03-10'],['','2026-03-10']];
  lap.forEach(function(x,i){ asset({name:'Laptop Dell Latitude 5440',kind:'CCDC',group:'Máy tính, laptop',serial:'DL5440-'+(7310+i),supplier:'ncc4',buyDate:x[1],cost:22000000,months:24,warrantyTo:addMonths(x[1],36),branch:i===3||i===4?CG:i===2?TX:CG,roomId:x[0]?'':'r6',holder:x[0],status:x[0]?(i===2?'Đang sửa':'Đang dùng'):'Trong kho'}); });
  [['r1',CG],['r2',CG],['r7',TX],['r10',Q3],['r13',BT]].forEach(function(x,i){ asset({name:'Máy chiếu Epson EB-X51',kind:'CCDC',group:'Máy chiếu, màn hình',serial:'EP-X51-'+(2201+i),supplier:'ncc4',buyDate:'2025-08-20',cost:14000000,months:24,warrantyTo:'2027-08-20',branch:x[1],roomId:x[0],holder:'',maintEvery:6,lastMaint:i===3?'2026-04-15':'2026-08-25',status:i===3?'Hỏng':'Đang dùng'}); });
  asset({name:'Máy in HP LaserJet Pro M404dn',kind:'CCDC',group:'Máy in, thiết bị văn phòng',serial:'HP-M404-1180',supplier:'ncc4',buyDate:'2025-05-12',cost:8500000,months:24,warrantyTo:'2026-05-12',branch:CG,roomId:'r5',holder:''});
  asset({name:'Máy in HP LaserJet Pro M404dn',kind:'CCDC',group:'Máy in, thiết bị văn phòng',serial:'HP-M404-1181',supplier:'ncc4',buyDate:'2025-05-12',cost:8500000,months:24,warrantyTo:'2026-05-12',branch:Q3,roomId:'r12',holder:''});
  [['r1',CG],['r7',TX],['r10',Q3]].forEach(function(x,i){ asset({name:'Bộ bàn ghế học viên 30 chỗ',kind:'CCDC',group:'Bàn ghế, nội thất',serial:'',supplier:'ncc4',buyDate:'2025-02-20',cost:18000000,months:36,warrantyTo:'',branch:x[1],roomId:x[0],holder:''}); });
  [['r5',CG],['r7',TX],['r10',Q3]].forEach(function(x,i){ asset({name:'Bộ phát Wi-Fi UniFi U6 Pro',kind:'CCDC',group:'Mạng, máy chủ',serial:'UF-U6P-'+(91+i),supplier:'ncc4',buyDate:'2025-07-01',cost:4200000,months:24,warrantyTo:'2027-07-01',branch:x[1],roomId:x[0],holder:''}); });
  asset({name:'Bàn họp 10 chỗ gỗ óc chó',kind:'CCDC',group:'Bàn ghế, nội thất',serial:'',supplier:'ncc4',buyDate:'2025-04-01',cost:12000000,months:36,warrantyTo:'',branch:CG,roomId:'r4',holder:''});
  var oldPj=asset({name:'Máy chiếu Panasonic PT-LB383 (cũ)',kind:'CCDC',group:'Máy chiếu, màn hình',serial:'PN-LB383-77',supplier:'ncc4',buyDate:'2024-09-01',cost:12500000,months:24,warrantyTo:'2025-09-01',branch:TX,roomId:'',holder:'',status:'Đã thanh lý'});
  oldPj.disposed={date:'2026-06-18',kind:'Thanh lý',note:'Hỏng bo nguồn, sửa không hiệu quả'}; oldPj.log.push({date:'2026-06-18',text:'Thanh lý: Hỏng bo nguồn, sửa không hiệu quả'});
  H.assets.forEach(function(a){ if(a.holder){ var e=S.employees.find(function(x){return x.id===a.holder;}); a.log.push({date:a.buyDate,text:'Cấp phát cho '+(e?e.name:a.holder)}); } });
  H.assets[6].log.push({date:'2026-12-02',text:'Gửi bảo hành: bàn phím liệt phím'});
  // Vật tư
  [['Giấy A4 Double A 70gsm','ram',20,75000],['Bút bi Thiên Long TL-027','hộp 20 cây',5,60000],['Mực in HP 76A','hộp',2,1850000],['Bút lông bảng trắng','hộp 10 cây',5,95000],['Sổ tay A5 in logo','cuốn',20,30000],
   ['Nước uống La Vie 19L','bình',10,65000],['Giấy vệ sinh','bịch 10 cuộn',10,85000],['Kẹp giấy, ghim bấm','hộp',5,25000],['Pin AA (micro, điều khiển)','vỉ 4 viên',10,40000],['Hộp hồ sơ học viên','hộp 50 túi',3,180000]]
   .forEach(function(x,i){ H.items.push({id:'i'+(i+1),code:'VT-'+String(i+1).padStart(3,'0'),name:x[0],unit:x[1],min:x[2],price:x[3]}); });
  function move(o){ o.id='mv'+(H.moves.length+1); o.no=hcNo(S,o.type==='nhap'?'PN':o.type==='xuat'?'PX':'PCK'); H.moves.push(o); return o; }
  function L(arr){ return arr.map(function(x){ return {itemId:x[0],qty:x[1],price:x[2]!=null?x[2]:(hcItem(S,x[0]).price)}; }); }
  move({type:'nhap',date:'2025-12-31',branch:CG,ref:'Tồn đầu kỳ',by:'Dữ liệu mẫu',lines:L([['i1',130],['i2',22],['i3',6],['i4',24],['i5',80],['i6',40],['i7',40],['i8',16],['i9',30],['i10',10]])});
  move({type:'nhap',date:'2025-12-31',branch:Q3,ref:'Tồn đầu kỳ',by:'Dữ liệu mẫu',lines:L([['i1',40],['i2',5],['i3',2],['i4',14],['i5',20],['i6',20],['i7',10],['i8',4],['i9',8],['i10',3]])});
  move({type:'nhap',date:'2025-12-31',branch:TX,ref:'Tồn đầu kỳ',by:'Dữ liệu mẫu',lines:L([['i1',20],['i4',4],['i6',10],['i7',8]])});
  var depts=[['Tuyển sinh',CG,[['i1',6],['i2',2],['i5',8]]],['Đào tạo',CG,[['i1',8],['i4',3],['i9',4],['i10',1]]],['HCNS',CG,[['i6',8],['i7',6]]],['Kế toán',CG,[['i1',4],['i8',2]]],['Đào tạo',Q3,[['i1',5],['i4',2],['i6',3]]]];
  ['2026-08','2026-09','2026-10','2026-11'].forEach(function(m,k){ depts.forEach(function(d,j){ move({type:'xuat',date:m+'-'+String(8+j*3).padStart(2,'0'),branch:d[1],dept:d[0],by:'Dữ liệu mẫu',ref:'Cấp phát định kỳ',lines:L(d[2].map(function(x){return [x[0],x[1]+(k===3&&j===0?6:0)];}))}); }); });
  move({type:'nhap',date:'2026-11-20',branch:CG,ref:'Đề xuất mua MS-0002',by:'Dữ liệu mẫu',lines:L([['i1',40,72000],['i5',30,29000],['i6',20,62000]])});
  move({type:'xuat',date:'2026-11-03',branch:CG,dept:'Tuyển sinh',by:'Dữ liệu mẫu',ref:'Ngày hội tuyển sinh',lines:L([['i3',1],['i5',20]])});
  move({type:'chuyen',date:'2026-10-16',branch:CG,toBranch:BT,by:'Dữ liệu mẫu',ref:'Chuẩn bị khai giảng Bình Thạnh',lines:L([['i1',5],['i4',2],['i6',4]])});
  // Đề nghị cấp phát
  function req(o){ o.id='rq'+(H.requests.length+1); o.no=hcNo(S,'DN'); H.requests.push(o); }
  req({date:'2026-12-15',by:'u7',empId:'e2',dept:'Tuyển sinh',branch:CG,note:'Chuẩn bị tư vấn tuyển sinh khóa tháng 1',lines:[{itemId:'i5',qty:10},{itemId:'i2',qty:2}],status:'Chờ duyệt'});
  req({date:'2026-12-12',by:'u3',empId:'e11',dept:'Kế toán',branch:CG,note:'In chứng từ cuối năm',lines:[{itemId:'i1',qty:10},{itemId:'i3',qty:1}],status:'Đã duyệt',approvedBy:'Nguyễn Văn Long',approvedAt:'2026-12-13'});
  req({date:'2026-11-02',by:'u6',empId:'e1',dept:'Tuyển sinh',branch:CG,note:'Ngày hội tuyển sinh',lines:[{itemId:'i3',qty:1},{itemId:'i5',qty:20}],status:'Đã xuất',approvedBy:'Trần Quốc Bảo',approvedAt:'2026-11-02',moveId:'mv'+(H.moves.length-1)});
  // Hợp đồng
  [['ncc1','Thuê văn phòng & phòng học Cầu Giấy','Thuê mặt bằng',CG,18000000,10,1,'2025-01-01','2027-12-31','2026-11',1,'6427'],
   ['ncc8','Thuê phòng học Quận 3','Thuê mặt bằng',Q3,22000000,10,1,'2025-04-01','2027-03-31','2026-11',5,'6427'],
   ['ncc5','Internet cáp quang FPT 3 cơ sở','Internet',CG,1650000,10,3,'2025-01-01','2027-12-31','2026-12',10,'6427'],
   ['ncc6','Vệ sinh văn phòng định kỳ','Vệ sinh',CG,6500000,8,1,'2025-06-01','2027-05-31','2026-11',5,'6427'],
   ['ncc7','Bảo vệ 24/7 Cầu Giấy','Bảo vệ',CG,12000000,8,1,'2025-01-01','2026-12-31','2026-11',5,'6427'],
   ['ncc9','Bảo trì điều hòa, máy chiếu','Bảo trì thiết bị',CG,4800000,8,6,'2025-03-01','2027-02-28','2026-11',15,'6427']]
   .forEach(function(x,i){ H.contracts.push({id:'hd'+(i+1),no:'HĐ-'+String(i+1).padStart(3,'0')+'/'+x[7].slice(0,4),supplier:x[0],name:x[1],type:x[2],branch:x[3],amount:x[4],vat:x[5],cycle:x[6],start:x[7],end:x[8],paidTo:x[9],dueDay:x[10],acc:x[11],payments:[]}); });
  // Sự cố
  function inc(o){ o.id='sc'+(H.incidents.length+1); o.no=hcNo(S,'SC'); H.incidents.push(o); }
  var pj=H.assets.find(function(a){return a.status==='Hỏng';});
  inc({date:'2026-12-16',by:'u8',byName:'Nguyễn Thu Trang',branch:Q3,roomId:'r10',assetId:pj.id,title:'Máy chiếu P101 không lên hình',desc:'Bật nguồn có đèn nhưng không chiếu, lớp BR2405 phải dùng TV tạm.',priority:'Cao',status:'Mới'});
  inc({date:'2026-12-14',by:'u5',byName:'Đỗ Thu Hà',branch:CG,roomId:'r1',assetId:H.assets[1].id,title:'Điều hòa P301 chảy nước',desc:'Nước nhỏ giọt xuống bàn đầu, cần vệ sinh máng thoát.',priority:'Trung bình',status:'Đang xử lý',assignee:'Đội bảo trì Hòa Phát',started:'2026-12-15'});
  inc({date:'2026-12-03',by:'u6',byName:'Trần Quốc Bảo',branch:CG,roomId:'r5',assetId:'',title:'Wi-Fi tầng 5 chập chờn',desc:'Mất kết nối liên tục buổi chiều.',priority:'Trung bình',status:'Đã xong',assignee:'Phạm Thu Hằng',started:'2026-12-03',doneAt:'2026-12-04',result:'Khởi động lại bộ phát, đổi kênh 5GHz.'});
  // Mua sắm
  function pur(o){ o.id='ms'+(H.purchases.length+1); o.no=hcNo(S,'MS'); o.total=purchaseTotal(o); o.need=approvalLevels(S,o.total); o.approvals=o.approvals||[]; o.quotes=o.quotes||[]; o.log=o.log||[{date:o.date,text:'Tạo đề xuất'}]; H.purchases.push(o); return o; }
  pur({date:'2026-12-10',by:'u5',byName:'Đỗ Thu Hà',dept:'HCNS',branch:Q3,title:'Thay 3 máy chiếu phòng học',reason:'Máy chiếu P101 hỏng, 2 máy cũ mờ.',lines:[{kind:'ccdc',name:'Máy chiếu Epson EB-X51',qty:3,price:14000000,group:'Máy chiếu, màn hình'}],status:'Chờ duyệt',approvals:[{lv:1,by:'Đỗ Thu Hà',date:'2026-12-10'}]});
  pur({date:'2026-11-12',by:'u5',byName:'Đỗ Thu Hà',dept:'HCNS',branch:CG,title:'Văn phòng phẩm bổ sung quý 4',reason:'Giấy, sổ tay, nước uống dưới định mức.',lines:[{kind:'vpp',itemId:'i1',name:'Giấy A4 Double A 70gsm',qty:40,price:72000},{kind:'vpp',itemId:'i5',name:'Sổ tay A5 in logo',qty:30,price:29000},{kind:'vpp',itemId:'i6',name:'Nước uống La Vie 19L',qty:20,price:62000}],status:'Đã nhận hàng',supplier:'ncc3',approvals:[{lv:1,by:'Đỗ Thu Hà',date:'2026-11-12'}],quotes:[{supplier:'ncc3',amount:5050000,note:'Giao trong 2 ngày'}],chosen:0,orderedAt:'2026-11-14',receivedAt:'2026-11-20'});
  pur({date:'2026-12-08',by:'u6',byName:'Trần Quốc Bảo',dept:'Tuyển sinh',branch:CG,title:'2 laptop cho tư vấn viên mới',reason:'Tuyển thêm 2 tư vấn viên từ tháng 1/2027.',lines:[{kind:'ccdc',name:'Laptop Dell Latitude 5440',qty:2,price:22000000,group:'Máy tính, laptop'}],status:'Đã duyệt',approvals:[{lv:1,by:'Trần Quốc Bảo',date:'2026-12-08'},{lv:2,by:'Đỗ Thu Hà',date:'2026-12-09'}],quotes:[{supplier:'ncc4',amount:43200000,note:'Bảo hành 3 năm'},{supplier:'ncc10',amount:44500000,note:'Tặng balo, chuột'}]});
  pur({date:'2026-12-11',by:'u5',byName:'Đỗ Thu Hà',dept:'HCNS',branch:CG,title:'Hệ thống camera an ninh 3 cơ sở',reason:'Yêu cầu an ninh của tòa nhà, bảo vệ tài sản phòng lab.',lines:[{kind:'tscd',name:'Hệ thống camera IP + đầu ghi',qty:1,price:65000000,group:'Mạng, máy chủ',acc:'2112'}],status:'Chờ duyệt',approvals:[{lv:1,by:'Đỗ Thu Hà',date:'2026-12-11'},{lv:2,by:'Đỗ Thu Hà',date:'2026-12-11'}]});
  // Kiểm kê
  var cgA=H.assets.filter(function(a){return a.branch===CG && a.status!=='Đã thanh lý';}), found={};
  cgA.slice(0,Math.max(1,cgA.length-3)).forEach(function(a,i){ found[a.id]={roomId:i===2?'r2':a.roomId,at:'2026-12-15'}; });
  H.audits.push({id:'kk1',no:hcNo(S,'KK'),branch:CG,date:'2026-12-15',by:'Phạm Thu Hằng',status:'Đang kiểm',found:found});
  // Lịch lớp & đặt phòng
  var sch={c1:{roomId:'r1',days:[1,3,5],from:'18:30',to:'21:30'},c3:{roomId:'r10',days:[2,4,6],from:'18:00',to:'21:00'},c5:{roomId:'r7',days:[1,3,5],from:'18:30',to:'21:30'},c6:{roomId:'r2',days:[6,0],from:'08:00',to:'11:30'},
    c9:{roomId:'r2',days:[1,3],from:'18:00',to:'21:00'},c10:{roomId:'r8',days:[2,4],from:'18:30',to:'21:30'},c11:{roomId:'r11',days:[1,3],from:'18:00',to:'21:00'},c12:{roomId:'r3',days:[2,4],from:'18:30',to:'21:30'},c4:{roomId:'r13',days:[6],from:'14:00',to:'17:00'},c2:{roomId:'r1',days:[2,4,6],from:'18:30',to:'21:30'}};
  S.classes.forEach(function(c){ if(sch[c.id]) c.schedule=sch[c.id]; });
  [['r4','2026-12-21','09:00','10:30','Họp giao ban tuyển sinh','u6'],['r4','2026-12-22','14:00','16:00','Phỏng vấn giảng viên','u5'],['r3','2026-12-26','09:00','12:00','Workshop AI cho học viên','u5'],
   ['r12','2026-12-23','10:00','11:00','Họp phụ huynh BR2405','u8'],['r9','2026-12-24','15:00','16:30','Đào tạo nội bộ trợ giảng','u5']]
   .forEach(function(x,i){ H.bookings.push({id:'bk'+(i+1),roomId:x[0],date:x[1],from:x[2],to:x[3],title:x[4],by:x[5]}); });
  return S;
}
/* Số dư đầu kỳ của tài sản & kho đưa vào sổ ngày bắt đầu (tài sản mua trước ngày đầu kỳ) */
function hcOpening(S, start){
  var O={}, m0=prevMonth(start.slice(0,7)); function add(k,v){ if(v) O[k]=(O[k]||0)+v; }
  S.hc.assets.forEach(function(a){ if(a.buyDate>=start) return; var acc=depTo(a,m0);
    if(a.disposed && a.disposed.date<start) return;
    if(isTscd(a)){ add(assetAcc(a),a.cost); add('2141',-acc); } else add('242',a.cost-acc); });
  S.hc.moves.forEach(function(m){ if(m.type==='nhap' && m.date<start) add('152', m.lines.reduce(function(s,l){return s+l.qty*l.price;},0)); });
  return O;
}

/* ----- Dữ liệu mẫu kế toán ----- */
function seedAcct(S){
  S.acct = {
    start:'2026-01-01', lockedTo:'', seq:{},
    accounts: ACCOUNTS.map(function(a){ return {no:a[0], name:a[1], parent:a[2]||''}; }),
    banks:[{id:'vcb',name:'Vietcombank – CN Thành Công',no:'0451000123456'},{id:'tcb',name:'Techcombank – CN Cầu Giấy',no:'19036688990011'}],
    bankOpening:{vcb:900000000, tcb:300000000},
    opening:{'1111':50000000,'1121':1200000000,'4111':-1000000000,'4211':-250000000},
    suppliers:[{id:'ncc1',name:'Công ty CP Đầu tư Tòa nhà Đông Đô',tax:'0101234567',note:'Thuê văn phòng, phòng học'},{id:'ncc2',name:'Công ty TNHH Quảng cáo Trực tuyến Sao Việt',tax:'0108765432',note:'Quảng cáo tuyển sinh'},{id:'ncc3',name:'Công ty TNHH Văn phòng phẩm Hồng Phát',tax:'0105556667',note:'Văn phòng phẩm'},{id:'ncc4',name:'Công ty CP Thế Giới Số Trần Anh',tax:'0101111222',note:'Máy tính, thiết bị CNTT'},{id:'ncc5',name:'Công ty CP Viễn thông FPT',tax:'0101778163',note:'Internet'},{id:'ncc6',name:'Công ty TNHH Dịch vụ Vệ sinh Hoàn Mỹ',tax:'0106665554',note:'Vệ sinh văn phòng'},{id:'ncc7',name:'Công ty CP Dịch vụ Bảo vệ Long Hải',tax:'0102223334',note:'Bảo vệ'},{id:'ncc8',name:'Công ty TNHH Bất động sản Phú Nhuận',tax:'0312345678',note:'Thuê phòng học Quận 3'},{id:'ncc9',name:'Công ty TNHH Kỹ thuật Hòa Phát',tax:'0107654321',note:'Bảo trì điều hòa, máy chiếu'},{id:'ncc10',name:'Công ty CP Phong Vũ',tax:'0304998358',note:'Máy tính, linh kiện'}],
    customers:[{id:'kh1',name:'Công ty CP Công nghệ Ánh Dương',tax:'0109998887',note:'Đào tạo doanh nghiệp (B2B)'}],
    vouchers:[]
  };
  var V=S.acct.vouchers;
  function add(v){ v.id='v'+(V.length+1); v.no=nextNo(S,v.type); v.by='Dữ liệu mẫu'; V.push(v); return v; }
  for(var m='2026-01'; m<='2026-11'; m=addMonths(m+'-01',1).slice(0,7)){
    var t=m.slice(5)+'/'+m.slice(0,4);
    add({type:'MDV',date:m+'-01',reason:'Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)',p:{k:'ncc',id:'ncc1'},desc:'Tiền thuê văn phòng & phòng học tháng '+t,posted:true,lines:[{dr:'6427',cr:'331',amt:18000000,desc:'Thuê mặt bằng tháng '+t},{dr:'1331',cr:'331',amt:1800000,desc:'Thuế GTGT 10%'}]});
    add({type:'MDV',date:m+'-05',reason:'Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)',p:{k:'ncc',id:'ncc2'},desc:'Quảng cáo tuyển sinh tháng '+t,posted:true,lines:[{dr:'6417',cr:'331',amt:8000000,desc:'Quảng cáo trực tuyến tháng '+t},{dr:'1331',cr:'331',amt:800000,desc:'Thuế GTGT 10%'}]});
    if(m<'2026-11'){
      add({type:'UNC',date:m+'-10',reason:'Trả tiền nhà cung cấp',p:{k:'ncc',id:'ncc1'},bank:'vcb',desc:'Trả tiền thuê tháng '+t,posted:true,lines:[{dr:'331',cr:'1121',crB:'vcb',amt:19800000,desc:'Trả tiền thuê tháng '+t}]});
      add({type:'UNC',date:m+'-15',reason:'Trả tiền nhà cung cấp',p:{k:'ncc',id:'ncc2'},bank:'tcb',desc:'Trả tiền quảng cáo tháng '+t,posted:true,lines:[{dr:'331',cr:'1121',crB:'tcb',amt:8800000,desc:'Trả tiền quảng cáo tháng '+t}]});
    }
  }
  add({type:'BDV',date:'2026-10-20',reason:'Bán dịch vụ đào tạo doanh nghiệp',p:{k:'kh',id:'kh1'},desc:'Đào tạo Java cho nhân viên Ánh Dương (HĐ 12/2026)',posted:true,lines:[{dr:'131',cr:'5113',amt:120000000,desc:'Khóa Java doanh nghiệp – 20 học viên'}]});
  add({type:'NTTK',date:'2026-11-10',reason:'Thu tiền khách hàng',p:{k:'kh',id:'kh1'},bank:'vcb',desc:'Ánh Dương thanh toán đợt 1',posted:true,lines:[{dr:'1121',drB:'vcb',cr:'131',amt:60000000,desc:'Thu đợt 1 hợp đồng đào tạo'}]});
  add({type:'NTTK',date:'2026-10-31',reason:'Thu lãi tiền gửi',p:null,bank:'vcb',desc:'Lãi tiền gửi tháng 10',posted:true,lines:[{dr:'1121',drB:'vcb',cr:'515',amt:1250000,desc:'Lãi tiền gửi không kỳ hạn'}]});
  add({type:'PT',date:'2026-09-02',reason:'Rút tiền gửi về nhập quỹ',p:null,bank:'vcb',desc:'Rút tiền về quỹ chi tiêu',posted:true,lines:[{dr:'1111',cr:'1121',crB:'vcb',amt:30000000,desc:'Rút tiền gửi về nhập quỹ'}]});
  add({type:'PC',date:'2026-11-12',reason:'Chi mua văn phòng phẩm',p:{k:'ncc',id:'ncc3'},desc:'Mua giấy, bút, mực in',posted:true,lines:[{dr:'6423',cr:'1111',amt:3850000,desc:'Văn phòng phẩm tháng 11'}]});
  add({type:'PC',date:'2026-11-18',reason:'Tạm ứng cho nhân viên',p:{k:'nv',id:'e6'},desc:'Tạm ứng đi khảo sát đối tác tại Đà Nẵng',posted:true,lines:[{dr:'141',cr:'1111',amt:10000000,desc:'Tạm ứng công tác'}]});
  add({type:'PC',date:'2026-11-25',reason:'Chi khác',p:null,desc:'Chi tiếp khách đối tác trường',posted:false,lines:[{dr:'6428',cr:'1111',amt:2400000,desc:'Tiếp khách'}]});
  for(var a='2026-04'; a<='2026-10'; a=addMonths(a+'-01',1).slice(0,7)) putSystemVoucher(S, buildAllocation(S,a));
  putSystemVoucher(S, buildPayrollVoucher(S,'2026-10'));
  var pay=buildSalaryPayment(S,'2026-10','vcb','2026-11-05'); pay.no=nextNo(S,'UNC'); pay.posted=true; pay.by='Dữ liệu mẫu'; putSystemVoucher(S,pay);
  if(S.hc){
    var O=hcOpening(S,S.acct.start), tot=0; Object.keys(O).forEach(function(k){ S.acct.opening[k]=(S.acct.opening[k]||0)+O[k]; tot+=O[k]; }); S.acct.opening['4111']-=tot;
    S.hc.assets.filter(function(a){return a.buyDate>=S.acct.start && a.buyDate<'2026-11-01';}).forEach(function(a){
      var amt=a.cost, vat=Math.round(amt/10);
      add({type:'MDV',date:a.buyDate,reason:'Mua hàng hóa, vật tư, tài sản (từ Hành chính)',p:{k:'ncc',id:a.supplier},desc:'Mua '+a.name+' ('+a.code+')',posted:true,from:'hc',lines:[{dr:assetAcc(a),cr:'331',amt:amt,desc:a.name},{dr:'1331',cr:'331',amt:vat,desc:'Thuế GTGT 10%'}]});
      add({type:'UNC',date:addDaysISO(a.buyDate,7),reason:'Trả tiền nhà cung cấp',p:{k:'ncc',id:a.supplier},bank:'vcb',desc:'Thanh toán '+a.name,posted:true,lines:[{dr:'331',cr:'1121',crB:'vcb',amt:amt+vat,desc:'Thanh toán '+a.code}]});
    });
    var po=S.hc.purchases.find(function(p){return p.status==='Đã nhận hàng';});
    if(po){ var pv=purchaseVoucher(S,po,po.receivedAt); add(pv); po.voucherId=pv.id; po.status='Chờ thanh toán'; po.log.push({date:po.receivedAt,text:'Nhận hàng, nhập kho'},{date:po.receivedAt,text:'Gửi đề nghị thanh toán sang kế toán ('+pv.no+')'}); }
    for(var h='2026-01'; h<='2026-10'; h=addMonths(h+'-01',1).slice(0,7)) putSystemVoucher(S, buildHcVoucher(S,h));
  }
  for(var c='2026-01'; c<='2026-10'; c=addMonths(c+'-01',1).slice(0,7)) putSystemVoucher(S, buildClosing(S,c));
  S.acct.lockedTo='2026-09';
  return S;
}

if(typeof module!=='undefined'&&module.exports){ module.exports={ASSET_STATUS:ASSET_STATUS,ASSET_GROUPS:ASSET_GROUPS,ROOM_TYPES:ROOM_TYPES,CONTRACT_TYPES:CONTRACT_TYPES,INCIDENT_STATUS:INCIDENT_STATUS,PURCHASE_KINDS:PURCHASE_KINDS,DOW:DOW,APPROVER:APPROVER,ym:ym,monthsBetween:monthsBetween,hcNo:hcNo,hcRoom:hcRoom,hcItem:hcItem,isTscd:isTscd,depStart:depStart,depMonthly:depMonthly,depTo:depTo,depInMonth:depInMonth,assetBook:assetBook,depSchedule:depSchedule,assetAcc:assetAcc,hcCostAcc:hcCostAcc,deptBlock:deptBlock,avgPrice:avgPrice,stock:stock,lowStock:lowStock,issueValue:issueValue,nxt:nxt,deptUsage:deptUsage,purchaseTotal:purchaseTotal,approvalLevels:approvalLevels,contractNext:contractNext,contractAlerts:contractAlerts,addDaysISO:addDaysISO,maintDue:maintDue,classSessions:classSessions,roomEvents:roomEvents,overlaps:overlaps,bookingConflicts:bookingConflicts,auditResult:auditResult,buildHcVoucher:buildHcVoucher,purchaseVoucher:purchaseVoucher,contractVoucher:contractVoucher,hcCosts:hcCosts,seedHC:seedHC,hcOpening:hcOpening,scopeBlocks:scopeBlocks,migrateRoles:migrateRoles,SCOPE_OPTS:SCOPE_OPTS,TERM_REASONS:TERM_REASONS,TERM_BY:TERM_BY,termSuggest:termSuggest,misaMode:misaMode,parseGrid:parseGrid,parseMoney:parseMoney,misaHeader:misaHeader,misaAcc:misaAcc,misaVType:misaVType,misaPartner:misaPartner,misaPlan:misaPlan,misaRecon:misaRecon,misaSample:misaSample,HE:HE,HE_DESC:HE_DESC,HE_SEED:HE_SEED,heList:heList,heOf:heOf,classHe:classHe,ensureCatalog:ensureCatalog,INT_FIELDS:INT_FIELDS,INT_KINDS:INT_KINDS,INT_SOURCES_SEED:INT_SOURCES_SEED,guessMap:guessMap,parseTable:parseTable,flatVal:flatVal,normPhone:normPhone,normDate:normDate,normalizeRows:normalizeRows,findStudent:findStudent,importPlan:importPlan,lmsInactive:lmsInactive,demoPull:demoPull,PROGRAM_GROUPS:PROGRAM_GROUPS,PROGRAMS_SEED:PROGRAMS_SEED,programHe:programHe,TRANSITIONS:TRANSITIONS,QUIT_REASONS:QUIT_REASONS,AGING:AGING,statusEvents:statusEvents,studentStats:studentStats,receivableAging:receivableAging,upcomingDue:upcomingDue,debtBy:debtBy,financeTrend:financeTrend,expenseMix:expenseMix,collectedByProgram:collectedByProgram,BLOCKS:BLOCKS,STATUSES:STATUSES,PLANS:PLANS,BONUS_TYPES:BONUS_TYPES,PERMS:PERMS,allPerms:allPerms,seed:seed,seedAuth:seedAuth,userPerms:userPerms,visibleEnrollment:visibleEnrollment,addMonths:addMonths,daysBetween:daysBetween,prevMonth:prevMonth,makeInstallments:makeInstallments,netPaid:netPaid,grossPaid:grossPaid,enrollmentState:enrollmentState,commissions:commissions,policyFor:policyFor,lookup:lookup,proposeRank:proposeRank,rankRow:rankRow,pitTax:pitTax,payroll:payroll,ACCOUNTS:ACCOUNTS,VTYPES:VTYPES,REASONS:REASONS,PARTNER_KINDS:PARTNER_KINDS,COST_ACC:COST_ACC,BH_RATES:BH_RATES,SYS_SOURCES:SYS_SOURCES,monthEnd:monthEnd,acctOf:acctOf,isLeaf:isLeaf,accNature:accNature,partnerReq:partnerReq,isLocked:isLocked,partnerName:partnerName,nextNo:nextNo,voucherTotal:voucherTotal,autoVouchers:autoVouchers,allVouchers:allVouchers,postedLines:postedLines,balances:balances,accBalance:accBalance,accountBook:accountBook,partnerLedger:partnerLedger,negativeMoney:negativeMoney,revenueSchedule:revenueSchedule,buildAllocation:buildAllocation,buildPayrollVoucher:buildPayrollVoucher,buildSalaryPayment:buildSalaryPayment,buildClosing:buildClosing,putSystemVoucher:putSystemVoucher,sysVoucher:sysVoucher,incomeStatement:incomeStatement,seedAcct:seedAcct,periodActivity:periodActivity}; }
