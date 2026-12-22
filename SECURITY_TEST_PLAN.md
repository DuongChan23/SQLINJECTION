# Kế hoạch kiểm thử phòng thủ

| Phạm vi | Tiêu chí |
| --- | --- |
| SQLI-01 | Tài khoản đúng đăng nhập được. Mật khẩu sai bị từ chối. Truy vấn dùng placeholder. |
| SQLI-02 | Tìm được tiêu đề có dấu nháy trong dữ liệu thông thường. Từ khóa không khớp trả danh sách rỗng. |
| SQLI-03 | Tiêu đề và nội dung được lưu và hiển thị đúng. Form không hợp lệ không tạo bài. |
| AUTH | Trang blog yêu cầu phiên hợp lệ. Sau logout, cookie của phiên cũ mất hiệu lực. |
| CSRF | Thiếu token hoặc origin khác làm yêu cầu tạo bài bị từ chối. |
| DB | Bài viết còn sau restart. Schema từ ứng dụng khác bị từ chối. |
| Isolation | Hai HTTP server Secure cấu hình DB và khóa riêng. Dữ liệu bài viết và phiên không dùng chung. |

Test tạo hai HTTP server độc lập trong cùng runner để xác minh cấu hình. Ảnh UI và minh chứng thực nghiệm của bản lab trước đây vẫn cần bổ sung nếu sử dụng trong báo cáo portfolio.
