'use strict';
// Kiểm tra tài liệu tiến độ trước khi commit / trên CI:
//  1. version.json, package.json và docs/PROGRESS.md cùng một số phiên bản.
//  2. (khi gọi từ hook commit-msg) message có dạng  "vX.Y.Z | GĐn: mô tả".
//  3. (khi gọi từ hook) docs/PROGRESS.md có trong commit nếu commit đụng tới code.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const fail = (m) => { console.error('\n✗ ' + m + '\n  Xem hướng dẫn trong CLAUDE.md (mục "Quy tắc cập nhật tiến độ").\n'); process.exit(1); };

const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const progress = fs.readFileSync(path.join(root, 'docs', 'PROGRESS.md'), 'utf8');
if (ver !== pkg) fail('version.json (' + ver + ') khác package.json (' + pkg + ').');
if (!progress.includes('Phiên bản hiện tại: **v' + ver + '**')) fail('docs/PROGRESS.md chưa ghi "Phiên bản hiện tại: **v' + ver + '**".');
if (!new RegExp('^\\| v' + ver.replace(/\./g, '\\.') + ' \\|', 'm').test(progress)) fail('docs/PROGRESS.md chưa có dòng nhật ký cho v' + ver + '.');

const msgFile = process.argv[2];
if (msgFile) {
  const msg = fs.readFileSync(msgFile, 'utf8').split('\n')[0].trim();
  if (/^(Merge|Revert)/.test(msg)) process.exit(0);
  if (!/^v\d+\.\d+\.\d+ \| GĐ[0-9][^:]*: .+/.test(msg)) fail('Commit message phải có dạng  "v' + ver + ' | GĐ1: mô tả ngắn"  (hiện là: "' + msg + '").');
  if (!msg.startsWith('v' + ver + ' ')) fail('Commit message ghi phiên bản khác version.json (v' + ver + ').');
  let staged = [];
  try { staged = execSync('git diff --cached --name-only', { cwd: root }).toString().trim().split('\n').filter(Boolean); } catch (e) { /* không trong git */ }
  const touchesCode = staged.some((f) => /^(server|public|shared|test)\//.test(f));
  if (touchesCode && !staged.includes('docs/PROGRESS.md')) fail('Commit có sửa code nhưng chưa cập nhật docs/PROGRESS.md.');
}
console.log('✓ Tiến độ hợp lệ: v' + ver);
