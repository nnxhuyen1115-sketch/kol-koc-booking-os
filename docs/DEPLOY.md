# Đưa hệ thống lên mạng (có tên miền, HTTPS)

Cách đơn giản nhất: **một máy chủ (VPS) chạy Docker** + **Caddy** tự cấp HTTPS. Dữ liệu là SQLite nên cần **một ổ đĩa bền** (volume), không dùng dịch vụ tự xóa đĩa khi khởi động lại.

## Cần chuẩn bị (bạn tự làm, vì cần tài khoản và thanh toán)
1. **VPS**: Ubuntu 22.04+, 1 vCPU / 1–2 GB RAM là đủ. Ghi lại địa chỉ IP.
2. **Tên miền**: mua ở nhà đăng ký bất kỳ (.vn qua iNET/PA Việt Nam, .com qua Cloudflare/Namecheap…).
3. **DNS**: tạo bản ghi `A` trỏ tên miền (hoặc tên con như `booking.congty.vn`) về IP của VPS.

## Biến môi trường
Mẫu đầy đủ, có giải thích từng biến: `.env.example`. Bản rút gọn để chạy trên mạng: `deploy/production.env.example`.
Trên **Railway**: dịch vụ → Variables → dán từng biến. Thêm Volume gắn vào `/app/.data`.

## Google đăng nhập (một lần)
Google Cloud Console → APIs & Services → Credentials → OAuth client (Web):
- **Authorized redirect URI**: `https://TEN-MIEN-CUA-BAN/api/auth/google/callback`
- Lấy `Client ID` và `Client secret` điền vào file `.env`.

## Triển khai
```bash
# trên VPS
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
git clone <địa chỉ repo của bạn> app && cd app/deploy
cp production.env.example .env      # rồi mở .env điền đủ giá trị
# tạo hai khóa bí mật:
openssl rand -hex 32   # dán vào FRAMEWORK_MASTER_KEY
openssl rand -hex 32   # dán vào CAMPAIGN_AGENT_SESSION_KEY
docker compose up -d --build
docker compose logs app | grep setup-admin   # mã quản trị nền tảng lần đầu
```
Mở `https://TEN-MIEN-CUA-BAN`, đăng nhập Google, rồi mở đường dẫn `/api/fw/setup-admin?token=...` in ở log để trở thành quản trị nền tảng (mã dùng một lần).

## Vào được hệ thống khi chưa cài Google (hoặc quên mật khẩu)
Chạy trong cửa sổ lệnh của server (Railway: tab dịch vụ → mở Shell; VPS: `docker compose exec app sh`):
```bash
ADMIN_PASSWORD='mat-khau-cua-ban' npx tsx scripts/framework-admin.ts set-password email@cua-ban.com
npx tsx scripts/framework-admin.ts grant-admin email@cua-ban.com
```
Rồi đăng nhập bằng email + mật khẩu đó ở trang đăng nhập.

## Ai vào được hệ thống
- Email nào cũng **tạo tài khoản** được (nút "Tạo tài khoản" ở trang đăng nhập) hoặc đăng nhập Google, nhưng tài khoản mới **chưa xem được dữ liệu nào**: phải nhập tên công ty + mã công ty (chủ công ty lấy ở màn Thành viên) hoặc gửi yêu cầu để chủ duyệt.
- Email đã có tài khoản thì không tạo lại được (tránh chiếm tài khoản của thành viên đã được mời).
- Đăng nhập Google cho mọi email: ở Google Cloud → Google Auth Platform → Audience, chuyển trạng thái từ "Testing" sang "In production" (cần điền Branding: trang chủ, chính sách riêng tư). Khi còn "Testing", chỉ email trong danh sách Test users đăng nhập Google được; đăng nhập bằng mật khẩu thì không bị giới hạn này.

## Quản trị nền tảng
Đặt `PLATFORM_ADMIN_EMAILS=email@cua-ban.com` (nhiều email cách nhau dấu phẩy). Người đó đăng nhập **Google** lần đầu sẽ tự thành quản trị nền tảng và duyệt được công ty đăng ký mới (đăng nhập bằng mật khẩu thì không tự cấp, vì email chưa được xác minh).

## Lưu ý quan trọng
- **Zalo và TikTok không chạy trên máy chủ.** Hai kênh này điều khiển một cửa sổ Chrome đã đăng nhập, cần máy có màn hình. Trên server chỉ dùng được research, duyệt danh sách, theo dõi, Excel và **Gmail**. Muốn nhắn Zalo/TikTok, chạy bản trên máy cá nhân.
- **Sao lưu** thư mục dữ liệu (volume `appdata`, nằm ở `/var/lib/docker/volumes/`) và hai khóa bí mật. Mất `FRAMEWORK_MASTER_KEY` thì không giải mã được khóa API đã lưu.
- **Dữ liệu SAKOS hiện có** nằm trong `.data/` trên máy bạn. Muốn đưa lên, chép `.data/agent.db*` vào volume khi server đang tắt. Dữ liệu thật (booking, KOC, liên hệ) sẽ là dữ liệu công khai-trên-mạng, hãy cân nhắc trước.
- Chỉ người đăng nhập Google **và thuộc một công ty được quản trị duyệt** mới dùng được; các API cũ (Gmail, Kalodata, Gemini) đã khóa sau đăng nhập.
- Cập nhật bản mới: `git pull && docker compose up -d --build`.
