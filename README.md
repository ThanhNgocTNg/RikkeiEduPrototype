# Rikkei Education – Hệ thống quản trị nội bộ (prototype)

Web app cho phòng **Hành chính Nhân sự** và **Kế toán**: học viên – học phí – công nợ, hoa hồng tư vấn, nhân sự, phân hạng và lương 3P, **kế toán tổ chức theo kiểu MISA** (quỹ, ngân hàng, mua bán & công nợ, cuối kỳ, sổ sách, báo cáo), **hành chính** (tài sản + tem QR, kiểm kê, văn phòng phẩm & kho, phòng học, hợp đồng dịch vụ, mua sắm nhiều cấp duyệt), hệ đào tạo tùy chỉnh theo từng đơn vị, nhập học viên từ LMS Moodle / Lark Base / Excel, phân quyền theo vai trò.

**Tiến độ hiện tại:** xem [`docs/PROGRESS.md`](docs/PROGRESS.md) · phiên bản trong [`version.json`](version.json).

## Chạy thử trên máy

Yêu cầu: [Node.js](https://nodejs.org) bản 22 trở lên (LTS). Không cần cài thêm thư viện.

```bash
npm start
# mở http://localhost:3000
```

Trên Windows có thể bấm đúp `start-windows.bat`.

- Lần đầu chạy, hệ thống tạo dữ liệu mẫu ở `data/db.json`.
- Mật khẩu demo của mọi tài khoản: **`Rikkei@2026`** (danh sách tài khoản hiện ở màn đăng nhập khi bật chế độ demo).
- Muốn đồng nghiệp trong cùng mạng LAN truy cập: `HOST=0.0.0.0 npm start` (Windows PowerShell: `$env:HOST="0.0.0.0"; npm start`), rồi mở `http://<IP-máy-bạn>:3000`.

## Bản xem thử không cần cài đặt

`npm run build-demo` tạo `dist/demo.html`: toàn bộ app chạy trong trình duyệt (máy chủ được giả lập ngay trong trang, dữ liệu lưu ở trình duyệt người xem). Chỉ dùng để trình diễn, không có bảo mật thật.

## Vai trò mẫu

| Tài khoản | Vai trò | Thấy / làm được |
| --- | --- | --- |
| admin@rikkei.edu.vn | Quản trị viên | Toàn quyền, quản lý tài khoản & phân quyền |
| bgd@rikkei.edu.vn | Ban giám đốc | Xem toàn bộ, duyệt hoa hồng, đợt P3, kích hoạt cơ chế lương |
| long.nv@rikkei.edu.vn | Kế toán trưởng | Học phí, hoàn phí, duyệt hoa hồng; kế toán: ghi sổ, cuối kỳ, khóa sổ |
| oanh.k@rikkei.edu.vn | Kế toán viên | Ghi danh, thu tiền; lập chứng từ kế toán (chưa ghi sổ) |
| ha.dt@rikkei.edu.vn | Trưởng phòng HCNS | Nhân sự, phân hạng, bảng lương, soạn cơ chế lương |
| bao.tq@rikkei.edu.vn | Tư vấn viên + Trưởng khối Kinh doanh | Học viên của mình; nhập phân hạng khối Kinh doanh |
| mai.tt@rikkei.edu.vn, trang.nt@rikkei.edu.vn | Tư vấn viên | Chỉ học viên và hoa hồng của mình |

## Cấu trúc

```
server/   máy chủ Node.js (API, đăng nhập, phân quyền, lưu dữ liệu)
shared/   logic nghiệp vụ dùng chung server + trình duyệt
public/   giao diện (HTML/CSS/JS; phân hệ kế toán ở public/js/ketoan.js)
scripts/  kiểm tra tiến độ, đóng gói bản xem thử
test/     test tự động (npm test)
docs/     PROGRESS.md – tiến độ & nhật ký phiên bản
data/     dữ liệu chạy (không đưa lên GitHub)
```

## Dành cho người phát triển (và Claude)

Đọc [`CLAUDE.md`](CLAUDE.md). Tóm tắt: mỗi lần đẩy code phải tăng phiên bản, cập nhật `docs/PROGRESS.md`
và đặt commit message dạng `vX.Y.Z | GĐn: mô tả`. Bật kiểm tra tự động trên máy bằng `npm run setup-hooks`.

> Đây là bản prototype để thống nhất nghiệp vụ. Trước khi dùng dữ liệu thật cần: PostgreSQL, SSO công ty, sao lưu, HTTPS (xem Việc tiếp theo trong PROGRESS.md).
