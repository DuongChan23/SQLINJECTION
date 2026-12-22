# Báo cáo khắc phục SQL Injection

Bản Secure xử lý trực tiếp nguyên nhân gốc bằng truy vấn tham số hóa. SQLite nhận cấu trúc SQL cố định và nhận các giá trị của người dùng qua tham số riêng. Cách này áp dụng cho cả SELECT và INSERT. [Báo cáo phát hiện và phương pháp rà soát](PENTEST_REPORT.md) · [Hướng dẫn OWASP về phòng ngừa SQL Injection](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)

| Phát hiện | Thay đổi trong bản Secure | Tiêu chí xác nhận |
| --- | --- | --- |
| [SQLI-01 · Đăng nhập](PENTEST_REPORT.md#sqli-01--đăng-nhập) | Chuẩn bị SELECT với tham số username. So khớp mật khẩu với hash scrypt ở tầng ứng dụng. Chỉ cấp phiên khi xác thực thành công. | Tài khoản hợp lệ đăng nhập được. Mật khẩu sai trả 401. |
| [SQLI-02 · Tìm kiếm](PENTEST_REPORT.md#sqli-02--tìm-kiếm-bài-viết) | Chuẩn bị truy vấn có tham số cho từ khóa. `instr` thực hiện so khớp chuỗi theo nghĩa đen trên tiêu đề và nội dung. | Tìm được tiêu đề có dấu nháy. Từ khóa không khớp trả danh sách rỗng. |
| [SQLI-03 · Tạo bài](PENTEST_REPORT.md#sqli-03--tạo-bài-viết) | Chuẩn bị INSERT với ba tham số ràng buộc. Lấy ID tác giả từ phiên và kiểm tra độ dài, kiểu dữ liệu của form. | Dữ liệu hợp lệ được lưu và hiển thị. Form thiếu tiêu đề trả 400, danh sách vẫn trống trong ca từ chối. |

## Kiểm soát bổ sung

Bản Secure dùng file SQLite, khóa JWT và tên cookie riêng. Các yêu cầu thay đổi dữ liệu kiểm tra CSRF. Đăng xuất thu hồi phiên trong SQLite. Khởi động phát hiện schema cũ để tránh dùng nhầm database. [Kiến trúc](ARCHITECTURE.md) · [Mô hình rủi ro](THREAT_MODEL.md)

Cách tìm theo nghĩa đen là quyết định thiết kế của bản mới. Kết quả kiểm thử xác nhận ba luồng trong phạm vi báo cáo và hành vi của các ca đã ghi. Khi thêm truy vấn mới có dữ liệu từ HTTP, tiếp tục kiểm tra tại điểm gọi driver và bổ sung hồi quy tương ứng. [Báo cáo kiểm thử lại](RETEST_REPORT.md)
