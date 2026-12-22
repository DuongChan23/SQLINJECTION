# Kết quả xác minh local

- Môi trường Windows, Node.js v24.21.0 và npm 11.19.0.
- Cài đặt sạch từ lockfile bằng npm ci với install scripts bị tắt.
- Kiểm tra cú pháp JavaScript đạt 3/3. Kiểm thử HTTP và SQLite đạt 4/4.
- CLI smoke test đạt. Trang đăng nhập trả 200 HTML và healthz trả 200 JSON.
- npm audit báo 0 lỗ hổng tại thời điểm kiểm tra.

GitHub Actions đã có cấu hình trong gói. Chưa push hoặc chạy workflow trên GitHub. Các kết quả áp dụng cho bản Secure dựng lại trong gói này. Chưa kiểm tra giao diện trên trình duyệt hoặc tái sử dụng dữ liệu SQLite cũ.


Đã chạy lại 4/4 ca sau khi sửa chính sách Referrer-Policy. Các ca POST hợp lệ gửi Origin cùng địa chỉ. Origin null hoặc khác cổng vẫn trả 403.
