# Hướng dẫn cho Claude khi làm việc với repo này

Dự án: web app quản trị nội bộ cho **Rikkei Education** (phòng Hành chính Nhân sự & Kế toán).
Chủ dự án làm việc với Claude trên **nhiều máy**, nên mọi bối cảnh phải nằm trong repo, không nằm trong trí nhớ hội thoại.

## Bắt đầu mỗi phiên

1. Đọc `docs/PROGRESS.md` → biết phiên bản, giai đoạn, giả định đang dùng và việc tiếp theo.
2. Đọc `version.json`.
3. Chạy `npm test` để chắc trạng thái hiện tại xanh trước khi sửa.
4. Trao đổi với người dùng bằng **tiếng Việt**.

## Chạy dự án

- `npm start` → http://localhost:3000 (Windows: bấm đúp `start-windows.bat`). Không cần `npm install`.
- Lần đầu chạy tự tạo `data/db.json` với dữ liệu mẫu; mật khẩu demo mọi tài khoản: `Rikkei@2026`.
- Biến môi trường: `PORT`, `HOST` (mặc định 127.0.0.1; đặt `0.0.0.0` để máy khác trong mạng LAN truy cập), `DATA_DIR`.

## Kiến trúc & quy ước code

- Không thêm thư viện npm nếu chưa hỏi chủ dự án (đang giữ "chạy được ngay không cần cài").
- Logic tính toán (tiền, công nợ, hoa hồng, lương, thuế) chỉ viết ở `shared/domain.js`, dùng chung server và trình duyệt.
- Mọi thay đổi dữ liệu đi qua `server/actions.js`; action mới **bắt buộc** gọi `c.need('<quyền>')` và kiểm tra dữ liệu đầu vào. Quyền mới thì khai báo trong `PERMS` (`shared/domain.js`) và gán cho vai trò mặc định trong `seedAuth`.
- Dữ liệu nhạy cảm phải được cắt ở `server/view.js`, không chỉ ẩn trên giao diện.
- Tiền lưu số nguyên (đồng). Không dùng `eval` cho công thức.
- Giao diện: thêm trang = thêm `P.<route>` trong `public/js/app.js` (phân hệ kế toán: `public/js/ketoan.js`; dashboard + theo dõi học viên: `public/js/dashboards.js`; hành chính + chương trình & lớp: `public/js/hanhchinh.js`, mã QR: `public/js/qr.js`; kết nối dữ liệu học viên: `public/js/ketnoi.js`) + mục trong `NAV` (kèm quyền). Biểu đồ vẽ bằng SVG tự viết (`vbars`, `lineChart`, `hbars`), dùng màu `--c1..--c4`.
- Kế toán (GĐ4) bám theo cách làm của **MISA AMIS Kế toán**: mọi nghiệp vụ là chứng từ (PT, PC, NTTK, UNC, CTNB, MDV, BDV, NVK) có dòng hạch toán Nợ/Có; chỉ chứng từ **đã ghi sổ** mới lên sổ; cuối kỳ: ghi sổ đủ → phân bổ doanh thu 3387 → hạch toán lương → kết chuyển lãi lỗ → khóa sổ. Hệ thống tài khoản theo **Thông tư 99/2025/TT-BTC**. Chứng từ học phí được **suy ra** từ phiếu thu (không lưu trùng), chứng từ cuối kỳ do hệ thống sinh và thay thế khi chạy lại.
- Kế toán có 2 chế độ: lập chứng từ trực tiếp, hoặc **lấy sổ từ MISA** (Rikkei chọn: kế toán nhập liệu trên MISA, xuất Sổ nhật ký chung sang hệ thống). Ở chế độ MISA không được tự sinh chứng từ học phí / cuối kỳ cho các tháng đó (tránh ghi trùng) – xem `misaMode`.
- Hành chính (GĐ3): mọi khoản tiền (mua sắm, hợp đồng, sửa chữa) sinh chứng từ **chưa ghi sổ** để kế toán duyệt; khấu hao / phân bổ CCDC / xuất kho là chứng từ hệ thống nguồn `hc` sinh ở cuối kỳ.
- Sản phẩm hướng tới **nhiều đơn vị đào tạo**, không chỉ Rikkei: danh mục (hệ đào tạo `S.heSystems`, nguồn dữ liệu) là cấu hình, không viết cứng mã hệ (`'dh'`, `'nh'`) trong giao diện / logic – dùng `heList`, `heOf`. Gọi hệ thống ngoài (LMS, Lark) chỉ ở `server/connectors.js`; token / secret không bao giờ gửi xuống trình duyệt.
- Bản xem thử: `npm run build-demo` → `dist/demo.html` (dùng chính code thật, máy chủ giả lập trong trình duyệt). Bản đang mở bằng link: https://claude.ai/artifact/6bZs3uvnX4TGWv5cHuF9h1 – sau khi đổi giao diện / nghiệp vụ, đóng gói lại và cập nhật bản này.
- Không commit `data/*.json` (dữ liệu thật).

## Quy tắc cập nhật tiến độ (BẮT BUỘC mỗi lần đẩy code)

Trong **cùng một commit** với thay đổi code:

1. Tăng phiên bản ở **cả** `version.json` và `package.json` (SemVer: tính năng mới → tăng số giữa; sửa lỗi → tăng số cuối; đổi kiến trúc/lên bản chính thức → tăng số đầu).
2. Cập nhật `version.json` → `stage`, `stageDetail`, `updated`.
3. Cập nhật `docs/PROGRESS.md`:
   - dòng `Phiên bản hiện tại: **vX.Y.Z**`, giai đoạn hiện tại, ngày cập nhật;
   - bảng **Tổng quan giai đoạn** (trạng thái ✅/🟡/⬜ và ghi chú còn thiếu gì);
   - **Giả định** nếu có thay đổi; **Việc tiếp theo**;
   - thêm một dòng mới ở đầu bảng **Nhật ký phiên bản**: `| vX.Y.Z | ngày | GĐn | thay đổi |`.
4. Commit message: `vX.Y.Z | GĐn: mô tả ngắn` (ví dụ `v0.4.0 | GĐ1: thêm nhắc nợ tự động`).
5. Chạy `npm run check` và `npm test` trước khi commit. Hook `commit-msg` (bật bằng `npm run setup-hooks`) và CI trên GitHub sẽ chặn commit thiếu các bước trên.

## Tài liệu nghiệp vụ

- PRD: https://claude.ai/artifact/53gECrpRTTftC6h4h59VRJ (lộ trình GĐ0–GĐ4, đặc tả từng module).
- Cơ chế lương 3P của công ty (từ 11/2025): P1 lương cứng theo hạng tháng L1–L5 từng khối; P2 lương nhiệm vụ theo KPI (khối Kinh doanh = hoa hồng COM); P3 lương thành tích do BGĐ duyệt. Chi tiết trong `docs/PROGRESS.md` Mục 3 và PRD Mục 4.3.
