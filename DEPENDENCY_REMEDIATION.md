# Báo cáo dependencies

Bản Secure thay binding npm `sqlite3` của bản cũ bằng `node:sqlite` đi kèm Node.js 24.15 trở lên trong nhánh 24. Cài ứng dụng theo `package-lock.json` bằng `npm ci --ignore-scripts`. Tài liệu: [Node.js SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html).

| Dependency trực tiếp | Phiên bản trong lockfile | Vai trò |
| --- | --- | --- |
| `cookie-parser` | 1.4.7 | Đọc cookie từ HTTP request |
| `ejs` | 3.1.10 | Render form và trang blog |
| `express` | 4.22.3 | HTTP, route và middleware |
| `jsonwebtoken` | 9.0.3 | Ký và xác minh JWT |

Lần xác minh được lưu đã cài sạch từ lockfile, kiểm tra cú pháp đạt 3/3, kiểm thử tích hợp đạt 4/4 và `npm audit --audit-level=high` báo 0 lỗ hổng. Kết quả phản ánh dữ liệu advisory tại thời điểm chạy. Chạy lại audit và các ca hồi quy sau khi cập nhật lockfile. [Log local](evidence/local-verification.txt) · [Tài liệu npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit).
