/* Logic nghiệp vụ dùng chung cho server (Node) và trình duyệt.
   KHÔNG truy cập DOM / localStorage ở đây. */
/* ====================== DỮ LIỆU & LOGIC (thuần, không phụ thuộc giao diện) ====================== */
var BLOCKS = {kd:'Kinh doanh', dt:'Đào tạo', tg:'Trợ giảng', mkt:'PR – Marketing', bo:'BO / Vận hành & hỗ trợ'};
var STATUSES = ['Đã đặt cọc','Đang học','Bảo lưu','Thôi học','Hoàn thành'];
var PLANS = {full:{name:'Thu 1 lần',parts:[[100,0]]}, d2:{name:'2 đợt 50 – 50% (cách 2 tháng)',parts:[[50,0],[50,2]]}, d3:{name:'3 đợt 30 – 30 – 40% (hằng tháng)',parts:[[30,0],[30,1],[40,2]]}};
/* Trạng thái được phép chuyển sang (đã đặt cọc → đang học → bảo lưu / thôi học / hoàn thành; thôi học có thể quay lại học) */
var TRANSITIONS = {'Đã đặt cọc':['Đang học','Thôi học'], 'Đang học':['Bảo lưu','Thôi học','Hoàn thành'], 'Bảo lưu':['Đang học','Thôi học'], 'Thôi học':['Đang học'], 'Hoàn thành':[]};
var QUIT_REASONS = ['Khó khăn tài chính','Không theo kịp chương trình','Bận công việc / chuyển chỗ ở','Sức khỏe / gia đình','Không hài lòng chất lượng','Khác'];
var BONUS_TYPES = ['Lương vượt KPI / TOP xuất sắc','Lương thưởng bù cuối năm','Phụ cấp quản lý team / công việc đặc thù'];

/* ----- Phân quyền ----- */
var PERMS = [
  ['Tổng quan',[['dash.view','Xem tổng quan điều hành']]],
  ['Học viên & công nợ',[['hv.view','Xem học viên & công nợ'],['hv.all','Xem học viên của mọi tư vấn viên'],['hv.enroll','Ghi danh học viên'],['hv.receipt','Tạo phiếu thu'],['hv.status','Đổi trạng thái học viên'],['hv.refund','Hoàn học phí']]],
  ['Hoa hồng tư vấn',[['hh.view','Xem hoa hồng'],['hh.all','Xem hoa hồng của mọi người'],['hh.approve','Duyệt hoa hồng']]],
  ['Nhân sự & lương',[['ns.view','Xem hồ sơ nhân sự'],['ns.edit','Thêm / sửa hồ sơ nhân sự'],['ph.view','Xem phân hạng tháng'],['ph.edit','Nhập KPI, điều chỉnh hạng'],['ph.lock','Chốt / mở lại phân hạng'],['bl.view','Xem bảng lương'],['bl.export','Xuất bảng lương'],['p3.view','Xem thưởng P3 & phạt'],['p3.create','Tạo đợt P3, ghi phạt'],['p3.approve','Duyệt đợt P3'],['cc.view','Xem cơ chế lương'],['cc.edit','Soạn bản nháp cơ chế lương'],['cc.activate','Duyệt & kích hoạt cơ chế lương']]],
  ['Tài chính – Kế toán',[['kt.view','Xem chứng từ, sổ quỹ, tiền gửi, công nợ'],['kt.voucher','Lập / sửa chứng từ (chưa ghi sổ)'],['kt.post','Ghi sổ / bỏ ghi chứng từ'],['kt.close','Nghiệp vụ cuối kỳ: phân bổ doanh thu, hạch toán lương, kết chuyển lãi lỗ'],['kt.lock','Khóa / mở khóa sổ kỳ kế toán'],['kt.report','Xem sổ sách & báo cáo tài chính'],['kt.catalog','Sửa danh mục kế toán (tài khoản, ngân hàng, nhà cung cấp, khách hàng)']]],
  ['Hệ thống',[['sys.settings','Sửa tham số hệ thống'],['sys.users','Quản lý tài khoản & phân quyền'],['sys.data','Xuất / nhập / khôi phục dữ liệu'],['sys.audit','Xem nhật ký hoạt động']]]
];
function allPerms(){ var a=[]; PERMS.forEach(function(g){ g[1].forEach(function(p){ a.push(p[0]); }); }); return a; }
function seedAuth(S){
  S.roles = {
    admin:{name:'Quản trị viên',locked:true,desc:'Toàn quyền, quản lý tài khoản',perms:allPerms()},
    bgd:{name:'Ban giám đốc',desc:'Xem toàn bộ, duyệt hoa hồng, P3, phân hạng, cơ chế lương',perms:['dash.view','hv.view','hv.all','hh.view','hh.all','hh.approve','ns.view','ph.view','ph.lock','bl.view','bl.export','p3.view','p3.approve','cc.view','cc.activate','sys.audit','kt.view','kt.report']},
    ktt:{name:'Kế toán trưởng',desc:'Học phí, hoa hồng, ghi sổ, cuối kỳ, khóa sổ kế toán',perms:['dash.view','hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hv.refund','hh.view','hh.all','hh.approve','bl.view','bl.export','p3.view','cc.view','sys.settings','sys.audit','kt.view','kt.voucher','kt.post','kt.close','kt.lock','kt.report','kt.catalog']},
    kt:{name:'Kế toán viên',desc:'Ghi danh, thu tiền, lập chứng từ thu chi (chưa ghi sổ)',perms:['hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hh.view','hh.all','kt.view','kt.voucher','kt.report']},
    hcns:{name:'Trưởng phòng HCNS',desc:'Nhân sự, phân hạng, bảng lương, soạn cơ chế lương',perms:['dash.view','ns.view','ns.edit','ph.view','ph.edit','ph.lock','bl.view','bl.export','p3.view','p3.create','cc.view','cc.edit','hh.view','hh.all']},
    cb:{name:'Chuyên viên C&B',desc:'Hồ sơ, KPI, bảng lương (không chốt, không duyệt)',perms:['ns.view','ns.edit','ph.view','ph.edit','bl.view','p3.view','p3.create','cc.view']},
    tk:{name:'Trưởng khối',desc:'Nhập KPI và điều chỉnh hạng cho khối mình phụ trách',perms:['ph.view','ph.edit']},
    tvv:{name:'Tư vấn viên',desc:'Chỉ học viên mình tư vấn: ghi danh, xem công nợ, hoa hồng của mình',perms:['hv.view','hv.enroll','hh.view']}
  };
  S.users = [
    {id:'u1',name:'Quản trị hệ thống',email:'admin@rikkei.edu.vn',roles:['admin'],empId:'',active:true},
    {id:'u2',name:'Ban Giám đốc',email:'bgd@rikkei.edu.vn',roles:['bgd'],empId:'',active:true},
    {id:'u3',name:'Nguyễn Văn Long',email:'long.nv@rikkei.edu.vn',roles:['ktt'],empId:'e11',active:true},
    {id:'u4',name:'Kim Oanh',email:'oanh.k@rikkei.edu.vn',roles:['kt'],empId:'',active:true},
    {id:'u5',name:'Đỗ Thu Hà',email:'ha.dt@rikkei.edu.vn',roles:['hcns'],empId:'e12',active:true},
    {id:'u6',name:'Trần Quốc Bảo',email:'bao.tq@rikkei.edu.vn',roles:['tvv','tk'],empId:'e1',blockScope:'kd',active:true},
    {id:'u7',name:'Trần Thị Mai',email:'mai.tt@rikkei.edu.vn',roles:['tvv'],empId:'e2',active:true},
    {id:'u8',name:'Nguyễn Thu Trang',email:'trang.nt@rikkei.edu.vn',roles:['tvv'],empId:'e3',active:true}
  ];
  S.audit = [];
  return S;
}
function userPerms(S, u){ var p={}; if(!u) return p; (u.roles||[]).forEach(function(r){ var R=S.roles[r]; if(R) R.perms.forEach(function(k){ p[k]=true; }); }); return p; }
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
    programs:[
      {id:'p1',months:6,name:'Java Backend Full-skill',type:'Ngắn hạn',price:50000000},
      {id:'p2',months:9,name:'BrSE IT',type:'Ngắn hạn',price:58000000},
      {id:'p3',months:6,name:'Tiếng Nhật JLPT N2',type:'Ngắn hạn',price:12000000},
      {id:'p4',months:4,name:'Data Analysis',type:'Ngắn hạn',price:40000000},
      {id:'p5',months:5,name:'Cử nhân CNTT (PTIT) – 1 học kỳ',type:'Dài hạn',price:32000000},
      {id:'p6',months:3,name:'AI Builder',type:'Ngắn hạn',price:28000000}],
    classes:[
      {id:'c1',code:'JV2408',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2026-08-05'},
      {id:'c2',code:'JV2412',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2027-01-05'},
      {id:'c3',code:'BR2405',programId:'p2',branch:'TP.HCM – Quận 3',start:'2026-05-10'},
      {id:'c4',code:'JP2412',programId:'p3',branch:'TP.HCM – Bình Thạnh',start:'2026-12-12'},
      {id:'c5',code:'DA2410',programId:'p4',branch:'Hà Nội – Thanh Xuân',start:'2026-10-20'},
      {id:'c6',code:'K2025-HK3',programId:'p5',branch:'Hà Nội – Cầu Giấy',start:'2026-09-01'},
      {id:'c7',code:'AI2407',programId:'p6',branch:'Hà Nội – Thanh Xuân',start:'2026-07-15'},
      {id:'c8',code:'DA2403',programId:'p4',branch:'Hà Nội – Thanh Xuân',start:'2026-03-02'}],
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
  enroll('Nguyễn Hoàng Nam','0901222333','c8',0,'full',[{empId:'e1',pct:100}],'Hoàn thành','2026-02-10',[['2026-02-12',40000000]],{hist:[{date:'2026-03-02',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-07-03',from:'Đang học',to:'Hoàn thành',reason:'Hoàn thành khóa, đạt chứng chỉ'}]});
  enroll('Lê Phương Thảo','0902333444','c8',10,'d2',[{empId:'e2',pct:100}],'Hoàn thành','2026-02-18',[['2026-02-20',18000000],['2026-04-25',18000000]],{hist:[{date:'2026-03-02',from:'Đã đặt cọc',to:'Đang học',reason:'Khai giảng'},{date:'2026-07-03',from:'Đang học',to:'Hoàn thành',reason:'Hoàn thành khóa'}]});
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
  S.rankings['2026-11']={locked:false,rows:{e1:{kpi:137},e2:{kpi:106},e3:{kpi:99,final:'L2',reason:'Kèm cặp 2 nhân sự mới'},e4:{kpi:80},e5:{kpi:58},e6:{kpi:98},e7:{kpi:112},e8:{kpi:96},e9:{kpi:85},e10:{kpi:105,cost:92},e11:{},e12:{}}};
  S.rankings['2026-10']={locked:true,rows:{e1:{kpi:104,final:'L2'},e2:{kpi:101,final:'L2'},e3:{kpi:88,final:'L3'},e4:{kpi:84,final:'L3'},e5:{kpi:82,final:'L3'},e6:{kpi:96,final:'L3'},e7:{kpi:101,final:'L2'},e8:{kpi:100,final:'L2'},e9:{kpi:90,final:'L3'},e10:{kpi:95,cost:97,final:'L3'},e11:{final:'L3'},e12:{final:'L3'}}};
  S.commissionApprovals['2026-10']=true;
  S.bonuses.push({id:'b1',name:'TOP xuất sắc tuyển sinh T11',type:BONUS_TYPES[0],month:'2026-11',status:'Đã duyệt',lines:[{empId:'e1',amount:2000000}]});
  S.bonuses.push({id:'b2',name:'Vượt KPI lớp JV2408',type:BONUS_TYPES[0],month:'2026-11',status:'Chờ duyệt',lines:[{empId:'e6',amount:1000000}]});
  S.penalties.push({id:'pn1',empId:'e5',month:'2026-11',amount:200000,reason:'Đi muộn 2 lần'});
  S.settings.brand='#0E7C66';
  seedAuth(S);
  seedAcct(S);
  return S;
}

/* ----- Học phí & công nợ ----- */
function netPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id;}).reduce(function(a,r){return a+(r.kind==='hoan'?-r.amount:r.amount);},0); }
function grossPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id && r.kind!=='hoan';}).reduce(function(a,r){return a+r.amount;},0); }
function enrollmentState(S, en, today){
  var paid=grossPaid(S,en), net=netPaid(S,en), left=paid, inst=en.installments.map(function(i){ var p=Math.min(i.amount,Math.max(0,left)); left-=p; return {no:i.no,due:i.due,amount:i.amount,paid:p,rest:i.amount-p}; });
  var closed = en.status==='Thôi học'; // Hoàn thành mà chưa đóng đủ vẫn còn nợ
  var debt = closed ? 0 : Math.max(0, en.payable-paid);
  var frozen = en.status==='Bảo lưu';
  var next = closed ? null : inst.find(function(i){return i.rest>0;}) || null;
  var overdueAmt=0, overdueDays=0;
  if(!closed && !frozen){ inst.forEach(function(i){ if(i.rest>0 && i.due<today){ overdueAmt+=i.rest; overdueDays=Math.max(overdueDays, daysBetween(i.due,today)); } }); }
  return {paid:paid, net:net, debt:debt, inst:inst, next:next, overdueAmt:overdueAmt, overdueDays:overdueDays, refunded:paid-net};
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
  months.forEach(function(m){ flow[m]={'Ghi danh mới':0,'Bảo lưu':0,'Thôi học':0,'Hoàn thành':0}; });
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
  });
  var total=S.enrollments.filter(function(en){return !filter||filter(en);}).length, active=by['Đang học']+by['Đã đặt cọc'];
  var reasons={}; quit.forEach(function(q){ reasons[q.reason]=(reasons[q.reason]||0)+1; });
  reserve.sort(function(a,b){ return (a.left===null?1e9:a.left)-(b.left===null?1e9:b.left); });
  quit.sort(function(a,b){ return a.date<b.date?1:-1; });
  return {by:by, total:total, active:active, flow:flow, reserve:reserve, quit:quit, reasons:reasons, lost:lost,
    quitRate: total? by['Thôi học']/total : 0, reserveRate: total? by['Bảo lưu']/total : 0};
}
/* Tuổi nợ học phí: chia phần còn phải đóng của từng đợt theo số ngày quá hạn */
var AGING = [['nd','Chưa đến hạn'],['a30','Quá hạn 1–30 ngày'],['a60','31–60 ngày'],['a90','61–90 ngày'],['a90p','Trên 90 ngày'],['bl','Đang bảo lưu (tạm dừng)']];
function receivableAging(S, today, filter){
  var B={}, rows=[]; AGING.forEach(function(a){ B[a[0]]={amt:0,n:0}; });
  S.enrollments.forEach(function(en){
    if(filter && !filter(en)) return; if(en.status==='Thôi học') return;
    var st=enrollmentState(S,en,today), seen={};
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
    if(filter && !filter(en)) return; if(en.status==='Thôi học'||en.status==='Bảo lưu') return;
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
  MDV:[['Mua dịch vụ (thuê nhà, quảng cáo, dịch vụ khác)','6427','ncc']],
  BDV:[['Bán dịch vụ đào tạo doanh nghiệp','5113','kh']],
  NVK:[['Nghiệp vụ khác','','']]
};
var PARTNER_KINDS = {nv:'Nhân viên', ncc:'Nhà cung cấp', kh:'Khách hàng', hv:'Học viên'};
var PARTNER_ACC = {'131':'kh','331':'ncc','141':'nv','334':'nv'}; // tài khoản bắt buộc chọn đối tượng
var COST_ACC = {kd:'6411', mkt:'6411', dt:'154', tg:'154', bo:'6421'}; // chi phí lương theo khối
var BH_RATES = {nld:[['3383',8],['3384',1.5],['3386',1]], dn:[['3383',17.5],['3384',3],['3386',1],['3382',2]]};
var SYS_SOURCES = {hocphi:'Học phí', alloc:'Phân bổ doanh thu', payroll:'Hạch toán lương', salarypay:'Trả lương', close:'Kết chuyển lãi lỗ'};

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
  S.receipts.forEach(function(r){
    if(r.date<S.acct.start) return;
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
  if(['Thôi học','Hoàn thành'].indexOf(en.status)<0) return null;
  var d=null; (en.log||[]).forEach(function(l){ if(/Thôi học|Hoàn thành/.test(l.text)) d=l.date; });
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

/* ----- Dữ liệu mẫu kế toán ----- */
function seedAcct(S){
  S.acct = {
    start:'2026-01-01', lockedTo:'', seq:{},
    accounts: ACCOUNTS.map(function(a){ return {no:a[0], name:a[1], parent:a[2]||''}; }),
    banks:[{id:'vcb',name:'Vietcombank – CN Thành Công',no:'0451000123456'},{id:'tcb',name:'Techcombank – CN Cầu Giấy',no:'19036688990011'}],
    bankOpening:{vcb:900000000, tcb:300000000},
    opening:{'1111':50000000,'1121':1200000000,'4111':-1000000000,'4211':-250000000},
    suppliers:[{id:'ncc1',name:'Công ty CP Đầu tư Tòa nhà Đông Đô',tax:'0101234567',note:'Thuê văn phòng, phòng học'},{id:'ncc2',name:'Công ty TNHH Quảng cáo Trực tuyến Sao Việt',tax:'0108765432',note:'Quảng cáo tuyển sinh'},{id:'ncc3',name:'Công ty TNHH Văn phòng phẩm Hồng Phát',tax:'0105556667',note:'Văn phòng phẩm'}],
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
  for(var c='2026-01'; c<='2026-10'; c=addMonths(c+'-01',1).slice(0,7)) putSystemVoucher(S, buildClosing(S,c));
  S.acct.lockedTo='2026-09';
  return S;
}

if(typeof module!=='undefined'&&module.exports){ module.exports={TRANSITIONS:TRANSITIONS,QUIT_REASONS:QUIT_REASONS,AGING:AGING,statusEvents:statusEvents,studentStats:studentStats,receivableAging:receivableAging,upcomingDue:upcomingDue,debtBy:debtBy,financeTrend:financeTrend,expenseMix:expenseMix,collectedByProgram:collectedByProgram,BLOCKS:BLOCKS,STATUSES:STATUSES,PLANS:PLANS,BONUS_TYPES:BONUS_TYPES,PERMS:PERMS,allPerms:allPerms,seed:seed,seedAuth:seedAuth,userPerms:userPerms,visibleEnrollment:visibleEnrollment,addMonths:addMonths,daysBetween:daysBetween,prevMonth:prevMonth,makeInstallments:makeInstallments,netPaid:netPaid,grossPaid:grossPaid,enrollmentState:enrollmentState,commissions:commissions,policyFor:policyFor,lookup:lookup,proposeRank:proposeRank,rankRow:rankRow,pitTax:pitTax,payroll:payroll,ACCOUNTS:ACCOUNTS,VTYPES:VTYPES,REASONS:REASONS,PARTNER_KINDS:PARTNER_KINDS,COST_ACC:COST_ACC,BH_RATES:BH_RATES,SYS_SOURCES:SYS_SOURCES,monthEnd:monthEnd,acctOf:acctOf,isLeaf:isLeaf,accNature:accNature,partnerReq:partnerReq,isLocked:isLocked,partnerName:partnerName,nextNo:nextNo,voucherTotal:voucherTotal,autoVouchers:autoVouchers,allVouchers:allVouchers,postedLines:postedLines,balances:balances,accBalance:accBalance,accountBook:accountBook,partnerLedger:partnerLedger,negativeMoney:negativeMoney,revenueSchedule:revenueSchedule,buildAllocation:buildAllocation,buildPayrollVoucher:buildPayrollVoucher,buildSalaryPayment:buildSalaryPayment,buildClosing:buildClosing,putSystemVoucher:putSystemVoucher,sysVoucher:sysVoucher,incomeStatement:incomeStatement,seedAcct:seedAcct,periodActivity:periodActivity}; }
