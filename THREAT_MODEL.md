# Mô hình rủi ro của Secure App

## Phạm vi và tài sản

Ứng dụng Express chạy trên loopback IPv4 và dùng dữ liệu mẫu. Tài sản cần bảo vệ gồm mật khẩu, khóa JWT, phiên đăng nhập, bài viết, file SQLite và kết quả kiểm thử. Ranh giới chính nằm giữa trình duyệt và tiến trình HTTP, giữa tiến trình và file SQLite, và giữa workspace local và GitHub công khai. Xem [sơ đồ kiến trúc](ARCHITECTURE.md).

| Rủi ro | Kiểm soát trong bản Secure | Căn cứ hoặc giới hạn |
| --- | --- | --- |
| Dữ liệu form thay đổi cấu trúc SQL | Các truy vấn đăng nhập, tìm kiếm và tạo bài dùng câu SQL cố định với tham số bind. | Rà soát `database.js` và kiểm thử với dữ liệu hợp lệ, ký tự thông thường và dữ liệu bị từ chối. |
| Bài riêng tư xuất hiện với tài khoản khác | Điều kiện quyền xem áp dụng cùng lúc với tiêu đề và nội dung tìm kiếm. ID người xem lấy từ phiên đã xác minh. | Ca hai tài khoản xác nhận bài riêng tư bị lọc khỏi danh sách lẫn tìm kiếm. |
| Yêu cầu POST được gửi từ trang khác | Kiểm tra Origin khi có header, token CSRF cho form và cookie SameSite=Strict. | Test thiếu token, Origin khác và Origin null. Chính sách Referrer-Policy cho phép form cùng origin gửi header đúng. |
| Cookie cũ tiếp tục truy cập sau logout | Kiểm tra JWT với issuer, audience, thuật toán cấu hình và phiên phía máy chủ. Logout xóa phiên. | Test phát lại cookie sau logout và thử cookie giữa hai cấu hình độc lập. |
| Hai cấu hình dùng nhầm dữ liệu hoặc khóa | Biến môi trường, tên cookie và file SQLite riêng. SQLite kiểm tra định danh và phiên bản schema trước khi dùng. | Test hai instance và từ chối schema cũ. Hai cổng cùng hostname vẫn chung phạm vi cookie của trình duyệt. |
| Secret hoặc dữ liệu demo xuất hiện trên GitHub | Loại `.env`, database, log và thư mục cài package qua `.gitignore`. Chọn các tệp minh chứng trước khi stage. | Log kiểm thử chỉ dùng database tạm và ảnh có tài khoản demo. Rà soát file được theo dõi trước mỗi lần công bố. |

## Giới hạn

Ứng dụng dùng HTTP loopback. Một tiến trình chạy dưới cùng tài khoản hệ điều hành có thể có quyền đọc cấu hình hoặc file SQLite. Ứng dụng chưa có giới hạn số lần đăng nhập hoặc cơ chế vận hành cho mạng công khai. Phạm vi nghiệm thu của đợt này là bản Secure local. Kết quả của bản lab cũ chỉ có căn cứ rà soát mã nguồn.

Xem [báo cáo kiểm thử lại](RETEST_REPORT.md) và [minh chứng nghiệm thu](evidence/README.md).
