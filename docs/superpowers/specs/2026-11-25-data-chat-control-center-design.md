# Data & Communication Control Center

## Mục tiêu

Biến Data Hub thành màn hình vận hành có cấu trúc rõ ràng, dùng dữ liệu thật để cho biết nguồn nào đã kết nối, dữ liệu đang được xử lý ra sao và phần nào cần người dùng kiểm tra. Đồng thời bảo đảm Team Chat và Trợ lý AI có lịch sử ổn định sau khi tải lại trang.

## Cấu trúc đã duyệt

1. Thanh sức khỏe hệ thống: trạng thái tổng thể, thời điểm kiểm tra gần nhất và nút kiểm tra lại.
2. Pipeline ba tầng: Nguồn dữ liệu → Kiểm tra/xử lý → Kết quả sử dụng.
3. Chỉ số vận hành: creator trong kho, phiên import, creator cần rà soát Kalodata và lỗi import.
4. Nhật ký đồng bộ: lấy trực tiếp từ ImportSession, không dùng số mock.
5. Không gian giao tiếp: hiển thị trạng thái Team Chat và lịch sử AI; hai công cụ vẫn mở riêng để giữ thao tác gọn.

## Nguyên tắc dữ liệu

- Google Sheet là nguồn theo dõi tiến độ booking.
- Excel/CSV đưa creator vào Candidate Pool để lọc và enrich Kalodata.
- Gmail chỉ báo kết nối dựa trên endpoint server hiện có.
- Kalodata được đánh giá bằng trạng thái enrich thực tế của creator.
- AI Chat lưu cục bộ theo workspace và ngữ cảnh, giới hạn số tin để tránh phình localStorage.
- Team Chat tiếp tục lưu trên server, có loading, lỗi và retry rõ ràng.
- Nút “Kiểm tra kết nối” chỉ đọc trạng thái; không tự gửi mail, ghi Sheet hay gọi enrich hàng loạt.

## UX/UI

- Giữ nền sáng, coral làm màu hành động chính, violet cho AI/Kalodata, emerald cho trạng thái tốt và amber cho mục cần chú ý.
- Không dùng gradient lớn trộn hai màu trong nội dung chính.
- Card nhỏ, mật độ thông tin vừa phải, responsive từ mobile tới desktop.
- Mọi trạng thái đều có nhãn chữ bên cạnh màu để dễ hiểu và hỗ trợ khả năng tiếp cận.

## Tiêu chí hoàn thành

- Data Hub hiển thị trạng thái nguồn và số liệu thật.
- Reload trang không làm mất lịch sử AI Chat.
- Team Chat báo lỗi và cho phép thử lại khi server không phản hồi.
- Build và type-check thành công; các hàm tổng hợp/persistence có test tự động.
