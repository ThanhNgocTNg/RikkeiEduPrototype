'use strict';
// Lưu toàn bộ dữ liệu vào một file JSON (data/db.json). Ghi an toàn: ghi file tạm rồi đổi tên.
// Khi lên bản chính thức, thay module này bằng PostgreSQL (xem docs/PROGRESS.md).
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw new Error('Không đọc được ' + DB_FILE + ': ' + e.message);
  }
}

function save(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

module.exports = { load, save, DB_FILE };
