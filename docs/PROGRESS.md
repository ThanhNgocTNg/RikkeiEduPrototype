# Tiến độ phát triển – Rikkei Education Quản trị nội bộ

> File này là **nguồn sự thật về tiến độ**. Claude (trên bất kỳ máy nào) phải đọc file này trước khi làm việc,
> và cập nhật nó trong **cùng commit** với mỗi thay đổi code. Quy tắc chi tiết: [CLAUDE.md](../CLAUDE.md).

Phiên bản hiện tại: **v0.5.2**
Giai đoạn hiện tại: **Prototype · GĐ0–GĐ2 ở mức bản thử + phần lõi GĐ4 Kế toán (theo kiểu MISA)** – chưa dùng cho dữ liệu thật.
Cập nhật lần cuối: 2026-12-20
Bản xem thử mở bằng link (không cần cài): https://claude.ai/artifact/6bZs3uvnX4TGWv5cHuF9h1 (đóng gói bằng `npm run build-demo`).

## 1. Tổng quan giai đoạn

Lộ trình lấy theo tài liệu PRD (Mục 2). Mức độ: ✅ xong (mức prototype) · 🟡 làm dở · ⬜ chưa làm.

| Giai đoạn | Nội dung | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| GĐ0 – Nền tảng | Đăng nhập, phân quyền theo vai trò + phạm vi dữ liệu, nhật ký, cài đặt, xuất/nhập dữ liệu | ✅ | Đăng nhập email + mật khẩu (scrypt), cookie phiên. Chưa có SSO Google/Microsoft, 2FA. |
| GĐ1 – Học viên & học phí | Chương trình/lớp (dữ liệu mẫu), ghi danh, lịch thu theo đợt, phiếu thu, hoàn phí, trạng thái, công nợ & quá hạn, hoa hồng tư vấn | ✅ | Chưa có: màn quản lý danh mục chương trình/lớp/bảng giá, ưu đãi theo chính sách, QR VietQR, khớp sao kê, nhắc nợ tự động, import Excel. |
| GĐ2 – Nhân sự & lương 3P | Hồ sơ nhân sự, khối lương, phân hạng tháng L1–L5, cơ chế lương có phiên bản (nháp → chạy thử → kích hoạt), đợt thưởng P3, phạt, bảng lương, xuất CSV | ✅ | Chưa có: chấm công, nghỉ phép, hợp đồng lao động, phiếu lương gửi nhân viên, file chuyển khoản ngân hàng, xếp loại A/B/C năm, ngân sách quỹ lương theo khối. |
| GĐ3 – Hành chính | Tài sản + QR, văn phòng phẩm, kho, phòng học, mua sắm | ⬜ | Mới có trang giữ chỗ. |
| GĐ4 – Tài chính – Kế toán | Theo cách tổ chức của MISA AMIS: Quỹ (phiếu thu/chi, sổ quỹ, in mẫu 01-TT/02-TT), Ngân hàng (thu tiền gửi, UNC, chuyển tiền nội bộ, sổ tiền gửi từng tài khoản), Mua bán (chứng từ mua/bán dịch vụ, thuế GTGT, công nợ 131/331/141 theo đối tượng), Tổng hợp (nghiệp vụ khác; cuối kỳ: phân bổ doanh thu 3387→5113 theo tiến độ khóa học, hạch toán lương + BH + TNCN từ bảng lương đã chốt, UNC trả lương, kết chuyển lãi lỗ, khóa sổ), Báo cáo (cân đối tài khoản, KQHĐKD B02 rút gọn, nhật ký chung, sổ cái, doanh thu theo lớp, xuất CSV), Danh mục (hệ thống TK TT99, ngân hàng, NCC, KH). Chứng từ học phí tự sinh, lập tay → ghi sổ có phân quyền, chặn quỹ âm, chặn sửa kỳ đã khóa. | 🟡 | Chưa có: TSCĐ & khấu hao, CCDC/242, kho, hóa đơn điện tử, khớp sao kê ngân hàng, tờ khai thuế, Báo cáo tình hình tài chính (B01) & lưu chuyển tiền tệ, số dư đầu kỳ theo đối tượng, xuất file nhập khẩu sang MISA, dự toán ngân sách, lãi lỗ theo lớp đủ chi phí. |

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

- **Kế toán (v0.4.0)**: logic ở `shared/domain.js` (mục TÀI CHÍNH – KẾ TOÁN), thao tác ở `server/actions.js` (`ktVoucherSave`, `ktPost`, `ktDelete`, `ktRun`, `ktLock`, `ktCatalog`), giao diện `public/js/ketoan.js`. Dữ liệu ở `S.acct` (`accounts`, `banks`, `suppliers`, `customers`, `vouchers`, `opening`, `bankOpening`, `lockedTo`, `seq`). Chứng từ học phí suy ra từ `S.receipts` bằng `autoVouchers()` (không lưu trùng). Dữ liệu cũ được tự nâng cấp khi khởi động server.
- **Bản xem thử**: `scripts/build-demo.js` gói toàn bộ thành `dist/demo.html`, thay máy chủ bằng lớp giả lập `/api/*` trong trình duyệt.

- **Giao diện (v0.5.0)**: toàn bộ ở `public/css/app.css` (biến màu ở `:root`, màu thương hiệu `--brand` đổi ở Cài đặt). Font Be Vietnam Pro (Google Fonts). Lớp tiện ích: `.btn.p/.s/.d/.g`, `.kpi` (thẻ đầu tiên trong `.kpis` tự nổi bật), `.step.cur`, `.flow`; `main.enter` tạo chuyển động khi đổi trang.

## 3. Giả định đang dùng (cần HCNS / Kế toán xác nhận)

- Mức P1 6-7-8-9-10… hiểu là triệu đồng/tháng (theo sơ đồ 3P áp dụng từ 11/2025).
- Ngưỡng đề xuất hạng: KPI ≥120% L1, ≥100% L2, ≥80% L3, ≥60% L4, còn lại L5 (Trợ giảng tối đa L4).
- Bảng tỷ lệ P2 khối Đào tạo / Trợ giảng / PR-MKT là số ví dụ.
- Hoa hồng 4% trên tiền thực thu, hoàn phí sinh khoản thu hồi âm cùng tỷ lệ.
- BH người lao động 10,5% tính trên P1; giảm trừ gia cảnh 15,5 tr + 6,2 tr/người phụ thuộc; biểu thuế 5 bậc 5–35%.
- Kế toán: BH NLĐ tách 8% BHXH / 1,5% BHYT / 1% BHTN; doanh nghiệp đóng 17,5% / 3% / 1% + 2% KPCĐ, đều trên P1.
- Chi phí lương: khối Đào tạo, Trợ giảng → TK 154 (cuối kỳ kết chuyển 632); Kinh doanh, PR-MKT → 6411; BO → 6421.
- Học phí thu trước ghi Có 3387; phân bổ sang 5113 theo số ngày đã học / thời lượng chương trình (trường `months` của chương trình), không vượt số đã thu; Bảo lưu thì dừng; Thôi học / Hoàn thành thì ghi nhận hết phần đã thu (hoàn phí sau khi đã ghi nhận → điều chỉnh giảm 5113). Chưa ghi phải thu 131 cho học phí chưa đến hạn.
- Dịch vụ đào tạo mặc định không chịu thuế GTGT; mua dịch vụ mặc định 10%.
- Số dư đầu kỳ 01/01/2026, NCC, KH, ngân hàng và các chứng từ năm 2026 trong dữ liệu mẫu là số giả lập.

## 4. Việc tiếp theo (ưu tiên từ trên xuống)

1. Chốt các giả định ở Mục 3 với HCNS / Kế toán, cập nhật dữ liệu mẫu thành cấu hình thật.
2. GĐ1: màn danh mục chương trình / lớp / bảng giá; import học viên từ Excel; nhắc nợ.
3. GĐ2: chấm công (import file máy chấm công), phiếu lương gửi nhân viên, xếp loại A/B/C cuối năm, ngân sách quỹ lương theo khối.
4. Hạ tầng: chuyển `data/db.json` sang PostgreSQL; SSO Google Workspace / Microsoft 365; sao lưu tự động; triển khai lên máy chủ nội bộ.
5. GĐ4 Kế toán (tiếp): Kế toán trưởng nghiệm thu bảng định khoản tự sinh; số dư đầu kỳ theo đối tượng; Báo cáo tình hình tài chính B01; TSCĐ/CCDC; khớp sao kê; xuất file nhập khẩu sang MISA nếu vẫn giữ MISA làm sổ chính.
6. GĐ3 Hành chính (theo PRD Mục 5).

## 5. Tài liệu liên quan

- PRD đặc tả tính năng (Claude Docs): https://claude.ai/artifact/53gECrpRTTftC6h4h59VRJ
- Phác thảo giao diện (canvas): https://claude.ai/artifact/5hycK8vLdUzty8MT8nLFQj

## 6. Nhật ký phiên bản (mới nhất ở trên)

| Phiên bản | Ngày | Giai đoạn | Thay đổi |
| --- | --- | --- | --- |
| v0.5.2 | 2026-12-20 | GĐ0–GĐ4 | Đổi tông màu sang xanh ngọc lục bảo kiểu tài chính (màu chủ đạo #0E7C66, menu trái xanh đen), bỏ màu đỏ làm màu chủ đạo; màu đỏ chỉ còn dùng cho số âm, quá hạn và cảnh báo lỗi. Dữ liệu cũ đang dùng màu đỏ mặc định tự chuyển sang màu mới. |
| v0.5.1 | 2026-12-20 | GĐ0–GĐ4 | Menu trái trên máy tính thu gọn thành cột biểu tượng, rê chuột (hoặc dùng phím Tab) vào thì trượt ra hiện chữ, đè lên nội dung chứ không đẩy trang. Điện thoại giữ menu trượt bằng nút ☰. |
| v0.5.0 | 2026-12-20 | GĐ0–GĐ4 | Làm mới giao diện theo góp ý "hiện đại, dễ nhìn": font Be Vietnam Pro, menu tối có điểm nhấn màu thương hiệu, thẻ số liệu nổi bật, nút có hiệu ứng nhấn/gợn sóng/đang xử lý, hộp thoại và thông báo trượt mượt, trang vào có chuyển động, cuối kỳ đánh dấu "Bước tiếp theo" + thanh tiến độ, đăng nhập bằng một chạm khi demo, menu trượt trên điện thoại; tắt chuyển động khi máy bật giảm chuyển động. |
| v0.4.0 | 2026-12-20 | GĐ4 | Phân hệ Tài chính – Kế toán theo cách làm của MISA: chứng từ thu/chi tiền mặt, tiền gửi, chuyển tiền nội bộ, mua/bán dịch vụ, nghiệp vụ khác; ghi sổ/bỏ ghi có phân quyền; chứng từ học phí tự sinh; cuối kỳ (phân bổ 3387, hạch toán lương, UNC trả lương, kết chuyển, khóa sổ); sổ quỹ, sổ tiền gửi, công nợ, bảng cân đối TK, KQHĐKD, nhật ký chung, sổ cái; in phiếu thu/chi; hệ thống TK TT99; 7 quyền kế toán mới; bản xem thử chạy trong trình duyệt (`npm run build-demo`). |
| v0.3.0 | 2026-12-07 | GĐ0–GĐ2 | Chuyển từ file HTML đơn sang web app có server Node.js: đăng nhập mật khẩu, phân quyền kiểm tra ở server, dữ liệu dùng chung lưu `data/db.json`, nhật ký hoạt động, test tự động, tài liệu tiến độ cho Claude. |
| v0.2.0 | 2026-12-07 | GĐ0–GĐ2 | (Bản HTML đơn) Giao diện mới + logo, tài khoản & vai trò, phạm vi dữ liệu tư vấn viên / trưởng khối, nhật ký. |
| v0.1.0 | 2026-12-06 | GĐ1–GĐ2 | (Bản HTML đơn) Học viên, công nợ, hoa hồng, phân hạng, cơ chế lương 3P có phiên bản, bảng lương. |
