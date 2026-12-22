# Kiến trúc Secure

```mermaid
flowchart LR
    UI[Trình duyệt local] --> HTTP[Express trên 127.0.0.1]
    HTTP --> UI2[EJS]
    HTTP --> DB[(SQLite riêng)]
    HTTP --> AUTH[Xác thực JWT và kiểm tra phiên]
    AUTH --> DB
```

- `server.js` đọc cấu hình, xác thực, xử lý form và render EJS. `database.js` khởi tạo và kiểm tra định danh schema, sau đó chuẩn bị truy vấn có tham số.
- Đăng nhập lấy tài khoản bằng username đã bind rồi kiểm tra mật khẩu với scrypt. JWT được ký bằng khóa cấu hình riêng. Mỗi request có xác thực cũng cần tìm được phiên hợp lệ trong SQLite. Đăng xuất xóa phiên.
- Tìm kiếm dùng `instr` với tham số để so khớp chuỗi theo nghĩa đen. Tạo bài bind tiêu đề, nội dung và ID người dùng từ phiên.
- Tên cookie riêng và khóa JWT riêng phục vụ tách phiên. Cookie được giới hạn theo hostname và path. Các ứng dụng trên cùng hostname dùng chung phạm vi cookie dù khác cổng, vì vậy giữ tên cookie riêng. Các yêu cầu POST có Origin đi qua kiểm tra origin và form yêu cầu token CSRF.
- Database của ứng dụng khác bị từ chối. Schema Secure v1 được nâng lên v2 trong một transaction. Bài hiện có mặc định chia sẻ với người đã đăng nhập. Tìm kiếm áp dụng quyền xem từ ID người dùng trong phiên và truy vấn bind lựa chọn sắp xếp.
- Đây là bản dựng lại từ ba luồng Secure của `main`, dùng `node:sqlite` của Node.js 24 thay cho gói native `sqlite3`. Phần cấu hình bootstrap, schema, session và CSS được dựng lại.
