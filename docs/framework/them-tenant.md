# Cách thêm tenant mới

Tenant = một công ty dùng agent booking. Mỗi tenant có dữ liệu, cấu hình, khóa mã hóa, secret và phiên đăng nhập kênh riêng. Không có đường tắt nào để tenant này đọc được dữ liệu của tenant khác. Phần dưới đây là những gì cần làm để đưa một công ty mới vào dùng.

> Chưa có giao diện quản trị đa tenant (nằm ngoài phạm vi). Việc tạo tenant và mời thành viên đầu tiên làm bằng script dòng lệnh. Sau đó owner của tenant tự cấu hình qua API hoặc giao diện.

## 0. Chuẩn bị server (làm một lần cho cả nền tảng)

Đặt các biến sau trong `.env.local` (không commit; xem `.env.example`):

| Biến | Ý nghĩa |
|---|---|
| `FRAMEWORK_MASTER_KEY` | Khóa chủ 32 byte (64 ký tự hex hoặc base64). Khóa này bọc khóa riêng (DEK) của từng tenant. **Mất khóa này là mất toàn bộ secret và phiên đăng nhập đã lưu.** Thiếu hoặc sai thì mọi thao tác cần mã hóa trả về 503. |
| `FRAMEWORK_DB_PATH` | Đường dẫn file SQLite. Mặc định là `.data/agent.db` (thư mục `.data/` đã nằm trong `.gitignore`). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Dùng cho đăng nhập Google và kênh Gmail (dùng chung redirect URI). |
| `FRAMEWORK_WORKER` | Đặt `0` để tắt worker gửi tin (ví dụ khi chỉ muốn xem giao diện). |
| `FRAMEWORK_AUTO_TICK_MIN` | Chu kỳ (phút) tự chạy các campaign đã bật "tự chạy". Mặc định 15. |
| `FRAMEWORK_KALODATA_SHARED_KEY`, `FRAMEWORK_LLM_SHARED_KEY` | Đặt `1` để mọi tenant dùng chung khóa Kalodata/Gemini của server. Mặc định mỗi tenant phải tự nhập khóa. |
| `FRAMEWORK_BROWSER_HEADLESS` | Đặt `1` để chạy Chrome ẩn cho Zalo/TikTok. Khi đăng nhập lần đầu nên để `0`, vì người dùng cần thấy cửa sổ để tự đăng nhập. |
| `FRAMEWORK_MOCK_PLUGINS` | Đặt `1` để thêm plugin giả lập (demo, không gửi tin thật). |

Tạo khóa chủ bằng lệnh sau. Chỉ lưu khóa vào secret store hoặc `.env.local`, không dán vào chat hay log:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 1. Tạo tenant

```bash
npx tsx scripts/framework-admin.ts create-tenant acme "Công ty Acme"
```

- `tenantId`: chữ thường, số, gạch ngang. Giá trị này **không đổi được** sau khi tạo, vì mọi bảng đều khóa theo nó.
- Có thể truyền thêm `companyId` (tham số thứ 3) để liên kết với Company sẵn có trong CreatorFlow.
- Khóa DEK riêng của tenant được tạo tự động ở lần đầu cần mã hóa.

## 2. Mời thành viên

Chỉ email đã được mời mới đăng nhập Google được.

```bash
npx tsx scripts/framework-admin.ts add-member acme owner@acme.vn owner
npx tsx scripts/framework-admin.ts add-member acme truongnhom@acme.vn approver
npx tsx scripts/framework-admin.ts add-member acme nhanvien@acme.vn viewer
```

| Vai trò | Được làm |
|---|---|
| `owner` | Sửa config, mời thành viên, nhập secret, đăng nhập/mở lại kênh, đọc audit, tạo/sửa campaign. |
| `approver` | **Người duy nhất duyệt được checkpoint**: duyệt đề xuất, duyệt danh sách, cho chạy toàn bộ. Cũng tạo/sửa campaign, đọc audit. |
| `viewer` | Chỉ xem. |

Một người có thể giữ nhiều vai trò, ví dụ `owner,approver`. Người không thuộc tenant gọi API của tenant sẽ nhận 404, để không lộ việc tenant đó có tồn tại.

Sau bước này, owner có thể tự mời thêm người qua `PUT /api/fw/tenants/:id/members` với body `{ "email": "...", "roles": ["viewer"] }`.

## 3. Cấu hình tenant (owner)

`PUT /api/fw/tenants/acme/config` với body `{ "override": { ... } }`. Chỉ cần ghi những khóa muốn đổi so với mặc định framework (`DEFAULT_TENANT_CONFIG` trong `src/framework/core/config/tenantConfig.ts`). Quy tắc gộp: object gộp nông theo khóa, mảng thay thế nguyên khối. Config sai sẽ bị trả 400 kèm danh sách lỗi theo từng trường. Config trỏ tới plugin chưa cài trên server sẽ bị trả 409.

Ví dụ:

```json
{
  "override": {
    "dropRate": { "min": 0.65, "max": 0.8 },
    "trialSize": 10,
    "channels": { "priority": ["zalo", "gmail"], "fallback": true },
    "rateLimits": {
      "zalo": { "perHour": 8, "perDay": 30, "minDelaySec": 90, "maxDelaySec": 240, "batchSize": 5 },
      "gmail": { "perHour": 30, "perDay": 150, "minDelaySec": 20, "maxDelaySec": 60, "batchSize": 10 }
    },
    "followUp": { "maxCount": 2, "intervalDays": 2 },
    "research": { "providers": ["kalodata"] },
    "llm": { "provider": "gemini" }
  }
}
```

Các khóa đáng chú ý:

- `dropRate`: tỷ lệ rớt dùng khi tenant chưa có đủ lịch sử. Khi đã có ít nhất `minSampleForLearnedDropRate` ứng viên có kết quả, drop rate được tính từ **lịch sử của riêng tenant này**.
- `rateLimits`: giới hạn theo từng cặp (tenant, kênh). Mỗi kênh trong `channels.priority` phải có một mục ở đây.
- `briefQuestions`, `messageTemplates`, `seasonalCalendar`: câu hỏi brief, mẫu tin (theo kênh, loại campaign, ngôn ngữ; `*` nghĩa là mọi giá trị) và lịch mùa vụ để agent đề xuất campaign.
- `trialSize`: số người được nhắn ở lượt chạy thử. Muốn nhắn phần còn lại thì approver phải bấm "Duyệt chạy toàn bộ".
- `negotiation.enabled`: luôn là `false`, vì đàm phán nằm ngoài phạm vi.

Có thể thêm template campaign riêng của tenant qua `PUT /api/fw/tenants/acme/templates/:templateId`. Template của tenant ghi đè template mặc định có cùng id.

## 4. Nhập secret (owner)

Tên secret có dạng `<plugin>.<khóa>`. Plugin chỉ đọc được secret trong namespace của chính nó.

```http
PUT /api/fw/tenants/acme/secrets/kalodata.apiKey   { "value": "..." }
PUT /api/fw/tenants/acme/secrets/gemini.apiKey     { "value": "..." }
```

Secret được mã hóa bằng khóa của tenant. API chỉ trả về **tên** secret, không bao giờ trả về giá trị. Log và audit cũng tự che các trường có tên giống secret.

## 5. Đăng nhập kênh (owner, tự làm)

Vào trang **Campaign Agent → Kênh liên hệ → Đăng nhập**:

- **Gmail**: trình duyệt chuyển sang trang Google để cấp quyền. Link kết nối chỉ dùng được một lần, hết hạn sau 10 phút và chỉ người đã bấm mới hoàn tất được.
- **Zalo / TikTok**: server mở một cửa sổ Chrome dùng profile riêng của (tenant, tài khoản). Người dùng **tự đăng nhập và tự nhập OTP** rồi bấm "Tôi đã đăng nhập xong". Phiên được mã hóa bằng khóa tenant và lưu trong DB, không lưu vào repo.

Khi phiên hết hạn (bị đăng xuất, gặp captcha, bị yêu cầu xác minh), agent **dừng ngay** kênh đó của tenant đó và tạo thông báo cho thành viên tenant. Agent không cố vượt qua. Job đang chờ được giữ nguyên. Sau khi đăng nhập lại, owner bấm "Mở lại": hệ thống kiểm tra phiên trước rồi mới chạy tiếp, và không gửi trùng tin đã gửi.

## 6. Kiểm tra

```bash
npx tsx scripts/framework-admin.ts list
```

Đăng nhập bằng một email đã mời, vào **Campaign Agent** và kiểm tra:

1. Ô chọn công ty có hiện tenant mới.
2. "Kênh liên hệ" ở trạng thái "sẵn sàng".
3. Mục đề xuất có campaign theo lịch mùa vụ.

## Tạm khóa / mở lại tenant

```bash
npx tsx scripts/framework-admin.ts suspend acme
npx tsx scripts/framework-admin.ts activate acme
```

Tenant bị tạm khóa sẽ không có job nào được chạy. Các tenant khác không bị ảnh hưởng.
