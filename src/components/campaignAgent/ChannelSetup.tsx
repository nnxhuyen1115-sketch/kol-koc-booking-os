import React, { useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageCircle, Music2, PlugZap, ShieldCheck } from 'lucide-react';

import { ChannelInfo, post, primary, secondary, card, Run, channelState } from './shared';
import { tt } from '../../i18n';

/**
 * Kết nối kênh liên hệ (Zalo, TikTok, Gmail) ngay trên trang Booking AI.
 * Người dùng tự đăng nhập; agent không nhập mật khẩu/OTP và không vượt captcha.
 * Gmail đăng nhập bằng Google (OAuth). Zalo/TikTok mở Chrome trên máy đang chạy ứng dụng để bạn quét QR / đăng nhập.
 */

const ORDER = ['zalo', 'tiktok', 'gmail'];
const META: Record<string, { icon: typeof Mail; tint: string; hint: () => string }> = {
  zalo: { icon: MessageCircle, tint: 'bg-sky-50 text-sky-600', hint: () => tt('Quét mã QR trên cửa sổ Chrome mở ra', 'Scan the QR code in the Chrome window that opens') },
  tiktok: { icon: Music2, tint: 'bg-slate-100 text-slate-700', hint: () => tt('Đăng nhập TikTok trên cửa sổ Chrome mở ra', 'Sign in to TikTok in the Chrome window that opens') },
  gmail: { icon: Mail, tint: 'bg-rose-50 text-rose-600', hint: () => tt('Đăng nhập Google và cho phép gửi thư', 'Sign in with Google and allow sending mail') }
};

export const ChannelSetup: React.FC<{ T: string; channels: ChannelInfo[]; isOwner: boolean; busy: string | null; run: Run; /** Bước booking: nhấn mạnh phải có ít nhất một kênh. */ required?: boolean }> = ({ T, channels, isOwner, busy, run, required }) => {
  const [pending, setPending] = useState<string | null>(null);
  const C = (ch: string) => `${T}/channels/${encodeURIComponent(ch)}`;
  const list = [...channels].filter((c) => c.installed).sort((a, b) => (ORDER.indexOf(a.channel) + 1 || 99) - (ORDER.indexOf(b.channel) + 1 || 99));
  const states = list.map((c) => ({ c, ...channelState(c) }));
  const readyCount = states.filter((s) => s.ready).length;
  if (!list.length) return null;

  const start = async (ch: ChannelInfo) => {
    const r = await run('login', () => post<{ instructions: string; authUrl?: string }>(`${C(ch.channel)}/login/start`));
    if (!r) return;
    if (r.authUrl) window.location.href = r.authUrl;
    else {
      setPending(ch.channel);
      alert(r.instructions);
    }
  };
  const finish = async (ch: ChannelInfo) => {
    const s = await run('finish', () => post<{ state: string; detail?: string }>(`${C(ch.channel)}/login/finish`));
    if (s?.state === 'ok') setPending(null);
    else if (s) alert(s.detail ?? tt('Chưa đăng nhập xong.', 'Sign-in is not finished.'));
  };

  if (readyCount === list.length && !required) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span className="font-semibold">{tt('Đã kết nối', 'Connected')}: {states.map((s) => s.c.displayName.replace(/ \(trình duyệt\)$/, '')).join(', ')}</span>
        <span className="text-emerald-700/70">{tt('Sẵn sàng booking.', 'Ready to book.')}</span>
      </div>
    );
  }

  return (
    <section className={`${card} space-y-4 border-rose-100 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><PlugZap className="h-4 w-4 text-rose-500" /> {required ? tt('Kết nối kênh của bạn trước khi gửi lời mời', 'Connect your channels before sending invitations') : tt('Kết nối Zalo, TikTok, Gmail của bạn để booking', 'Connect your Zalo, TikTok and Gmail to book')}</h2>
          <p className="mt-1 text-xs text-slate-500">{tt('Mỗi người dùng hệ thống tự kết nối kênh của riêng mình; campaign do ai tạo thì gửi bằng kênh của người đó. Email gửi mặc định là email bạn đăng nhập. Agent chỉ nhắn creator sau khi danh sách được duyệt.', 'Everyone using the system connects their own channels; a campaign sends from its creator\'s channels. Email defaults to the address you sign in with. The agent only messages creators after the list is approved.')}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${readyCount ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{readyCount}/{list.length} {tt('đã kết nối', 'connected')}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {states.map(({ c, acc, paused, ready }) => {
          const m = META[c.channel] ?? { icon: PlugZap, tint: 'bg-slate-100 text-slate-600', hint: () => '' };
          const Icon = m.icon;
          const name = c.displayName.replace(/ \(trình duyệt\)$/, '');
          const waiting = pending === c.channel;
          return (
            <div key={c.channel} className="flex flex-col rounded-xl border border-slate-200 p-3.5">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${m.tint}`}><Icon className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{name}</p>
                  <p className={`text-[11px] font-semibold ${paused ? 'text-rose-600' : ready ? 'text-emerald-600' : 'text-amber-600'}`}>{paused ? tt('Đang dừng', 'Paused') : ready ? tt('Đã kết nối', 'Connected') : tt('Chưa kết nối', 'Not connected')}</p>
                </div>
                {ready && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              </div>
              <p className="mt-2 flex-1 text-[11px] leading-snug text-slate-500">{paused && acc?.pauseReason ? acc.pauseReason : c.channel === 'gmail' && acc?.label ? tt(`Gửi bằng email bạn đang dùng để vào hệ thống: ${acc.label}`, `Sends from the email you use to sign in: ${acc.label}`) : m.hint()}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {waiting ? (
                  <>
                    <button className={`${primary} px-2.5 py-1.5 text-xs`} disabled={!!busy} onClick={() => finish(c)}>{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null} {tt('Tôi đã đăng nhập xong', 'I have signed in')}</button>
                    <button className={`${secondary} px-2.5 py-1.5 text-xs`} onClick={() => run('cancel', () => post(`${C(c.channel)}/login/cancel`)).then(() => setPending(null))}>{tt('Hủy', 'Cancel')}</button>
                  </>
                ) : (
                  <>
                    {c.loginKind !== 'none' && <button className={`${ready ? secondary : primary} px-2.5 py-1.5 text-xs`} disabled={!!busy} onClick={() => start(c)}>{ready ? tt('Kết nối lại', 'Reconnect') : tt('Kết nối', 'Connect')}</button>}
                    {paused && <button className={`${secondary} px-2.5 py-1.5 text-xs`} disabled={!!busy} title={tt('Sau khi đã kết nối xong, bấm để agent gửi lại', 'After connecting, click to let the agent send again')} onClick={() => run('resume', () => post(`${C(c.channel)}/resume`), tt('Đã mở lại kênh', 'Channel reactivated'))}>{tt('Mở lại', 'Reactivate')}</button>}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="flex items-start gap-2 text-[11px] leading-snug text-slate-500">
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span>{tt('Bạn tự đăng nhập; agent không nhập mật khẩu hay mã OTP và không vượt captcha. Zalo và TikTok mở Chrome trên máy đang chạy ứng dụng, nên cần chạy ứng dụng trên máy có màn hình (ví dụ máy tính của bạn).', 'You sign in yourself; the agent never types passwords or OTP codes and never bypasses captchas. Zalo and TikTok open Chrome on the machine running the app, so run the app on a computer with a screen (for example your own).')}</span>
      </p>
    </section>
  );
};
