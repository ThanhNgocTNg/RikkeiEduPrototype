# Tiến độ phát triển – Rikkei Education Quản trị nội bộ

> File này là **nguồn sự thật về tiến độ**. Claude (trên bất kỳ máy nào) phải đọc file này trước khi làm việc,
> và cập nhật nó trong **cùng commit** với mỗi thay đổi code. Quy tắc chi tiết: [CLAUDE.md](../CLAUDE.md).

Phiên bản hiện tại: **v0.3.0**
Giai đoạn hiện tại: **Prototype · đã có GĐ0, GĐ1, GĐ2 ở mức bản thử** – chưa dùng cho dữ liệu thật.
Cập nhật lần cuối: 2026-12-07

## 1. Tổng quan giai đoạn

Lộ trình lấy theo tài liệu PRD (Mục 2). Mức độ: ✅ xong (mức prototype) · 🟡 làm dở · ⬜ chưa làm.

| Giai đoạn | Nội dung | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| GĐ0 – Nền tảng | Đăng nhập, phân quyền theo vai trò + phạm vi dữ liệu, nhật ký, cài đặt, xuất/nhập dữ liệu | ✅ | Đăng nhập email + mật khẩu (scrypt), cookie phiên. Chưa có SSO Google/Microsoft, 2FA. |
| GĐ1 – Học viên & học phí | Chương trình/lớp (dữ liệu mẫu), ghi danh, lịch thu theo đợt, phiếu thu, hoàn phí, trạng thái, công nợ & quá hạn, hoa hồng tư vấn | ✅ | Chưa có: màn quản lý danh mục chương trình/lớp/bảng giá, ưu đãi theo chính sách, QR VietQR, khớp sao kê, nhắc nợ tự động, import Excel. |
| GĐ2 – Nhân sự & lương 3P | Hồ sơ nhân sự, khối lương, phân hạng tháng L1–L5, cơ chế lương có phiên bản (nháp → chạy thử → kích hoạt), đợt thưởng P3, phạt, bảng lương, xuất CSV | ✅ | Chưa có: chấm công, nghỉ phép, hợp đồng lao động, phiếu lương gửi nhân viên, file chuyển khoản ngân hàng, xếp loại A/B/C năm, ngân sách quỹ lương theo khối. |
| GĐ3 – Hành chính | Tài sản + QR, văn phòng phẩm, kho, phòng học, mua sắm | ⬜ | Mới có trang giữ chỗ. |
| GĐ4 – Tài chính – Kế toán | Quỹ, ngân hàng, bút toán tự sinh, doanh thu chờ phân bổ (TK 3387), công nợ phải trả, TSCĐ, thuế, BCTC theo TT 99/2025 | ⬜ | Mới có trang giữ chỗ. |

## 2. Kiến trúc hiện tại (v0.3.0)

- **Server**: Node.js thuần (`server/`), không dùng thư viện ngoài → chạy `npm start` không cần `npm install`.
  - `server/server.js` – HTTP, định tuyến, phục vụ file tĩnh, API.
  - `server/actions.js` – mọi thao tác ghi dữ liệu; **mỗi action tự kiểm tra quyền** và dữ liệu đầu vào.
  - `server/view.js` – cắt dữ liệu theo quyền trước khi gửi xuống trình duyệt.
  - `server/auth.js` – băm mật khẩu scrypt, phiên đăng nhập (lưu trong bộ nhớ, khởi động lại server là phải đăng nhập lại).
  - `server/store.js` – lưu toàn bộ dữ liệu vào `data/db.json` (ghi file tạm rồi đổi tên).
- **Logic nghiệp vụ dùng chung**: `shared/domain.js` (chạy cả ở server và trình duyệt): dữ liệu mẫu, công nợ, hoa hồng, phân hạng, bảng lương, thuế TNCN 5 bậc, quyền.
- **Giao diện**: SPA thuần JS (`public/js/app.js`, `public/css/app.css`), điều hướng bằng `#/route`.
- **API**: `GET /api/meta`, `POST /api/login`, `POST /api/logout`, `GET /api/state`, `POST /api/action {type,payload}`, `GET /api/export`.
- **Test**: `npm test` (node:test) – logic tính toán + API (đăng nhập, chặn quyền, thao tác hợp lệ).

## 3. Giả định đang dùng (cần HCNS / Kế toán xác nhận)

- Mức P1 6-7-8-9-10… hiểu là triệu đồng/tháng (theo sơ đồ 3P áp dụng từ 11/2025).
- Ngưỡng đề xuất hạng: KPI ≥120% L1, ≥100% L2, ≥80% L3, ≥60% L4, còn lại L5 (Trợ giảng tối đa L4).
- Bảng tỷ lệ P2 khối Đào tạo / Trợ giảng / PR-MKT là số ví dụ.
- Hoa hồng 4% trên tiền thực thu, hoàn phí sinh khoản thu hồi âm cùng tỷ lệ.
- BH người lao động 10,5% tính trên P1; giảm trừ gia cảnh 15,5 tr + 6,2 tr/người phụ thuộc; biểu thuế 5 bậc 5–35%.

## 4. Việc tiếp theo (ưu tiên từ trên xuống)

1. Chốt các giả định ở Mục 3 với HCNS / Kế toán, cập nhật dữ liệu mẫu thành cấu hình thật.
2. GĐ1: màn danh mục chương trình / lớp / bảng giá; import học viên từ Excel; nhắc nợ.
3. GĐ2: chấm công (import file máy chấm công), phiếu lương gửi nhân viên, xếp loại A/B/C cuối năm, ngân sách quỹ lương theo khối.
4. Hạ tầng: chuyển `data/db.json` sang PostgreSQL; SSO Google Workspace / Microsoft 365; sao lưu tự động; triển khai lên máy chủ nội bộ.
5. GĐ3 Hành chính, rồi GĐ4 Kế toán (theo PRD Mục 5, 6).

## 5. Tài liệu liên quan

- PRD đặc tả tính năng (Claude Docs): https://claude.ai/artifact/53gECrpRTTftC6h4h59VRJ
- Phác thảo giao diện (canvas): https://claude.ai/artifact/5hycK8vLdUzty8MT8nLFQj

## 6. Nhật ký phiên bản (mới nhất ở trên)

| Phiên bản | Ngày | Giai đoạn | Thay đổi |
| --- | --- | --- | --- |
| v0.3.0 | 2026-12-07 | GĐ0–GĐ2 | Chuyển từ file HTML đơn sang web app có server Node.js: đăng nhập mật khẩu, phân quyền kiểm tra ở server, dữ liệu dùng chung lưu `data/db.json`, nhật ký hoạt động, test tự động, tài liệu tiến độ cho Claude. |
| v0.2.0 | 2026-12-07 | GĐ0–GĐ2 | (Bản HTML đơn) Giao diện mới + logo, tài khoản & vai trò, phạm vi dữ liệu tư vấn viên / trưởng khối, nhật ký. |
| v0.1.0 | 2026-12-06 | GĐ1–GĐ2 | (Bản HTML đơn) Học viên, công nợ, hoa hồng, phân hạng, cơ chế lương 3P có phiên bản, bảng lương. |
