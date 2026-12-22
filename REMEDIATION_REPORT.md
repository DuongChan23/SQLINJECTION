# Báo cáo khắc phục SQL Injection

Phạm vi là ba luồng SQL của ứng dụng blog. Mốc đối chiếu là [mã nguồn GitHub tại commit f030c68](https://github.com/DuongChan23/SQLINJECTION/blob/f030c68d4ec522bfc5c7319cdb6dcfe42a94f3c6/server.js). Kết quả dưới đây dựa trên rà soát mã nguồn và kiểm thử phòng thủ của bản Secure độc lập.

| Hạng mục | Nguyên nhân trong phiên bản đối chiếu | Thay đổi trong bản Secure |
| --- | --- | --- |
| SQLI-01 · Đăng nhập | Tên đăng nhập và mật khẩu được nối vào truy vấn của luồng Vulnerable | Hàm tìm tài khoản trong `database.js` bind tên đăng nhập. `server.js` xác minh mật khẩu bằng scrypt. |
| SQLI-02 · Tìm kiếm | Từ khóa được nối vào điều kiện SQL của luồng Vulnerable | Truy vấn cố định bind từ khóa. `instr` tìm chuỗi theo nghĩa đen trong tiêu đề và nội dung. |
| SQLI-03 · Tạo bài | Tiêu đề và nội dung được nối vào lệnh ghi của luồng Vulnerable | Lệnh INSERT bind các trường bài viết. ID tác giả lấy từ phiên phía máy chủ. |

Bản Secure còn dùng SQLite, khóa ký JWT và tên cookie riêng. Endpoint thay đổi dữ liệu kiểm tra CSRF. Đăng xuất xóa phiên ở phía máy chủ. Các cơ chế này có phạm vi riêng với việc ràng buộc tham số SQL.

Báo cáo xác nhận cấu trúc truy vấn từ mã nguồn Secure. Không có kết quả tái hiện trước và sau bằng payload trong gói này. Xem [báo cáo kiểm thử lại](RETEST_REPORT.md).
