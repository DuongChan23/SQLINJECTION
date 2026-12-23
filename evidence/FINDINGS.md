# Đối chiếu minh chứng SQL Injection

Bảng nối từng phát hiện từ mã nguồn cũ tới truy vấn đã sửa và ca hồi quy của bản Secure. Hai mốc đối chiếu là commit `f030c68` và release `v1.1.0`. Kết quả của bản cũ đến từ rà soát mã nguồn. Kết quả thực thi bên dưới áp dụng cho Secure trên SQLite tạm.

| Phát hiện | Mã nguồn chỉ ra nguyên nhân | Bản sửa | Ca kiểm thử và kết quả |
| --- | --- | --- | --- |
| SQLI-01 · Đăng nhập | [Form → truy vấn → cấp phiên](https://github.com/DuongChan23/SQLINJECTION/blob/f030c68d4ec522bfc5c7319cdb6dcfe42a94f3c6/server.js#L124-L142) | [Tìm người dùng bằng tham số và xác minh mật khẩu](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/server.js#L137-L152) | [Mật khẩu sai trả 401](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/test/app.test.js#L109-L125). Đăng nhập hợp lệ đã chạy trong nghiệm thu Chrome. |
| SQLI-02 · Tìm kiếm | [Từ khóa trở thành một phần điều kiện SQL](https://github.com/DuongChan23/SQLINJECTION/blob/f030c68d4ec522bfc5c7319cdb6dcfe42a94f3c6/server.js#L171-L191) | [Bind từ khóa và áp dụng quyền xem](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/database.js#L34-L42) | [Tìm theo chuỗi có dấu nháy và từ khóa không khớp](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/test/app.test.js#L92-L101). Bài riêng tư bị lọc khi tìm từ tài khoản khác. |
| SQLI-03 · Tạo bài | [Tiêu đề và nội dung được ghép vào INSERT](https://github.com/DuongChan23/SQLINJECTION/blob/f030c68d4ec522bfc5c7319cdb6dcfe42a94f3c6/server.js#L195-L211) | [Bind giá trị bài viết và lấy tác giả từ phiên](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/server.js#L159-L168) | [Tạo bài hợp lệ](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/test/app.test.js#L92-L97). [Yêu cầu thiếu tiêu đề bị từ chối và không tạo bài](https://github.com/DuongChan23/SQLINJECTION/blob/v1.1.0/test/app.test.js#L125-L130). |

[Log 9 ca tích hợp](coverage-local-verification.txt) · [Log 6 mục Chrome](browser-extended.txt) · [Báo cáo tìm lỗi](../PENTEST_REPORT.md) · [Báo cáo khắc phục](../REMEDIATION_REPORT.md) · [Kiểm thử lại](../RETEST_REPORT.md)
