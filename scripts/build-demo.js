'use strict';
// Đóng gói bản XEM THỬ chạy hoàn toàn trong trình duyệt (không cần Node, không cần cài đặt):
//   node scripts/build-demo.js   →   dist/demo.html
// Bản này dùng đúng code thật (shared/domain.js, server/actions.js, server/view.js, public/*),
// chỉ thay máy chủ bằng một lớp giả lập /api/* chạy ngay trong trang, dữ liệu lưu ở trình duyệt người xem.
// Chỉ dùng để trình diễn: không có bảo mật thật (ai mở file cũng là "máy chủ").
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const VERSION = JSON.parse(rd('version.json'));
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const wrap = (src) => '(function(require,module,exports){\n' + src.replace(/^'use strict';/m, '') + '\n})';

const backend = `
/* ===== Máy chủ giả lập chạy trong trình duyệt (chỉ dành cho bản xem thử) ===== */
(function(){
  var DEMO_PASSWORD = 'Rikkei@2026', KEY = 'rk-demo-db-v3', VERSION = ${JSON.stringify(VERSION)};
  var D = window.__D;
  function hex(n){ var a=new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a,function(b){return ('0'+b.toString(16)).slice(-2);}).join(''); }
  var auth = { hashPassword:function(pw){ return 'demo:'+pw; }, verifyPassword:function(pw,h){ return h==='demo:'+pw; }, destroyUserSessions:function(){} };
  var mods = { '../shared/domain.js':D, './auth.js':auth, 'crypto':{ randomBytes:function(n){ var h=hex(n); return { toString:function(){ return h; } }; } } };
  function req(n){ if(!(n in mods)) throw new Error('Thiếu module '+n); return mods[n]; }
  function load(fn){ var m={exports:{}}; fn(req,m,m.exports); return m.exports; }
  var actions = load(${wrap(rd('server/actions.js'))});
  var view = load(${wrap(rd('server/view.js'))});

  var mem = null;
  function save(S){ mem = S; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
  function loadDb(){ if(mem) return mem; try { var t = localStorage.getItem(KEY); if(t){ mem = JSON.parse(t); return mem; } } catch(e){} return null; }
  var S = loadDb();
  if(S && S.settings && S.settings.brand === '#D7192D'){ S.settings.brand = '#0E7C66'; save(S); }
  if(S && S.roles && D.migrateRoles(S)){ var fu=D.seed().users.find(function(u){ return u.id==='u10'; }); if(fu && !S.users.some(function(u){ return u.email===fu.email; })){ fu.passwordHash='demo:'+DEMO_PASSWORD; fu.mustChangePassword=false; S.users.push(fu); } save(S); }
  if(S && D.ensureCatalog(S)){ ['admin','ktt','kt'].forEach(function(r){ if(S.roles[r] && S.roles[r].perms.indexOf('hv.import')<0) S.roles[r].perms.push('hv.import'); }); save(S); }
  if(!S || !S.acct){ S = D.seed(); S.settings.demoMode = true; S.users.forEach(function(u){ u.passwordHash = auth.hashPassword(DEMO_PASSWORD); u.mustChangePassword = false; }); save(S); }
  var uid = null; try { uid = sessionStorage.getItem('rk-demo-uid'); } catch(e){}
  function setUid(v){ uid = v; try { v ? sessionStorage.setItem('rk-demo-uid', v) : sessionStorage.removeItem('rk-demo-uid'); } catch(e){} }
  function me(){ return S.users.find(function(u){ return u.id === uid && u.active; }) || null; }
  function stamp(){ return new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}); }
  function meta(){ return { app:VERSION.app, version:VERSION.version, stage:VERSION.stage + ' · bản xem thử', stageDetail:VERSION.stageDetail,
    demo:{ password:DEMO_PASSWORD, accounts:S.users.filter(function(u){return u.active;}).map(function(u){ return { email:u.email, name:u.name, roles:u.roles.map(function(r){ return (S.roles[r]||{}).name||r; }) }; }) } }; }
  function handle(url, opt){
    var p = new URL(url, location.href).pathname, method = (opt && opt.method) || 'GET', body = {};
    try { body = opt && opt.body ? JSON.parse(opt.body) : {}; } catch(e){}
    if(p === '/api/meta') return [200, meta()];
    if(p === '/api/login'){
      var u = S.users.find(function(x){ return x.email.toLowerCase() === String(body.email||'').trim().toLowerCase(); });
      if(!u || !u.active || !auth.verifyPassword(body.password, u.passwordHash)) return [401, {error:'Email hoặc mật khẩu không đúng.'}];
      setUid(u.id); S.audit.unshift({t:stamp(), u:u.name, text:'Đăng nhập'}); save(S); return [200, {ok:true}];
    }
    var m = me(); if(!m) return [401, {error:'Phiên đăng nhập đã hết, vui lòng đăng nhập lại.'}];
    if(p === '/api/logout'){ setUid(null); return [200, {ok:true}]; }
    if(p === '/api/state') return [200, {me:view.publicUser(m), state:view.viewFor(S, m)}];
    if(p === '/api/action' && method === 'POST'){
      var draft = JSON.parse(JSON.stringify(S)), md = draft.users.find(function(u){ return u.id === m.id; });
      try { var r = actions.run(draft, md, String(body.type||''), body.payload); }
      catch(e){ if(!e.status) console.error(e); return [e.status || 500, {error: e.status ? e.message : 'Lỗi: ' + e.message}]; }
      S = draft; save(S); var m2 = me();
      return [200, Object.assign({ok:true}, r, {me:view.publicUser(m2), state:view.viewFor(S, m2)})];
    }
    if(p === '/api/connector/pull' && method === 'POST'){
      // Bản xem thử không gọi được Moodle / Lark thật (trình duyệt chặn và không có token): luôn trả dữ liệu mẫu.
      if(!D.userPerms(S, m)['hv.import']) return [403, {error:'Bạn không có quyền nhập học viên.'}];
      var src = (S.integrations && S.integrations.sources || []).find(function(x){ return x.id === body.sourceId; }); if(!src) return [400, {error:'Không tìm thấy nguồn dữ liệu.'}];
      var raw = D.demoPull(S, src, S.settings.today || new Date().toISOString().slice(0,10));
      return [200, {sourceId:src.id, demo:true, simulated:!src.demo, rows:D.normalizeRows(src.map, raw), total:raw.length, fields:raw.length?Object.keys(raw[0]):[]}];
    }
    if(p === '/api/export') return [403, {error:'Bản xem thử không xuất được file.'}];
    return [404, {error:'API không tồn tại.'}];
  }
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function(url, opt){
    if(typeof url === 'string' && url.indexOf('/api/') === 0){
      var res = handle(url, opt);
      return Promise.resolve(new Response(JSON.stringify(res[1]), {status:res[0], headers:{'Content-Type':'application/json'}}));
    }
    return realFetch(url, opt);
  };
  // Khung xem thử không cho hộp thoại hệ thống: tự đồng ý, lấy giá trị gợi ý.
  window.confirm = function(){ return true; };
  window.prompt = function(m, d){ return d == null ? '' : d; };
  window.__demoReset = function(){ try { localStorage.removeItem(KEY); } catch(e){} mem = null; location.reload(); };
})();
`;

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rikkei Education – Quản trị nội bộ (bản xem thử)</title>
<meta name="claude:search" content="Bản xem thử web app quản trị nội bộ cho một công ty đào tạo: học viên, học phí, công nợ, hoa hồng tư vấn, lương 3P và phân hệ kế toán tổ chức giống phần mềm kế toán MISA (quỹ, ngân hàng, mua bán, cuối kỳ, sổ sách, báo cáo). Đăng nhập bằng tài khoản mẫu theo từng vai trò để thử.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
${rd('public/css/app.css')}
</style>
</head>
<body>
<div id="root"><div style="padding:40px;font-family:system-ui;color:#475467">Đang tải…</div></div>
<div id="modal"><div class="box" id="mbox" role="dialog" aria-modal="true"></div></div>
<div id="toast" role="status"></div>
<script>
var module = {exports:{}};
${safe(rd('shared/domain.js'))}
window.__D = module.exports;
</script>
<script>${safe(backend)}</script>
<script>${safe(rd('public/js/app.js'))}</script>
<script>${safe(rd('public/js/ketoan.js'))}</script>
<script>${safe(rd('public/js/dashboards.js'))}</script>
<script>${safe(rd('public/js/qr.js'))}</script>
<script>${safe(rd('public/js/hanhchinh.js'))}</script>
<script>${safe(rd('public/js/ketnoi.js'))}</script>
<script>
/* Xuất file trong bản xem thử: dùng quyền "downloads" của trang Claude nếu có. */
(function(){ var dl = null;
  try { if (window.claude && window.claude.use) window.claude.use('downloads').then(function(x){ dl = x; }).catch(function(){}); } catch(e){}
  window.download = function(name, text){ if(!dl){ toast('Bản xem thử ở đây không tải file được.', true); return; }
    dl.save({filename:name, data:text}).then(function(){ toast('Đã lưu ' + name); }).catch(function(){ toast('Chưa lưu được file.', true); }); };
})();
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'demo.html'), html);
console.log('✓ dist/demo.html (' + Math.round(html.length / 1024) + ' KB) · v' + VERSION.version);
