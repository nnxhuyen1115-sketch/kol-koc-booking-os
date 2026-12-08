# Private Vault Design

## Phạm vi

Kho dữ liệu riêng cho Owner, nằm trong Cài đặt. Kho lưu ghi chú, thông tin liên hệ, liên kết và nội dung nội bộ; không tự đưa dữ liệu vào AI Chat hay Team Chat.

## Bảo mật

- Tab chỉ render khi `isOwner`.
- Mọi thao tác đọc phải mở khóa bằng PIN riêng tối thiểu 6 ký tự.
- PIN không lưu. Khóa mã hóa được dẫn xuất bằng PBKDF2-SHA-256 và salt ngẫu nhiên.
- Payload được mã hóa AES-GCM 256-bit với IV mới sau mỗi lần lưu.
- Toàn bộ tiêu đề và nội dung đều nằm trong ciphertext; localStorage chỉ chứa envelope mã hóa.
- Tự khóa khi reload và có nút khóa ngay.

## Giới hạn trung thực

Ứng dụng hiện dùng xác thực mô phỏng phía client, chưa có session server. PIN mã hóa bảo vệ dữ liệu khi người khác dùng cùng ứng dụng/trình duyệt nhưng không thay thế đăng nhập server, quản lý khóa hoặc sao lưu bảo mật cấp doanh nghiệp.

## UX

- Trạng thái chưa tạo → tạo PIN và xác nhận.
- Trạng thái khóa → nhập PIN, báo sai PIN rõ ràng.
- Trạng thái mở → tạo/sửa/xóa item; phân loại Ghi chú, Liên hệ, Link, Bí mật.
- Xóa kho cần xác nhận và được mô tả là không thể khôi phục.
