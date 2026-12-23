# Báo cáo kiểm thử lại bản Secure

Kết quả trong [log local](evidence/local-verification.txt) được ghi trên Windows với Node.js 24 và SQLite tạm. Log có dấu thời gian, phiên bản công cụ, SHA-256 của các tệp chính và mã thoát.

| Kiểm tra | Kết quả tại lần chạy đã lưu |
| --- | --- |
| Cú pháp JavaScript | 3/3 đạt |
| Luồng đăng nhập, tạo bài, tìm kiếm và đăng xuất | Đạt. Tiêu đề có dấu nháy được lưu và tìm theo dữ liệu chữ. |
| Validation, CSRF và Origin | Đạt. Yêu cầu không hợp lệ bị từ chối. |
| Persistence và phân tách cấu hình | Đạt. Bài còn sau restart. Hai instance có database và khóa riêng. |
| Từ chối schema cũ | Đạt. Schema đối chiếu giữ nguyên. |
| npm audit | 0 lỗ hổng được báo tại thời điểm chạy. |

## Bản mở rộng

Đạt 9/9 ca tích hợp và 6/6 mục nghiệm thu Chrome trên database tạm. Xem [ma trận 8 hạng mục và ca nâng cấp SQLite](SQLI_COVERAGE.md).

Xem [đối chiếu dòng mã, bản sửa và ca kiểm thử theo từng phát hiện](evidence/FINDINGS.md).

## Đối chiếu theo phát hiện

| Mã | Kiểm tra trên Secure | Kết quả |
| --- | --- | --- |
| SQLI-01 | Đăng nhập bằng tài khoản hợp lệ. Gửi mật khẩu sai với form và CSRF hợp lệ. | Đăng nhập thành công. Mật khẩu sai trả 401. |
| SQLI-02 | Tìm tiêu đề có dấu nháy. Tìm từ khóa không khớp. Gửi trường tìm kiếm lặp. | Trả bài tương ứng, danh sách rỗng hoặc phản hồi 400 theo từng trường hợp. |
| SQLI-03 | Tạo bài hợp lệ. Gửi form thiếu tiêu đề khi đã xác thực. Kiểm tra danh sách sau yêu cầu bị từ chối. | Bài hợp lệ xuất hiện. Form lỗi trả 400 và không tạo bài trong ca đó. |

Các kết quả trên xác nhận hồi quy ứng dụng Secure. Kết luận về tác động trên bản cũ dựa vào [dấu vết mã nguồn](PENTEST_REPORT.md).

## Nghiệm thu trên trình duyệt

Chrome headless đạt 5/5 trên database tạm. Ca kiểm tra xác nhận POST đăng nhập cùng origin, tạo và tìm bài tiếng Việt, logout, lưu bài khi khởi động một tiến trình mới và bố cục tại 390 × 844. [Log nghiệm thu](evidence/browser-acceptance.txt) · [Ảnh điện thoại](evidence/secure-mobile.png)

Ảnh trong [danh mục minh chứng](evidence/README.md) ghi nhận giao diện thực tế. Các ca kiểm thử trên là kiểm thử phòng thủ cho Secure. Phần so sánh hành vi thực nghiệm của bản Vulnerable và ảnh trước khắc phục chưa được ghi nhận.
