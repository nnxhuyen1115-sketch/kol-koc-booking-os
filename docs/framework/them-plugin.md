# Cách thêm plugin mới

Core của framework không biết Kalodata, Zalo, Gmail hay TikTok. Core chỉ nói chuyện qua các interface trong `src/framework/core/plugins/types.ts` và nhận về dữ liệu theo schema chuẩn trong `src/framework/core/schema.ts`. Thêm một nguồn research hay một kênh nhắn tin mới **không cần sửa core**.

Có 3 loại plugin:

| Loại | Interface | Ví dụ có sẵn |
|---|---|---|
| `research` | `ResearchProvider.search(ctx, query)` → `{ creators, unsupportedFilters? }` | `plugins/kalodata`, `plugins/mock` |
| `channel` | `ChannelAdapter`: `checkSession`, `send`, `readReplies`, `login?`, `release?` | `plugins/gmail`, `plugins/browser-chat` (zalo, tiktok), `plugins/mock` |
| `llm` | `LlmProvider.generate(ctx, request)` | `plugins/gemini`, `plugins/mock` |

## Quy tắc bắt buộc

1. **Code plugin nằm trong `plugins/<tên>/`.** Code trong `src/framework/` không được import plugin hay SDK của nền tảng. Test ranh giới (`framework.plugins.test.ts`) sẽ fail nếu vi phạm.
2. **Không giữ trạng thái dùng chung giữa các tenant.** Mọi lời gọi đều có `ctx.tenantId`. Cache, trình duyệt, token đều phải được khóa theo `(tenantId, accountId)`.
3. **Secret đọc qua `ctx.secrets.get('<khóa>')`**, không đọc thẳng từ `process.env`. Plugin chỉ thấy secret trong namespace `<id plugin>.*` của tenant hiện tại. Khai báo secret cần dùng trong trường `secrets: [{ key, label, required }]`.
4. **Phiên đăng nhập lưu qua `ctx.sessions.save/load/remove(accountId)`.** Dữ liệu được mã hóa bằng khóa của tenant. Không ghi cookie hay profile ra file trong repo.
5. **Log qua `ctx.log`**, không dùng `console`. Không log token, cookie, mật khẩu hay nội dung tin nhắn.
6. **Không đoán số liệu.** Trường nào nguồn không có thì để `null`. `engagementRate` là tỷ lệ 0–1.
7. **Ném đúng loại lỗi** (trong `types.ts`), vì core phản ứng khác nhau với từng loại:

| Lỗi | Khi nào | Core làm gì |
|---|---|---|
| `SessionExpiredError` | Bị đăng xuất, gặp captcha, bị yêu cầu xác minh | Dừng kênh của tenant đó và báo người dùng tenant đó đăng nhập lại. **Plugin không được cố vượt.** |
| `ChannelRestrictedError` | Tài khoản bị hạn chế hoặc chặn gửi | Dừng kênh của tenant đó. |
| `RecipientUnavailableError` | Người nhận không dùng kênh này hoặc địa chỉ sai | Bỏ qua người này, thử kênh dự phòng. |
| `TransientPluginError` | Lỗi mạng, 5xx, timeout | Thử lại có giới hạn (backoff). |
| `PluginConfigError` | Thiếu secret hoặc config | Báo cho owner. |

8. **Channel adapter không tự chống gửi trùng và không tự kiểm tra duyệt.** Phần đó core làm: trước mỗi lần gửi, core kiểm tra danh sách đã được approver duyệt và giữ chỗ lần gửi bằng `idempotencyKey`. Adapter chỉ cần gửi đúng một tin cho mỗi lần `send`.

## Thêm một nguồn research (ví dụ "fastmoss")

```ts
// plugins/fastmoss/index.ts
import type { PluginContext, ResearchProvider, ResearchQuery } from '../../src/framework/core/plugins/types';
import { PluginConfigError, TransientPluginError } from '../../src/framework/core/plugins/types';
import type { Creator } from '../../src/framework/core/schema';

export const createFastmossProvider = (opts: { fetch?: typeof fetch } = {}): ResearchProvider => ({
  id: 'fastmoss',
  kind: 'research',
  displayName: 'FastMoss',
  secrets: [{ key: 'apiKey', label: 'FastMoss API key', required: true }],
  async search(ctx: PluginContext, q: ResearchQuery) {
    const apiKey = ctx.secrets.get('apiKey');
    if (!apiKey) throw new PluginConfigError('Chưa nhập fastmoss.apiKey.', 'fastmoss');
    const res = await (opts.fetch ?? fetch)('https://…', { signal: ctx.signal /* … */ });
    if (res.status >= 500) throw new TransientPluginError(`FastMoss lỗi ${res.status}`, 'fastmoss');
    const rows: unknown[] = /* … */ [];
    const creators: Creator[] = rows.map(normalize).filter((c) => !q.excludeExternalIds.includes(c.externalId)).slice(0, q.limit);
    // Filter nào API không hỗ trợ thì báo lại; core sẽ tự lọc sau.
    return { creators, unsupportedFilters: ['ageRange'] };
  }
});
```

`normalize` phải trả về `Creator` với:

- `source` bằng id plugin;
- `externalId` ổn định (core dùng `source:externalId` để loại trùng giữa các vòng research);
- `contacts[].channel` trùng **id plugin kênh** (`zalo`, `gmail`…), vì booking chọn địa chỉ liên hệ theo đúng id này.

## Thêm một kênh (ví dụ "messenger")

```ts
export const createMessengerChannel = (): ChannelAdapter => ({
  id: 'messenger',                // trùng khóa trong config.rateLimits và channels.priority
  kind: 'channel',
  displayName: 'Messenger',
  addressKind: 'profile_url',     // 'phone' | 'email' | 'profile_url' | 'other'
  async checkSession(ctx, account) { /* trả { state: 'ok' | 'not_logged_in' | 'expired' | 'challenge' | 'restricted' } */ },
  async send(ctx, account, message) { /* trả { externalId, threadKey, sentAt } — threadKey dùng để đọc phản hồi */ },
  async readReplies(ctx, account, conversations) { /* chỉ trả tin MỚI từ phía KOC; externalId ổn định để không xử lý lặp */ },
  login: {
    // Người dùng tự đăng nhập. OAuth: trả authUrl có state = opts.oauthState, rồi implement completeOAuth.
    // Kênh trình duyệt: mở cửa sổ, finish() kiểm tra xong thì ctx.sessions.save(account.accountId, state).
    async start(ctx, account, opts) { return { instructions: '…' }; },
    async finish(ctx, account) { return { state: 'ok' }; },
    async cancel(ctx, account) {}
  },
  async release(ctx, account) { /* đóng trình duyệt của (tenant, tài khoản) */ }
});
```

Nếu kênh chạy bằng trình duyệt, xem `plugins/browser-chat/index.ts` để tham khảo cách tách trình duyệt theo từng `tenant|account`, nạp và lưu `storageState` qua `ctx.sessions`, và tự đóng khi rảnh.

## Đăng ký plugin

Chỉ **composition root** `server/framework/bootstrap.ts` được import plugin:

```ts
import { createFastmossProvider } from '../../plugins/fastmoss';
// trong createFrameworkRuntime:
registry.register(createFastmossProvider());
```

`register` kiểm tra:

- id theo dạng `^[a-z][a-z0-9-]{1,39}$`;
- `kind` hợp lệ;
- có `displayName`;
- có đủ các hàm bắt buộc;
- id không trùng với plugin cùng loại đã đăng ký.

Sau đó tenant bật plugin trong config của mình, ví dụ `"research": { "providers": ["kalodata", "fastmoss"] }` hoặc thêm `"messenger"` vào `channels.priority` kèm một mục trong `rateLimits`. Nếu config trỏ tới plugin chưa đăng ký, API trả 409 kèm danh sách plugin còn thiếu.

## Test bắt buộc

Tạo `src/services/__tests__/framework.<tên>.test.ts`:

1. **Contract test**: gọi `assertResearchProviderContract(provider, ctx)` hoặc `assertChannelAdapterContract(adapter, ctx, account, address)` trong `src/framework/testing/contracts.ts`. Hai hàm này kiểm tra dữ liệu đúng schema chuẩn, tôn trọng `limit` và `excludeExternalIds`, và trả `threadKey`/`sentAt` hợp lệ. Cách tạo `ctx` thử xem hàm `setup()` trong `framework.plugins.test.ts`.
2. **Ánh xạ lỗi**: giả lập 401/403/captcha → `SessionExpiredError`, 5xx → `TransientPluginError`, người nhận không hợp lệ → `RecipientUnavailableError`.
3. **Cô lập tenant**: hai tenant dùng hai secret hoặc phiên khác nhau. Lời gọi của tenant A không được dùng secret, token hay trình duyệt của tenant B.
4. **Không gọi mạng thật trong test**: truyền `fetch` hoặc `launch` giả vào factory (xem `framework.kalodata.test.ts` và `framework.channels.test.ts`).

Chạy:

```bash
npm test
```

```bash
npm run lint
```
