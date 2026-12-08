# Khóa luận: Ứng dụng web quản lý KOL/KOC tích hợp AI Agent hỗ trợ booking

> Trạng thái: DÀN BÀI + khung đánh giá. Các mục đánh dấu **[CẦN ĐO]** phải điền bằng số liệu thật từ thực nghiệm, không dùng số mẫu.

## Chương 1. Mở đầu
- 1.1 Bối cảnh: influencer marketing, KOL/KOC trên TikTok Shop; booking thủ công qua Google Sheet/Zalo/Email.
- 1.2 Vấn đề: dữ liệu rời rạc, khó lọc theo tiêu chí, khó theo dõi tiến độ, tốn thời gian soạn lời mời và nhắc follow-up.
- 1.3 Mục tiêu (khớp 3 sản phẩm của đề tài): (1) web app quản lý; (2) AI Agent đề xuất + tự động hóa booking; (3) đánh giá so với quy trình thủ công.
- 1.4 Câu hỏi nghiên cứu: RQ1 AI Agent có rút ngắn thời gian booking không? RQ2 danh sách đề xuất có phù hợp hơn chọn thủ công không? RQ3 lỗi/bỏ sót follow-up có giảm không?
- 1.5 Phạm vi, đối tượng, giới hạn (dùng dữ liệu thứ cấp, không thử nghiệm trên creator thật ngoài phạm vi cho phép).

## Chương 2. Cơ sở lý thuyết và tổng quan
- Influencer marketing, KOL/KOC, vòng đời booking.
- Hệ gợi ý dựa trên luật/điểm số (rule-based scoring) và LLM agent; human-in-the-loop.
- Các công cụ liên quan (so sánh với quản lý bằng bảng tính, CRM chung).

## Chương 3. Dữ liệu thứ cấp
- 3.1 Nguồn: Kalodata (chỉ số creator: GMV 30 ngày, followers, engagement), Google Sheet booking nội bộ, file Excel nhập vào.
- 3.2 Lược đồ dữ liệu (theo `src/types/index.ts`): Creator, Campaign, Product, CollaborationRecord, OutreachQueueItem, Booking.
- 3.3 Quy trình nhập/chuẩn hóa: wizard ánh xạ cột, phát hiện xung đột (`dataImportUtils.ts`, `ConflictResolutionModal`).
- 3.4 Thống kê mô tả bộ dữ liệu: **[CẦN ĐO]** số creator, số chiến dịch, tỷ lệ thiếu dữ liệu theo trường, phân bố ngành hàng.
- 3.5 Đạo đức và quyền riêng tư: ẩn thông tin liên hệ, Private Vault mã hóa bằng PIN, API key giữ ở server.

## Chương 4. Thiết kế hệ thống
- 4.1 Yêu cầu chức năng / phi chức năng.
- 4.2 Kiến trúc: React 19 + Vite (client), Express (`server.ts`) làm proxy cho Gemini/Kalodata/Gmail, lưu trữ IndexedDB (Dexie) + file `.data`.
- 4.3 Module web app: Creators (tìm kiếm, lọc), Campaigns, Booking Operations (bảng + drawer + Kanban), Outreach, Analytics, Data Hub, phân quyền OWNER/ADMIN/MEMBER/VIEWER.
- 4.4 Máy trạng thái booking: Chưa liên hệ → Ready to Contact → Contacted → Cần Follow-up → Đã phản hồi; trạng thái nội dung: Chờ video → Chờ duyệt → Đã duyệt → Đã đăng.
- 4.5 AI Agent:
  - Creator Discovery / Fit Analyzer: điểm phù hợp theo trọng số (ngành 30, GMV 25, followers 15, engagement 15, lịch sử hợp tác 15), tự bỏ qua thành phần thiếu dữ liệu (`creatorFitScoring.ts`).
  - Outreach Agent: soạn lời mời cá nhân hóa, cần duyệt trước khi gửi (human-in-the-loop), gửi qua Gmail.
  - Follow-up Agent: quét creator đã liên hệ >48h chưa phản hồi.
  - Booking Copilot: hỏi đáp có ngữ cảnh qua Gemini (`/api/booking-copilot`).
- 4.6 Sơ đồ cần vẽ: use case, ERD, sequence (đề xuất → soạn mời → duyệt → gửi → đồng bộ phản hồi), kiến trúc triển khai.

## Chương 5. Kiểm thử
- 5.1 Kiểm thử đơn vị: hiện có 7 test pass (`npm test`: chat history, data control center, private vault). **Cần bổ sung** test cho `creatorFitScoring` và bộ lọc creator.
- 5.2 Kiểm thử chức năng theo kịch bản (bảng test case: mã, bước, kết quả mong đợi, kết quả thực tế) **[CẦN ĐO]**.
- 5.3 Kiểm thử tích hợp: Gmail gửi/đồng bộ phản hồi, nhập Google Sheet/Excel, xử lý thiếu API key.
- 5.4 Kiểm thử phân quyền và bảo mật.

## Chương 6. Đánh giá hiệu quả so với booking thủ công
Thiết kế thực nghiệm (cần thực hiện thật):
| Chỉ số | Thủ công | Có hệ thống + Agent | Cách đo |
|---|---|---|---|
| Thời gian chọn 20 creator cho 1 chiến dịch | [CẦN ĐO] | [CẦN ĐO] | bấm giờ, ≥ 5 người, ≥ 3 chiến dịch |
| Thời gian soạn 20 lời mời | [CẦN ĐO] | [CẦN ĐO] | bấm giờ |
| Độ phù hợp danh sách (chuyên gia chấm 1–5, mù nhãn) | [CẦN ĐO] | [CẦN ĐO] | 2–3 người chấm, tính độ đồng thuận |
| Số creator quá hạn follow-up bị bỏ sót | [CẦN ĐO] | [CẦN ĐO] | đếm trên cùng tập dữ liệu |
| Lỗi nhập liệu/trạng thái sai | [CẦN ĐO] | [CẦN ĐO] | đối chiếu |
| Tỷ lệ phản hồi lời mời (nếu được phép gửi thật) | [CẦN ĐO] | [CẦN ĐO] | gửi/nhận |
- Kiểm định: so sánh cặp (paired t-test hoặc Wilcoxon) nếu cỡ mẫu đủ; nêu rõ cỡ mẫu nhỏ nếu có.
- Mối đe dọa tính hợp lệ: cỡ mẫu nhỏ, người dùng quen hệ thống, dữ liệu thứ cấp có thể lệch.

## Chương 7. Kết luận và hướng phát triển
- Đóng góp, hạn chế (xem mục "Trung thực số liệu" dưới đây), hướng phát triển.

## Phụ lục
- A. Lược đồ dữ liệu đầy đủ; B. Prompt của agent; C. Bảng test case; D. Hướng dẫn cài đặt (`npm install`, `npm run dev`).

---

## Trung thực số liệu: việc cần làm trước khi viết Chương 5–6
Qua rà soát code, một số con số hiển thị trong UI là **giá trị gõ cứng, không đo từ hệ thống**, không được trích vào báo cáo như kết quả:
- `src/data/mockAgents.ts`: "Độ chính xác AI 94.2%", "185 qualified", `lastRun` đều là dữ liệu mẫu.
- `src/data/mock*.ts` là dữ liệu mẫu; chỉ dùng cho demo. Số liệu thống kê Chương 3 phải lấy từ bộ dữ liệu thứ cấp thật.
- Điểm AI Fit hiện là **luật có trọng số tự đặt**, chưa được hiệu chỉnh/kiểm chứng; báo cáo cần gọi đúng bản chất (rule-based), và nên đánh giá bằng chuyên gia chấm.
- Chức năng "tự động nhắc/cập nhật trạng thái" cần được kiểm chứng là chạy thật (hiện Follow-up Agent có trạng thái `waiting_review`), không chỉ hiển thị.
