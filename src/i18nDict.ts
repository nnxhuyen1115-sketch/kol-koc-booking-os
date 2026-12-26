/**
 * Từ điển Việt → Anh cho các chuỗi giao diện cố định (nhãn, tiêu đề, nút, trạng thái, gợi ý).
 * Bộ dịch DOM (i18nDom.ts) dùng bảng này khi chọn tiếng Anh; chuỗi nào chưa có thì giữ nguyên tiếng Việt.
 * Khóa là câu tiếng Việt nguyên văn đã gộp khoảng trắng. Dữ liệu người dùng (tên creator, sản phẩm...) không nằm ở đây.
 */
export const EN: Record<string, string> = {
  // ---- chung ----
  'Trợ lý AI': 'AI Assistant', 'Mở Trợ lý AI': 'Open AI Assistant', 'Tùy chọn': 'Optional', 'Tất cả': 'All', 'Chi tiết': 'Details', 'Chi Tiết': 'Details',
  'Chuyển': 'Move', 'Chuyển trạng thái': 'Change status', 'Thao tác': 'Actions', 'Đặt lại': 'Reset', 'Lưu thay đổi': 'Save changes', 'Chưa có dữ liệu': 'No data yet',
  'Đang chọn': 'Selected', 'Chuyển sang': 'Switch to', 'Thêm Creator': 'Add Creator', 'Xuất dữ liệu': 'Export data', 'Xuất Excel': 'Export Excel',
  'Chiến dịch': 'Campaigns', 'đang chạy': 'running', 'thành viên': 'members', 'Gỡ': 'Remove', 'Mời': 'Invite', 'Bạn:': 'You:',
  'Hiển thị': 'Showing', 'đến': 'to', 'trong tổng số': 'of', 'bản ghi': 'records', 'sản phẩm': 'products', 'Tổng cộng:': 'Total:',
  // ---- Analytics ----
  'Báo cáo Booking': 'Booking Report', 'Chỉ sử dụng dữ liệu booking đã import.': 'Uses imported booking data only.', 'Năm nay': 'This year',
  'Tiến độ booking': 'Booking progress', 'Tính từ': 'Based on', 'bản ghi trong phạm vi đang chọn.': 'records in the selected range.',
  'Tổng booking': 'Total bookings', 'Creator duy nhất': 'Unique creators', 'Có mã vận đơn': 'With tracking number', 'Đã Air': 'Aired', 'Có Code Ads': 'With Ads code',
  'Leader đã duyệt': 'Leader approved', 'Tỷ lệ Air': 'Air rate', 'Phễu trạng thái thực tế': 'Actual status funnel', 'Video Air theo tuần': 'Videos aired per week',
  'Hiệu suất theo booking': 'Booking performance', 'Tổng hợp trực tiếp theo Sản phẩm và PIC từ các bản ghi đã import.': 'Summarised by product and owner (PIC) from imported records.',
  'Theo sản phẩm': 'By product', 'Theo PIC': 'By PIC', 'đã Air': 'aired', 'Hiệu quả kinh doanh': 'Business results',
  'Chỉ hiển thị khi có nguồn GMV, đơn hàng hoặc doanh thu được đồng bộ.': 'Shown only when GMV, order or revenue data is synced.', 'Đơn hàng': 'Orders', 'Chuyển đổi': 'Conversion',
  'Chưa có ngày Air thực tế hợp lệ để tổng hợp theo tuần.': 'No valid actual Air dates to group by week yet.', 'Có mã vận đơn ': 'With tracking number',
  // ---- Booking operations ----
  'Theo dõi Booking': 'Booking Tracking', 'Tạo Booking': 'Create Booking', 'Tổng Booking': 'Total Bookings', 'Chưa có VĐ': 'No tracking', 'Cần xuất kho': 'Needs dispatch',
  'Chờ duyệt / Air': 'Awaiting approval / Air', 'Chuẩn bị xuất bản': 'Preparing to publish', 'Trễ hạn Air': 'Air overdue', 'Cần nhắc creator': 'Remind creator',
  'Đã đăng bài': 'Posted', 'Đã Air & Nghiệm thu': 'Aired & accepted', 'Tất cả sản phẩm': 'All products', 'Tất cả PIC': 'All PICs', 'Trạng thái: Tất cả': 'Status: All',
  'Đặt lại lọc': 'Reset filters', 'Tiêu chuẩn': 'Standard', 'Báo giá': 'Quote', 'Vận đơn': 'Tracking', 'Chưa có mã vận đơn': 'No tracking number yet',
  'Có đơn · nên booking lần 2': 'Has orders · consider a 2nd booking', 'Đang vận chuyển': 'In transit', 'Đã nhận hàng': 'Delivered', 'Đã duyệt': 'Approved',
  'Tải các booking đang hiển thị (theo bộ lọc) về file Excel': 'Download the bookings shown (per filters) as an Excel file', 'Xóa toàn bộ dữ liệu booking': 'Delete all booking data',
  'Tìm theo Creator ID, tên Creator, mã vận đơn hoặc sản phẩm...': 'Search by Creator ID, name, tracking number or product...', 'Lọc sản phẩm': 'Filter by product', 'Lọc PIC': 'Filter by PIC',
  'Lọc trạng thái booking': 'Filter by booking status', 'Mật độ bảng': 'Table density', 'Sao chép Code Ads': 'Copy Ads code',
  // ---- Campaigns ----
  'Chiến dịch Booking KOC': 'KOC Booking Campaigns', 'Quản lý các đợt phát động booking theo mùa, mục tiêu GMV và sản phẩm trọng điểm.': 'Manage seasonal booking drives, GMV goals and key products.',
  'Tạo chiến dịch': 'Create campaign', 'Đang chạy': 'Running', 'GMV tạo ra': 'GMV generated', 'Đã liên hệ': 'Contacted', 'Còn lại': 'Remaining', 'Hoàn thành': 'Completed', 'Đã đủ': 'Full',
  'Đang booking': 'Booking in progress', 'Đã đủ booking': 'Booking complete', 'Tìm kiếm chiến dịch theo tên, ngành hàng...': 'Search campaigns by name or category...', 'Lọc trạng thái chiến dịch': 'Filter by campaign status',
  // ---- Creators ----
  'Danh sách Creators & KOC': 'Creators & KOC List', 'Quản lý phễu từ Candidate Pool, Outreach đến Booking hợp tác cho': 'Manage the funnel from Candidate Pool and Outreach to Booking collaboration for',
  'Import Excel tìm Creator phù hợp': 'Import Excel to find matching creators', 'Tất cả Category': 'All categories', 'GMV 30D: Tất cả': 'GMV 30D: All', 'AI Fit Score: Tất cả': 'AI Fit Score: All',
  'Liên hệ: Tất cả': 'Contact: All', '+ Thêm bộ lọc': '+ Add filter', 'Lưu bộ lọc': 'Save filter', 'Sắp xếp:': 'Sort:', 'AI Fit Score (Cao nhất)': 'AI Fit Score (highest)',
  'GMV 30D (Cao nhất)': 'GMV 30D (highest)', 'Followers (Cao nhất)': 'Followers (highest)', 'Chưa đồng bộ': 'Not synced', 'Cân nhắc': 'Consider', 'Chuyển sang Booking': 'Move to Booking',
  'Lọc category': 'Filter by category', 'Lọc GMV 30 ngày': 'Filter by 30-day GMV', 'Lọc AI Fit Score': 'Filter by AI Fit Score', 'Lọc liên hệ': 'Filter by contact', 'Đặt lại bộ lọc': 'Reset filters',
  'Tìm theo tên, username TikTok, niche...': 'Search by name, TikTok username, niche...', 'Xem dạng Bảng': 'Table view', 'Xem dạng Thẻ': 'Card view', 'AI Fit: Cân nhắc': 'AI Fit: Consider', 'Xem Profile chi tiết': 'View full profile',
  // ---- Kanban ----
  'Kanban Pipeline Toàn Diện': 'Full Kanban Pipeline', 'Theo dõi luồng xử lý KOC qua 9 bước tiếp cận từ Mới đến Hoàn thành bài đăng.': 'Track KOCs through 9 outreach steps, from New to Post completed.',
  'Tất cả chiến dịch (3)': 'All campaigns (3)', 'Mới': 'New', 'Đủ điều kiện': 'Qualified', 'Sẵn sàng liên hệ': 'Ready to contact', 'Đã phản hồi': 'Replied', 'Quan tâm': 'Interested',
  'Đã đồng ý': 'Accepted', 'Đã cập nhật vận đơn': 'Shipping updated', 'Chọn chiến dịch': 'Select campaign', 'Kéo thả KOC vào đây': 'Drag KOCs here',
  // ---- Outreach ----
  'Trung Tâm Tiếp Cận & Outreach AI': 'Outreach Center & AI Outreach', 'Thiết lập kịch bản tiếp cận, cá nhân hóa AI và quản lý hàng đợi gửi tin nhắn cho từng KOC.': 'Set up outreach scripts, personalise with AI and manage the message queue for each KOC.',
  'Hàng đợi tiếp cận (Queue)': 'Outreach queue', 'Thiết lập tiếp cận (Outreach Setup)': 'Outreach setup', 'Duyệt trước khi gửi': 'Review before sending', '· không tự động gửi tin nhắn': '· no messages are sent automatically',
  'Thiết lập tiếp cận mới': 'New outreach setup', 'Tất cả Message Status': 'All message statuses', 'Tất cả Contact Status': 'All contact statuses', 'Tất cả kênh': 'All channels',
  'HÀNG ĐỢI TIẾP CẬN (OUTREACH QUEUE)': 'OUTREACH QUEUE', 'Không có creator nào trong hàng đợi phù hợp với bộ lọc.': 'No creators in the queue match the filters.',
  'Thiết lập kịch bản và tạo tin nhắn mới ngay →': 'Set up a script and create new messages now →', 'Tìm KOC, username, sản phẩm, chiến dịch...': 'Search KOC, username, product, campaign...',
  'Lọc trạng thái tin nhắn': 'Filter by message status', 'Lọc trạng thái liên hệ': 'Filter by contact status', 'Lọc kênh liên hệ': 'Filter by channel',
  // ---- Products ----
  'Danh Mục Sản Phẩm & Booking Quota': 'Product Catalog & Booking Quota', 'Theo dõi tiến độ booking KOC theo từng sản phẩm chủ lực. Khi đủ hạn ngạch booking sẽ chuyển sang sản phẩm kế tiếp.': 'Track KOC booking progress per key product. Once a booking quota is full, move on to the next product.',
  'Thêm sản phẩm': 'Add product', 'TikTok Tự nhiên:': 'TikTok organic:', 'Chưa thiết lập mục tiêu booking': 'No booking goal set', 'Chiến dịch:': 'Campaign:', 'Chưa gắn chiến dịch': 'Not linked to a campaign',
  'Tìm Creator bằng AI': 'Find creators with AI', 'Gửi Sample': 'Send sample', 'Tìm theo tên sản phẩm, danh mục...': 'Search by product name or category...',
  // ---- Settings ----
  'Cài Đặt Workspace & Bảo Mật': 'Workspace Settings & Security', 'Quản lý thông tin workspace': 'Manage workspace information', ', cơ chế phê duyệt thành viên và bảo vệ dữ liệu hợp đồng KOC': ', member approval and protection of KOC contract data',
  'Kho dữ liệu riêng': 'Private data vault', 'Thành viên & Quyền hạn': 'Members & Permissions', 'Thông tin Workspace': 'Workspace information', 'Kết nối Kênh Tiếp Cận': 'Outreach channel connections', 'Thành viên': 'Members',
  'Admin hệ thống': 'System Admin', 'Tài khoản xem thử': 'Demo viewer account', 'Chủ công ty': 'Company owner', 'Người duyệt': 'Approver', 'Người xem': 'Viewer',
  'Chủ công ty: toàn quyền, quản lý thành viên. Người duyệt: sửa dữ liệu, duyệt danh sách KOC. Người xem: chỉ xem.': 'Company owner: full control, manages members. Approver: edits data, approves KOC lists. Viewer: read-only.',
  'Mời trực tiếp bằng email Google': 'Invite directly by Google email',
  // ---- Companies ----
  'Quản lý Không gian Doanh Nghiệp (Multi-tenant)': 'Business Workspace Management (Multi-tenant)', 'Doanh nghiệp': 'Companies', 'Một tài khoản có thể linh hoạt chuyển đổi và quản lý chiến dịch độc lập cho nhiều thương hiệu.': 'One account can switch between brands and manage campaigns independently for each.',
  'Thêm doanh nghiệp': 'Add company', 'Quản lý Creator & Booking': 'Creator & Booking management', 'KOCs phụ trách': 'KOCs in charge', 'Workspace hiện tại': 'Current workspace',
  'Hệ tri thức thương hiệu giúp AI sinh thông điệp outreach chuẩn tone-of-voice': 'The brand knowledge base helps AI write on-tone outreach messages', 'Tự động kích hoạt cho mọi KOC': 'Applied automatically to every KOC',
  'Brand Voice (Giọng văn thương hiệu)': 'Brand Voice', 'Tệp khách hàng mục tiêu': 'Target audience', 'Ngân sách sample hàng tháng': 'Monthly sample budget', 'Kênh truyền thông ưu tiên': 'Preferred channels',
  // ---- Data Hub ----
  'Import Center • Sẵn sàng nhận dữ liệu': 'Import Center • Ready to receive data', 'Đưa dữ liệu vào hệ thống': 'Bring data into the system', 'Tải Excel/CSV từ máy. Hệ thống sẽ cho xem trước, ghép cột và kiểm tra lỗi trước khi lưu.': 'Upload Excel/CSV from your computer. The system previews, maps columns and checks errors before saving.',
  'Nguồn dữ liệu (': 'Data sources (', 'Lịch sử Import (': 'Import history (', 'Dọn dẹp data test': 'Clear test data', 'Có mục cần kiểm tra': 'Items need review', 'Theo dõi luồng dữ liệu thật từ import tới liên hệ creator.': 'Follow real data flow from import to creator contact.',
  'Kiểm tra kết nối': 'Test connection', 'Chưa có file creator': 'No creator file yet', 'Sẵn sàng gửi outreach': 'Ready to send outreach', '01 · Nguồn vào': '01 · Input', 'Sheet tiến độ + file creator': 'Progress sheet + creator file',
  '02 · Xử lý': '02 · Processing', 'Ghép trùng + enrich Kalodata': 'Dedupe + Kalodata enrichment', '03 · Kết quả': '03 · Output', 'Booking + outreach + báo cáo': 'Booking + outreach + reports',
  'tin Team Chat đã lưu': 'saved Team Chat messages', 'Lịch sử được lưu theo ngữ cảnh': 'History is saved by context', 'nguồn sẵn sàng': 'sources ready', 'Đã enrich': 'Enriched', 'Cần rà soát': 'Needs review', 'Lỗi import': 'Import errors',
  'Tổng Creator trong DB': 'Total creators in DB', 'Phiên Import thành công': 'Successful import sessions', 'Ghi nhận đầy đủ log': 'Full log recorded', 'Trường Mapping hỗ trợ': 'Supported mapping fields', '25 Cột': '25 columns', 'Chuẩn SAKOS & E-com': 'SAKOS & e-commerce standard',
  'Bảo mật dữ liệu': 'Data security', 'Không rò rỉ SĐT/Đ/C': 'No phone/address leaks', 'File Parser Thật': 'Real file parser', 'Tải file Excel / CSV': 'Upload Excel / CSV file',
  'Đẩy dữ liệu creator thô vào Candidate Pool để tìm kiếm và lọc theo dữ liệu Kalodata.': 'Push raw creator data into the Candidate Pool to search and filter with Kalodata data.', 'Định dạng:': 'Format:', 'Mục đích:': 'Purpose:',
  'Lọc Creator Kalodata': 'Kalodata creator filter', 'Chọn file từ máy': 'Choose a file', 'Làm giàu dữ liệu creator với GMV 30 ngày, ngành hàng và tỷ lệ tương tác.': 'Enrich creator data with 30-day GMV, category and engagement rate.', 'Đã làm giàu:': 'Enriched:',
  'Chuyển sang:': 'Move to:', 'Mở Enrichment Hub': 'Open Enrichment Hub', 'Lịch sử Import gần nhất': 'Recent import history', 'Lưu trữ vĩnh viễn trong IndexedDB • Ghi nhận số dòng tạo mới, cập nhật và báo cáo lỗi': 'Stored permanently in IndexedDB • Records rows created, updated and errors',
  'Xem toàn bộ lịch sử': 'View full history', 'Chưa có phiên import nào được ghi lại': 'No import sessions recorded yet', 'Hãy bấm "Import Excel / CSV" hoặc tải file mẫu để kiểm tra ngay quá trình đọc dữ liệu và lưu vào IndexedDB.': 'Click "Import Excel / CSV" or download the sample file to try reading and saving data right away.',
  'Bắt đầu Import thử ngay': 'Start a trial import', 'Xóa dữ liệu import thử nghiệm và khôi phục về mặc định': 'Delete trial import data and restore defaults', 'Tải file mẫu .xlsx chuẩn 2 sheet': 'Download the standard 2-sheet .xlsx sample',
  // ---- Owner control center ----
  '· dữ liệu vận hành riêng của': '· operating data of', 'Có dữ liệu cần kiểm tra': 'Some data needs review', 'Luồng dữ liệu thật': 'Real data flow', 'Nguồn dữ liệu': 'Data sources', 'Booking trong hệ thống': 'Bookings in the system',
  'Chưa tải': 'Not loaded', 'Đã kết nối': 'Connected', 'Xử lý & kiểm tra': 'Processing & checks', 'cần xem': 'to review', 'Kết quả sử dụng': 'Usage results', 'sẵn sàng': 'ready', 'Đồng bộ thành công': 'Synced successfully',
  '0/0 dòng': '0/0 rows', 'Creator cần kiểm tra': 'Creators to review', 'Chưa khớp Kalodata': 'Not matched in Kalodata', 'Booking cần cập nhật': 'Bookings to update', 'Thiếu vận đơn hoặc lịch Air': 'Missing tracking or Air date',
  'Đã lưu trên server': 'Saved on server', 'Nhật ký đồng bộ': 'Sync log', 'Dữ liệu thật': 'Real data', 'Thời gian': 'Time', 'Nguồn': 'Source', 'Kết quả': 'Result', 'Trạng thái': 'Status',
  'Chưa có phiên import thật.': 'No real import sessions yet.', 'Chưa có tin nhắn Team Chat.': 'No Team Chat messages yet.', 'màn hình này không xuất hiện với Admin, Member hoặc Viewer.': 'this screen is not visible to Admin, Member or Viewer.',
  // ---- Status / badges ----
  'Chờ duyệt': 'Pending approval', 'Chờ Air': 'Awaiting Air', 'Chờ nội dung': 'Awaiting content', 'Chờ vận đơn': 'Awaiting tracking', 'Chờ video': 'Awaiting video', 'Chờ gửi hàng': 'Awaiting shipment', 'Chờ Leader duyệt': 'Awaiting Leader approval',
  'Chưa liên hệ': 'Not contacted', 'Chưa có': 'None yet', 'Chưa cấu hình': 'Not configured', 'Chưa kết nối': 'Not connected', 'Chưa cập nhật': 'Not updated', 'Chưa gán': 'Unassigned', 'Chưa tạo': 'Not created',
  'Chọn tất cả': 'Select all', 'Bỏ chọn tất cả': 'Deselect all', 'Bỏ chọn': 'Deselect', 'Bỏ qua': 'Skip', 'Chỉnh sửa': 'Edit', 'Sao chép': 'Copy', 'Chưa có chiến dịch nào': 'No campaigns yet', 'Chưa có sản phẩm': 'No product yet',
  'Gửi câu hỏi': 'Send question', 'Đóng trợ lý': 'Close assistant', 'Nhấn Enter để gửi': 'Press Enter to send', 'Dữ liệu nội bộ an toàn': 'Internal data stays secure', 'Gợi ý câu hỏi nhanh:': 'Quick questions:',
  'Tìm creator cần follow-up': 'Find creators to follow up', 'Creator nào phù hợp nhất?': 'Which creator fits best?', 'Tóm tắt campaign': 'Summarise campaign', 'Creator từng hợp tác nhiều lần': 'Creators who collaborated many times',
  'Campaign nào chưa đủ booking?': 'Which campaign lacks bookings?', 'Creator chưa có vận đơn': 'Creators without tracking', 'Gợi ý': 'Suggestions', 'Lịch sử': 'History'
};

/** Mẫu có số / giá trị chèn vào. Áp dụng khi không có khóa nguyên văn. */
export const EN_PATTERNS: Array<[RegExp, string | ((...m: string[]) => string)]> = [
  [/^(\d+) đơn ghi nhận sau Air\. Nên cân nhắc booking lần 2\.$/, '$1 orders recorded after Air. Consider a 2nd booking.'],
  [/^(\d+) mẫu sản phẩm • (\d+) sản phẩm gửi • (\d+) dòng booking$/, '$1 product variants • $2 products sent • $3 booking rows'],
  [/^(\d+)\/(\d+) creator đã enrich$/, '$1/$2 creators enriched'],
  [/^Tất cả \((\d+)\)$/, 'All ($1)'],
  [/^Tất cả chiến dịch \((\d+)\)$/, 'All campaigns ($1)'],
  [/^Kiểm tra (.+)$/, 'Checked $1'],
  [/^Cập nhật (.+)$/, 'Updated $1'],
  [/^(\d+) bản ghi$/, '$1 records'],
  [/^(\d+) bài$/, '$1 posts'],
  [/^(\d+) sản phẩm$/, '$1 products'],
  [/^(\d+) booking$/, '$1 bookings'],
  [/^(\d+) đã Air$/, '$1 aired'],
  [/^(\d+) creator$/, '$1 creators'],
  [/^(\d+) ngày$/, '$1 days'],
  [/^Xin chào (.+)! Tôi là Trợ lý AI.*$/, 'Hello $1! I am the AI Assistant for creator and booking management.']
];
