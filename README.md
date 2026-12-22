# SQLINJECTION Secure App

Bản Secure độc lập của dự án [DuongChan23/SQLINJECTION](https://github.com/DuongChan23/SQLINJECTION/tree/f030c68d4ec522bfc5c7319cdb6dcfe42a94f3c6). Ứng dụng blog có đăng nhập, tìm kiếm, tạo bài và đăng xuất. Đích triển khai là môi trường demo local.

## Chạy local

Yêu cầu Node.js 24.15 trở lên trong nhánh 24 và npm. Chạy `npm ci --ignore-scripts`, sau đó sao chép `.env.example` thành `.env`. Điền `SECURE_JWT_SECRET`, `SECURE_BOOTSTRAP_USERNAME` và `SECURE_BOOTSTRAP_PASSWORD` (ít nhất 12 ký tự). Tạo khóa riêng bằng lệnh dưới đây và lưu kết quả trong `.env`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm start
```

Mở [trang đăng nhập Secure](http://127.0.0.1:3001/secure/login) hoặc kiểm tra [health endpoint](http://127.0.0.1:3001/healthz). Sau khi tạo database thành công, có thể xóa hai biến bootstrap khỏi `.env`. Database lưu tại `data/secure.sqlite` mặc định. Giữ file này khi khởi động lại. Dùng `Ctrl+C` để dừng ứng dụng.

## Quyền xem và sắp xếp

Khi tạo bài, chọn **All signed-in users** để chia sẻ hoặc **Only me** để chỉ tài khoản tác giả xem và tìm được bài. Trang blog mặc định hiển thị bài mới trước và có lựa chọn **Oldest first**.

Khi cập nhật từ Secure v1.0.0, bản mới nâng cấp SQLite tự động và giữ các bài hiện có ở chế độ chia sẻ như trước. Dùng lại file SQLite hiện tại để giữ dữ liệu. Sao lưu file trước khi nâng cấp nếu bạn muốn quay về bản v1.

## Ảnh demo

Trang đăng nhập Secure.

![Form đăng nhập của ứng dụng Secure](evidence/secure-login.png)

Trang blog sau khi đăng nhập, hiển thị bài mẫu, ô tìm kiếm và form tạo bài.

![Giao diện trang blog Secure](evidence/secure-blog.png)

## Kiểm tra local

```sh
npm run check
npm test
npm audit --audit-level=high
```

Các ca kiểm thử chạy HTTP trên loopback với cổng động và SQLite tạm. Bạn có thể chạy toàn bộ kiểm tra từ terminal. [Kết quả kiểm thử local](evidence/local-verification.txt) ghi lại kết quả ở bản v1.0.0. Bản cập nhật có [9 ca tích hợp và kết quả audit](evidence/coverage-local-verification.txt). Gói portfolio chạy kiểm thử local và có thể dùng mà không cần GitHub Actions. Xem [kiến trúc](ARCHITECTURE.md) và [kế hoạch kiểm thử](SECURITY_TEST_PLAN.md).

## Hồ sơ portfolio

- [Ma trận 8 hạng mục kiểm thử phòng thủ](SQLI_COVERAGE.md)

- [Mô hình rủi ro](THREAT_MODEL.md)
- [Báo cáo dependencies](DEPENDENCY_REMEDIATION.md)
- [Kết quả xác minh](VERIFICATION.md)
- [Báo cáo đánh giá SQL Injection và cách phát hiện](PENTEST_REPORT.md)
- [Báo cáo khắc phục](REMEDIATION_REPORT.md)
- [Báo cáo kiểm thử lại](RETEST_REPORT.md)
- [Danh mục minh chứng](evidence/README.md)
- [Mô tả dự án cho CV](CV.md)
