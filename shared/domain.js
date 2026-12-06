/* Logic nghiệp vụ dùng chung cho server (Node) và trình duyệt.
   KHÔNG truy cập DOM / localStorage ở đây. */
/* ====================== DỮ LIỆU & LOGIC (thuần, không phụ thuộc giao diện) ====================== */
var BLOCKS = {kd:'Kinh doanh', dt:'Đào tạo', tg:'Trợ giảng', mkt:'PR – Marketing', bo:'BO / Vận hành & hỗ trợ'};
var STATUSES = ['Đã đặt cọc','Đang học','Bảo lưu','Thôi học','Hoàn thành'];
var PLANS = {full:{name:'Thu 1 lần',parts:[[100,0]]}, d2:{name:'2 đợt 50 – 50% (cách 2 tháng)',parts:[[50,0],[50,2]]}, d3:{name:'3 đợt 30 – 30 – 40% (hằng tháng)',parts:[[30,0],[30,1],[40,2]]}};
var BONUS_TYPES = ['Lương vượt KPI / TOP xuất sắc','Lương thưởng bù cuối năm','Phụ cấp quản lý team / công việc đặc thù'];

/* ----- Phân quyền ----- */
var PERMS = [
  ['Tổng quan',[['dash.view','Xem tổng quan điều hành']]],
  ['Học viên & công nợ',[['hv.view','Xem học viên & công nợ'],['hv.all','Xem học viên của mọi tư vấn viên'],['hv.enroll','Ghi danh học viên'],['hv.receipt','Tạo phiếu thu'],['hv.status','Đổi trạng thái học viên'],['hv.refund','Hoàn học phí']]],
  ['Hoa hồng tư vấn',[['hh.view','Xem hoa hồng'],['hh.all','Xem hoa hồng của mọi người'],['hh.approve','Duyệt hoa hồng']]],
  ['Nhân sự & lương',[['ns.view','Xem hồ sơ nhân sự'],['ns.edit','Thêm / sửa hồ sơ nhân sự'],['ph.view','Xem phân hạng tháng'],['ph.edit','Nhập KPI, điều chỉnh hạng'],['ph.lock','Chốt / mở lại phân hạng'],['bl.view','Xem bảng lương'],['bl.export','Xuất bảng lương'],['p3.view','Xem thưởng P3 & phạt'],['p3.create','Tạo đợt P3, ghi phạt'],['p3.approve','Duyệt đợt P3'],['cc.view','Xem cơ chế lương'],['cc.edit','Soạn bản nháp cơ chế lương'],['cc.activate','Duyệt & kích hoạt cơ chế lương']]],
  ['Hệ thống',[['sys.settings','Sửa tham số hệ thống'],['sys.users','Quản lý tài khoản & phân quyền'],['sys.data','Xuất / nhập / khôi phục dữ liệu'],['sys.audit','Xem nhật ký hoạt động']]]
];
function allPerms(){ var a=[]; PERMS.forEach(function(g){ g[1].forEach(function(p){ a.push(p[0]); }); }); return a; }
function seedAuth(S){
  S.roles = {
    admin:{name:'Quản trị viên',locked:true,desc:'Toàn quyền, quản lý tài khoản',perms:allPerms()},
    bgd:{name:'Ban giám đốc',desc:'Xem toàn bộ, duyệt hoa hồng, P3, phân hạng, cơ chế lương',perms:['dash.view','hv.view','hv.all','hh.view','hh.all','hh.approve','ns.view','ph.view','ph.lock','bl.view','bl.export','p3.view','p3.approve','cc.view','cc.activate','sys.audit']},
    ktt:{name:'Kế toán trưởng',desc:'Học phí, công nợ, hoàn phí, duyệt hoa hồng',perms:['dash.view','hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hv.refund','hh.view','hh.all','hh.approve','bl.view','bl.export','p3.view','cc.view','sys.settings','sys.audit']},
    kt:{name:'Kế toán viên',desc:'Ghi danh, thu tiền, theo dõi công nợ',perms:['hv.view','hv.all','hv.enroll','hv.receipt','hv.status','hh.view','hh.all']},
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
      {id:'p1',name:'Java Backend Full-skill',type:'Ngắn hạn',price:50000000},
      {id:'p2',name:'BrSE IT',type:'Ngắn hạn',price:58000000},
      {id:'p3',name:'Tiếng Nhật JLPT N2',type:'Ngắn hạn',price:12000000},
      {id:'p4',name:'Data Analysis',type:'Ngắn hạn',price:40000000},
      {id:'p5',name:'Cử nhân CNTT (PTIT) – 1 học kỳ',type:'Dài hạn',price:32000000},
      {id:'p6',name:'AI Builder',type:'Ngắn hạn',price:28000000}],
    classes:[
      {id:'c1',code:'JV2408',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2026-08-05'},
      {id:'c2',code:'JV2412',programId:'p1',branch:'Hà Nội – Cầu Giấy',start:'2027-01-05'},
      {id:'c3',code:'BR2405',programId:'p2',branch:'TP.HCM – Quận 3',start:'2026-05-10'},
      {id:'c4',code:'JP2412',programId:'p3',branch:'TP.HCM – Bình Thạnh',start:'2026-12-12'},
      {id:'c5',code:'DA2410',programId:'p4',branch:'Hà Nội – Thanh Xuân',start:'2026-10-20'},
      {id:'c6',code:'K2025-HK3',programId:'p5',branch:'Hà Nội – Cầu Giấy',start:'2026-09-01'},
      {id:'c7',code:'AI2407',programId:'p6',branch:'Hà Nội – Thanh Xuân',start:'2026-07-15'}],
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
  function enroll(name, phone, classId, disc, plan, cons, status, created, pays){
    n++; var sid='s'+n, c=S.classes.find(function(x){return x.id===classId;}), p=S.programs.find(function(x){return x.id===c.programId;});
    S.students.push({id:sid,code:'HV'+String(900+n).padStart(5,'0'),name:name,phone:phone,email:'',source:'Facebook'});
    var payable=Math.round(p.price*(1-disc/100)), eid='en'+n;
    S.enrollments.push({id:eid,studentId:sid,classId:classId,listPrice:p.price,discountPct:disc,payable:payable,plan:plan,status:status,consultants:cons,created:created,installments:makeInstallments(payable,plan,c.start),log:[{date:created,text:'Ghi danh, trạng thái: '+status}]});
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
  enroll('Đặng Hải Yến','0955000111','c7',0,'d2',[{empId:'e4',pct:100}],'Thôi học','2026-07-05',[['2026-07-12',14000000],['2026-11-15',4200000,'Chuyển khoản','hoan']]);
  S.rankings['2026-11']={locked:false,rows:{e1:{kpi:137},e2:{kpi:106},e3:{kpi:99,final:'L2',reason:'Kèm cặp 2 nhân sự mới'},e4:{kpi:80},e5:{kpi:58},e6:{kpi:98},e7:{kpi:112},e8:{kpi:96},e9:{kpi:85},e10:{kpi:105,cost:92},e11:{},e12:{}}};
  S.rankings['2026-10']={locked:true,rows:{e1:{kpi:104,final:'L2'},e2:{kpi:101,final:'L2'},e3:{kpi:88,final:'L3'},e4:{kpi:84,final:'L3'},e5:{kpi:82,final:'L3'},e6:{kpi:96,final:'L3'},e7:{kpi:101,final:'L2'},e8:{kpi:100,final:'L2'},e9:{kpi:90,final:'L3'},e10:{kpi:95,cost:97,final:'L3'},e11:{final:'L3'},e12:{final:'L3'}}};
  S.commissionApprovals['2026-10']=true;
  S.bonuses.push({id:'b1',name:'TOP xuất sắc tuyển sinh T11',type:BONUS_TYPES[0],month:'2026-11',status:'Đã duyệt',lines:[{empId:'e1',amount:2000000}]});
  S.bonuses.push({id:'b2',name:'Vượt KPI lớp JV2408',type:BONUS_TYPES[0],month:'2026-11',status:'Chờ duyệt',lines:[{empId:'e6',amount:1000000}]});
  S.penalties.push({id:'pn1',empId:'e5',month:'2026-11',amount:200000,reason:'Đi muộn 2 lần'});
  S.settings.brand='#D7192D';
  seedAuth(S);
  return S;
}

/* ----- Học phí & công nợ ----- */
function netPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id;}).reduce(function(a,r){return a+(r.kind==='hoan'?-r.amount:r.amount);},0); }
function grossPaid(S, en){ return S.receipts.filter(function(r){return r.enrollmentId===en.id && r.kind!=='hoan';}).reduce(function(a,r){return a+r.amount;},0); }
function enrollmentState(S, en, today){
  var paid=grossPaid(S,en), net=netPaid(S,en), left=paid, inst=en.installments.map(function(i){ var p=Math.min(i.amount,Math.max(0,left)); left-=p; return {no:i.no,due:i.due,amount:i.amount,paid:p,rest:i.amount-p}; });
  var closed = en.status==='Thôi học' || en.status==='Hoàn thành';
  var debt = closed ? 0 : Math.max(0, en.payable-paid);
  var frozen = en.status==='Bảo lưu';
  var next = closed ? null : inst.find(function(i){return i.rest>0;}) || null;
  var overdueAmt=0, overdueDays=0;
  if(!closed && !frozen){ inst.forEach(function(i){ if(i.rest>0 && i.due<today){ overdueAmt+=i.rest; overdueDays=Math.max(overdueDays, daysBetween(i.due,today)); } }); }
  return {paid:paid, net:net, debt:debt, inst:inst, next:next, overdueAmt:overdueAmt, overdueDays:overdueDays, refunded:paid-net};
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
if(typeof module!=='undefined'&&module.exports){ module.exports={BLOCKS:BLOCKS,STATUSES:STATUSES,PLANS:PLANS,BONUS_TYPES:BONUS_TYPES,PERMS:PERMS,allPerms:allPerms,seed:seed,seedAuth:seedAuth,userPerms:userPerms,visibleEnrollment:visibleEnrollment,addMonths:addMonths,daysBetween:daysBetween,prevMonth:prevMonth,makeInstallments:makeInstallments,netPaid:netPaid,grossPaid:grossPaid,enrollmentState:enrollmentState,commissions:commissions,policyFor:policyFor,lookup:lookup,proposeRank:proposeRank,rankRow:rankRow,pitTax:pitTax,payroll:payroll}; }
