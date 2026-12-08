# Agent booking KOL/KOC thành framework đa tenant

Base: `feature/campaign-agent` ← `feature/agent-framework` (11 commit, mỗi commit là một bước).

## Tóm tắt

Viết lại agent booking campaign thành **framework đa tenant** (tenant = công ty). Core chỉ chứa nghiệp vụ chung. Kalodata, Zalo, Gmail, TikTok và Gemini là plugin, được nối qua interface và registry. Lưu trữ dùng SQLite tích hợp (`node:sqlite`); đăng nhập bằng Google.

### Yêu cầu cứng và cách đáp ứng

| Yêu cầu | Cách làm | Test chứng minh |
|---|---|---|
| Không gửi tin khi approver chưa duyệt danh sách | Quyết định duyệt lưu kèm snapshot id ứng viên. Engine kiểm tra lại **trước mỗi lần gửi**: campaign đang ở BOOKING, lần duyệt mới nhất do approver thực hiện, người nhận có trong snapshot. | booking: *human-in-the-loop…* (kể cả khi job gửi bị chèn thẳng vào queue); routes: *booking — không duyệt thì không gửi…* |
| Cô lập dữ liệu và phiên giữa các tenant | Bảng nào cũng có `tenant_id` (trừ `users`, `login_sessions`). Repository khóa tenantId trong closure. FK ghép `(tenant_id, campaign_id)`. Secret và phiên mã hóa bằng DEK riêng của tenant, AAD = tenant. Trình duyệt tách theo `tenant\|account`. | tenancy: *schema…*, *khóa theo tenant…*; plugins: *secret…*, *phiên…*; channels; routes 404 |
| Core không import Kalodata/Zalo/Gmail/TikTok | Chỉ `server/framework/bootstrap.ts` import plugin. Test ranh giới phân giải mọi import trong `src/framework`. | plugins: *ranh giới…* |
| Không hardcode secret, không commit phiên | Secret lưu qua API (mã hóa) hoặc env. `.data/` nằm trong `.gitignore`. Log và audit tự che các trường giống secret. | tenancy: *audit log không chứa secret*; plugins: *logger…*; kalodata: *key không lọt vào log* |
| Phiên hết hạn → dừng tenant đó, báo người dùng tenant đó, không cố vượt | `SessionExpiredError` → dừng lane (tenant, kênh, tài khoản), tạo thông báo và audit. Job giữ nguyên trong queue. "Mở lại" chỉ thành công khi `checkSession` báo ok. | booking: *phiên hết hạn…*; routes: *kênh — … mở lại khi phiên còn hỏng bị từ chối* |
| Queue theo tenant + kênh, rate limit (tenant, kênh), idempotent, retry có giới hạn, chạy tiếp sau gián đoạn | Lane = `kênh:tài khoản`. Lease có hạn và được nhận lại khi hết hạn. Dedupe bằng unique index. Backoff 30s·2ⁿ (tối đa 30 phút). Lần gửi được giữ chỗ trước khi gửi; lần trước không rõ kết quả thì không gửi lại. | jobs (5 test); booking: *rate limit…*, *lần gửi trước không rõ kết quả…* |
| Drop rate tính theo tenant | `computeDropStats` từ chối dữ liệu trộn nhiều tenant. Khi đủ mẫu, drop rate học từ lịch sử của chính tenant. | campaign: *drop rate tính riêng từng tenant…* |

### Theo bước

1. **Tenant / vai trò / config / audit**: owner / approver / viewer (chỉ approver duyệt checkpoint), config theo tenant có validate, audit log theo tenant, đăng nhập Google chỉ cho email được mời, script `framework-admin`.
2. **Plugin**: interface `ResearchProvider` / `ChannelAdapter` / `LlmProvider`, schema `Creator` chuẩn, lỗi chuẩn, registry, mock, bộ contract test.
3. **Data model**: campaign, state machine thuần, công thức số người cần liên hệ = confirmed / (1 − drop).
4. **CampaignTemplate + brief**: 4 template mặc định, tenant thêm / ghi đè / ẩn template; câu hỏi brief do LLM sinh (có kiểm tra) hoặc theo luật dự phòng.
5. **Kalodata**: chuẩn hóa dữ liệu, phân trang, phân loại lỗi, key riêng mỗi tenant.
6. **Research + checkpoint**: chấm điểm có lý do, gộp nhiều nguồn, phản hồi "chưa đạt" đổi lại truy vấn, duyệt danh sách chốt snapshot.
7. **Kênh + booking**: Gmail (OAuth), Zalo/TikTok (Chrome thật, người dùng tự đăng nhập), job queue, engine (chạy thử → chạy toàn bộ, fallback kênh, follow-up, phân loại phản hồi), API, worker trong server, trang Campaign Agent mới.
8. **Mọi công ty tự dùng được**: ai đăng nhập Google cũng gửi được yêu cầu tạo công ty; quản trị nền tảng (cấp bằng `framework-admin grant-admin`) duyệt thì công ty được tạo, người gửi thành owner + approver. Quản trị nền tảng không xem được dữ liệu bên trong công ty. Owner tự mời thành viên và nhập khóa API trên tab "Công ty".
9. **Tài liệu**: [`docs/framework/them-tenant.md`](docs/framework/them-tenant.md), [`docs/framework/them-plugin.md`](docs/framework/them-plugin.md).

### Ngoài phạm vi

Thanh toán, đo hiệu quả sau khi lên bài, hợp đồng, đàm phán (`negotiation.enabled` luôn là false), billing. (Duyệt công ty đăng ký và tạm khóa công ty đã có trên giao diện.) Data model đã sẵn sàng cho các phần còn lại (`tenants.status`, `companyId`, roles).

## Chưa kiểm chứng / rủi ro

- **Ánh xạ trường dữ liệu Kalodata** chưa đối chiếu với response thật (chưa gọi API thật để tiết kiệm quota).
- **Selector Zalo / TikTok** chưa chạy trên tài khoản thật. Chưa có tin thật nào được gửi.
- Kalodata không trả số Zalo hay email của KOC, nên cần bổ sung contact từ dữ liệu booking nội bộ thì kênh Zalo/Gmail mới có địa chỉ để gửi.
- Cần đặt `FRAMEWORK_MASTER_KEY` trước khi chạy. Mất khóa này là mất secret và phiên đã lưu.
- API cũ `/api/campaign-agent` vẫn còn trong server nhưng giao diện không dùng nữa; có thể gỡ ở PR sau.

## Test đã chạy

- `npm test`: **127/127 pass** (74 test framework bên dưới + 53 test sẵn có của dự án).
- `npm run lint` (`tsc --noEmit`): sạch.
- `vite build`: thành công.
- Chạy tay trên trình duyệt (server riêng, DB trong bộ nhớ, plugin giả lập): đăng nhập → tạo đề xuất → approver duyệt → brief (báo lỗi theo từng câu) → research 59 ứng viên → duyệt danh sách → chạy một lượt → gửi đúng 3 người (`trialSize` = 3).
- Script admin `create-tenant`, `add-member`, `list`, `suspend`, `activate` chạy trên DB tạm. Config mẫu trong docs được validate không lỗi.

**`framework.tenancy.test.ts`** — Tenant, phân quyền, config, audit, khóa mã hóa (8)
- [x] schema: mọi bảng (trừ bảng danh tính toàn cục) đều có cột tenant_id NOT NULL
- [x] cô lập: config, audit, thành viên của tenant này không thấy/sửa được từ tenant kia
- [x] user chỉ thấy tenant mình là thành viên; tenant bị khóa không xuất hiện
- [x] phân quyền: chỉ approver duyệt checkpoint; owner không tự có quyền duyệt; viewer chỉ đọc
- [x] tenant luôn còn ít nhất 1 owner
- [x] config: mặc định hợp lệ; lỗi được báo theo trường; config sai không được lưu
- [x] audit log không chứa secret
- [x] khóa theo tenant: dữ liệu mã hóa của tenant A không giải mã được bằng khóa B; sai khóa chủ cũng không

**`framework.plugins.test.ts`** — Interface plugin, registry, secret/phiên, ranh giới import (8)
- [x] ranh giới: core/storage/testing của framework không import plugin cụ thể hay SDK của nền tảng
- [x] registry: đăng ký, lấy theo loại, từ chối plugin sai hình dạng hoặc trùng id
- [x] registry: resolve theo config tenant, đúng thứ tự kênh ưu tiên; thiếu plugin thì báo rõ
- [x] secret: plugin chỉ đọc được namespace của mình và chỉ của tenant đang chạy
- [x] phiên đăng nhập kênh tách theo tenant, kênh và tài khoản; lưu mã hóa
- [x] logger của plugin gắn tenant và che secret
- [x] hợp đồng plugin: mock research và mock channel qua bộ kiểm tra chuẩn hóa
- [x] mock: ghi nhận tenant của từng lời gọi, ném đúng loại lỗi chuẩn

**`framework.campaign.test.ts`** — Data model, state machine, công thức drop (6)
- [x] công thức số cần liên hệ = confirmed / (1 − drop), làm tròn lên, không lỗi dấu phẩy động
- [x] follow-up / no_response / báo giá theo config tenant
- [x] state machine: đúng thứ tự, vòng research lại cần lý do và giới hạn số vòng, BOOKING cần người được duyệt
- [x] drop rate tính riêng từng tenant: lịch sử của tenant này không ảnh hưởng tenant kia
- [x] store: campaign, lịch sử, brief, ứng viên, lượt gửi đều cô lập theo tenant
- [x] store: ứng viên trùng creator trong cùng campaign bị bỏ qua; ghi đè campaign cũ bị chặn

**`framework.brief.test.ts`** — CampaignTemplate, brief (9)
- [x] template: mặc định framework hợp lệ; tenant thêm, ghi đè, ẩn theo id; ưu tiên template tenant cho loại campaign
- [x] brief: câu hỏi = câu gốc tenant + câu template + câu sinh thêm, không trùng
- [x] brief: LLM sinh câu hỏi được kiểm tra; LLM lỗi hoặc trả rác thì dùng luật
- [x] brief: chuẩn hóa câu trả lời, lỗi theo từng câu, dùng ngân sách mặc định của tenant
- [x] config: câu hỏi brief có field trùng hoặc sai bị từ chối
- [x] gợi ý campaign theo lịch mùa vụ CỦA TENANT và template tương ứng
- [x] service: viewer không tạo được; owner không tự duyệt checkpoint; approver duyệt → BRIEFING
- [x] service: brief dùng LLM của tenant (đúng tenant), giữ cố định bộ câu hỏi, lưu brief hợp lệ
- [x] service: template riêng của tenant không lộ sang tenant khác; chỉ owner sửa template

**`framework.kalodata.test.ts`** — Plugin Kalodata (5)
- [x] chuẩn hóa dòng Kalodata: số dạng chuỗi, tỷ lệ % → 0–1, thiếu số liệu thì null, không handle thì bỏ
- [x] Kalodata qua bộ kiểm tra hợp đồng ResearchProvider
- [x] Kalodata: phân trang tới đủ limit, bỏ người đã loại, lọc GMV/follower, báo filter không hỗ trợ
- [x] Kalodata dùng đúng API key của tenant đang chạy; không có key thì báo cấu hình; key không lọt vào log
- [x] Kalodata: lỗi được phân loại đúng (key sai, quá tải/5xx/mạng thử lại được, lỗi nghiệp vụ)

**`framework.research.test.ts`** — Research, danh sách ứng viên, checkpoint (9)
- [x] chấm điểm: chỉ số thiếu không bị phạt mà loại khỏi mẫu; có lý do; đúng ngành điểm cao hơn
- [x] tiêu chí cứng do core tự kiểm tra: GMV thiếu số liệu bị loại, tuổi chỉ lọc khi biết
- [x] phản hồi "chưa đạt" đổi truy vấn: GMV, follower, tương tác %, tuổi, ngành
- [x] gộp nhiều nguồn: trùng handle chỉ giữ một, bổ sung contact từ nguồn sau; cắt theo limit
- [x] research: chạy vòng 1 theo brief, đủ số cần liên hệ, chuyển LIST_REVIEW; tenant khác không thấy
- [x] research lỗi giữa chừng: vòng được lưu trước, campaign ở RESEARCHING, chạy tiếp được
- [x] checkpoint "chưa đạt": chỉ approver, bắt buộc lý do, giữ người đã chọn, loại người bỏ chọn, giới hạn số vòng
- [x] checkpoint duyệt danh sách: chỉ approver; chốt snapshot người được chọn; sau đó không sửa được danh sách
- [x] queryCandidates: tìm không dấu, lọc điểm, sắp xếp

**`framework.jobs.test.ts`** — Job queue (5)
- [x] queue: job gắn tenant; enqueue trùng khóa không tạo job mới; tenant khác không thấy
- [x] queue: mỗi (tenant, lane) chạy tuần tự; tenant khác và lane khác chạy song song
- [x] queue: lane của tài khoản bị dừng thì job chờ; chỉ tenant đó bị dừng; mở lại thì chạy tiếp
- [x] queue: tenant bị khóa không chạy job; lease hết hạn thì job được nhận lại
- [x] queue: thử lại có giới hạn với backoff; lỗi không thử lại được thì failed ngay; hoãn không tính lượt

**`framework.booking.test.ts`** — Booking engine, human-in-the-loop (9)
- [x] mẫu tin: chọn mẫu cụ thể nhất theo kênh/loại/ngôn ngữ; điền biến; biến thể ổn định
- [x] phân loại phản hồi: từ chối > báo giá > đồng ý > câu hỏi
- [x] human-in-the-loop: không gửi khi chưa duyệt danh sách, kể cả khi có job gửi bị chèn vào queue
- [x] chạy thử gửi trialSize người điểm cao nhất; approver cho chạy toàn bộ thì gửi phần còn lại; không gửi trùng
- [x] rate limit theo (tenant, kênh): tenant A chạm giới hạn không ảnh hưởng tenant B; qua giờ thì gửi tiếp
- [x] phiên hết hạn: dừng ngay kênh của đúng tenant đó, báo người dùng tenant đó; tenant khác vẫn chạy; đăng nhập lại thì chạy tiếp, không gửi trùng
- [x] người nhận không dùng kênh chính → tự chuyển kênh dự phòng (fallback)
- [x] lần gửi trước không rõ kết quả (attempt còn queued) → KHÔNG gửi lại, chuyển người xử lý
- [x] phản hồi: đồng ý → confirmed; báo giá vượt ngân sách → over_budget; từ chối; hỏi thêm → cần người; follow-up rồi no_response; xong → DONE

**`framework.channels.test.ts`** — Plugin Gmail / Zalo / TikTok (3)
- [x] Gmail: kết nối OAuth lưu refresh token mã hóa theo tenant; gửi/đọc dùng đúng token của tenant
- [x] Gmail: quyền bị thu hồi → SessionExpiredError (engine dừng tài khoản, không thử vượt)
- [x] Zalo/TikTok: mỗi (tenant, tài khoản) một trình duyệt + phiên riêng; chưa đăng nhập → SessionExpiredError, không mở trình duyệt

**`framework.routes.test.ts`** — HTTP API, đăng nhập Google, đăng ký công ty (12)
- [x] HTTP: chưa đăng nhập → 401; người ngoài tenant → 404 (không lộ tenant tồn tại)
- [x] HTTP: chỉ owner sửa config/thành viên; viewer & approver bị 403; config sai → 400 kèm lỗi
- [x] HTTP: audit chỉ owner/approver đọc, chỉ chứa sự kiện của tenant mình
- [x] HTTP: mutation không phải JSON bị từ chối (chống CSRF qua form)
- [x] đăng nhập Google: người được mời vào được; người lạ vào được nhưng không thấy công ty nào; sai aud, email chưa xác minh, state lạ bị từ chối
- [x] phiên đăng nhập hết hạn thì bị xóa
- [x] HTTP: config trỏ tới plugin chưa cài bị từ chối 409; secret chỉ owner ghi và không bao giờ đọc ra giá trị
- [x] HTTP: luồng campaign → duyệt (chỉ approver) → brief, lỗi brief trả theo câu hỏi
- [x] HTTP: booking — không duyệt thì không gửi; approver duyệt → tick → worker gửi; viewer không điều khiển được; tenant khác không thấy
- [x] HTTP: kênh — chỉ owner đăng nhập/mở lại; mở lại khi phiên còn hỏng bị từ chối; thông báo chỉ của tenant mình
- [x] HTTP: OAuth kênh — state gắn với (tenant, người bắt đầu), dùng một lần; người khác cầm state không gắn được tài khoản
- [x] đăng ký công ty: người mới gửi yêu cầu → chỉ quản trị nền tảng duyệt → thành owner+approver của công ty mới; công ty cũ không bị ảnh hưởng

🤖 Generated with [Claude Code](https://claude.com/claude-code)
