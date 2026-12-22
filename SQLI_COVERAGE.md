# Ma trận kiểm thử phòng thủ SQL Injection

Bản Secure hiện theo dõi **8 hạng mục**. Ba hạng mục đầu tương ứng với các vị trí SQL Injection đã được xác định trong mã cũ. Năm hạng mục tiếp theo là phạm vi bổ sung để kiểm tra các điều kiện và kiểm soát xung quanh luồng dữ liệu. [Báo cáo phát hiện](PENTEST_REPORT.md) · [Báo cáo khắc phục](REMEDIATION_REPORT.md)

| Hạng mục | Cách kiểm tra trên Secure | Kết quả |
| --- | --- | --- |
| SQLI-01 · Đăng nhập | Tài khoản hợp lệ vào được blog. Mật khẩu sai trả 401. | Đạt |
| SQLI-02 · Tìm kiếm | Tiêu đề có dấu nháy vẫn tìm được. Từ khóa không khớp trả danh sách rỗng. | Đạt |
| SQLI-03 · Tạo bài | Bài hợp lệ được lưu và hiển thị. Form thiếu tiêu đề bị từ chối. | Đạt |
| Quyền xem bài | Tài khoản thứ hai chỉ thấy bài chia sẻ. Tìm cả tiêu đề và nội dung bài riêng tư đều trả danh sách rỗng. | Đạt |
| Sắp xếp | Mặc định bài mới trước. Đổi sang cũ trước cho thứ tự ngược lại. Giá trị sai hoặc tham số lặp trả 400. | Đạt |
| Dữ liệu đã lưu | Khởi động lại server kiểm thử rồi tìm dấu nháy và ký tự `%_` trong dữ liệu mẫu theo nghĩa đen. | Đạt |
| Cookie phiên | Cookie sai định dạng hoặc có phiên hết hạn bị xóa và chuyển về trang đăng nhập. | Đạt |
| Lỗi SQLite | Fixture gây lỗi ghi trong SQLite tạm. HTTP trả thông báo chung, log có nhóm sự kiện và bài không được tạo. | Đạt |

Ngoài 8 hạng mục, bài kiểm thử nâng cấp xác nhận schema Secure v1 chuyển sang v2 và giữ tài khoản, bài viết. Bài viết có sẵn mặc định chia sẻ với các tài khoản đã đăng nhập. Ca từ chối database thuộc ứng dụng khác vẫn đạt.

Hồ sơ thực hành 16 bài là tài liệu riêng. App này chỉ dùng ca kiểm thử phòng thủ và dữ liệu mẫu. [Log tích hợp](evidence/coverage-local-verification.txt) · [Log Chrome](evidence/browser-extended.txt) · [Ảnh giao diện mobile](evidence/secure-controls-mobile.png)
