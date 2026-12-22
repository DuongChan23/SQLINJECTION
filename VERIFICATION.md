# Kết quả xác minh

Bản mở rộng đạt 9/9 ca tích hợp, 6/6 mục Chrome và 3/3 kiểm tra cú pháp. [Log tích hợp](evidence/coverage-local-verification.txt) · [Log trình duyệt](evidence/browser-extended.txt)

## Bản v1.0.0

- Windows với Node.js v24.21.0. Cài sạch từ lockfile bằng `npm ci --ignore-scripts`.
- Kiểm tra cú pháp JavaScript đạt 3/3 và kiểm thử HTTP với SQLite tạm đạt 4/4. `npm audit` báo 0 lỗ hổng tại thời điểm chạy. [Log local](evidence/local-verification.txt)
- Kiểm tra CLI trước đó xác nhận trang đăng nhập trả HTTP 200 HTML và `/healthz` trả HTTP 200 JSON.
- Nghiệm thu Chrome headless đạt 5/5, gồm luồng đăng nhập, tạo và tìm bài tiếng Việt, đăng xuất, dữ liệu sau restart và giao diện 390 × 844. [Log trình duyệt](evidence/browser-acceptance.txt) · [Ảnh giao diện điện thoại](evidence/secure-mobile.png)
- Kiểm thử tự động và nghiệm thu chạy local với database tạm. Báo cáo áp dụng cho bản Secure.
