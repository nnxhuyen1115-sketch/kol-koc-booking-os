# Implementation Plan: Data & Communication Control Center

1. Viết test cho phép tổng hợp trạng thái nguồn và chỉ số vận hành.
2. Viết test cho bộ lưu/đọc lịch sử AI Chat có xử lý dữ liệu lỗi và giới hạn bản ghi.
3. Cài đặt các service thuần, chạy test tới khi pass.
4. Xây `DataConnectionControlCenter` bằng dữ liệu creators/import history và trạng thái Google Sheet/Gmail.
5. Gắn control center vào Data Hub, loại bỏ các con số trạng thái mock trong vùng tổng quan.
6. Nối persistence vào Booking Copilot và đổi tab History sang lịch sử thật.
7. Bổ sung loading/error/retry cho Team Chat.
8. Chạy test, type-check, build và kiểm tra giao diện localhost.
