import React, { useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageCircle, Music2, PlugZap, X } from 'lucide-react';

import { ChannelInfo, post, primary, secondary, Run, channelState } from './shared';
import { tt } from '../../i18n';

/**
 * Kết nối kênh liên hệ của CHÍNH người dùng. Màn chính chỉ hiện một dải gọn + nút "Kết nối";
 * bấm vào mới mở hộp thoại hỏi đăng nhập Zalo, TikTok; Gmail mặc định là email đang đăng nhập hệ thống.
 * Người dùng tự đăng nhập; agent không nhập mật khẩu/OTP và không vượt captcha.
 */

const ORDER = ['gmail', 'zalo', 'tiktok'];
const ICON: Record<string, typeof Mail> = { gmail: Mail, zalo: MessageCircle, tiktok: Music2 };
const TINT: Record<string, string> = { gmail: 'bg-rose-50 text-rose-600', zalo: 'bg-sky-50 text-sky-600', tiktok: 'bg-slate-100 text-slate-700' };

export const ChannelSetup: React.FC<{ T: string; channels: ChannelInfo[]; isOwner: boolean; busy: string | null; run: Run; /** Bước booking: nhấn mạnh phải có ít nhất một kênh. */ required?: boolean }> = ({ T, channels, busy, run, required }) => {
  const [open, setOpen] = useState(false);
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
    else setPending(ch.channel);
  };
  const finish = async (ch: ChannelInfo) => {
    const s = await run('finish', () => post<{ state: string; detail?: string }>(`${C(ch.channel)}/login/finish`));
    if (s?.state === 'ok') setPending(null);
    else if (s) alert(s.detail ?? tt('Chưa đăng nhập xong.', 'Sign-in is not finished.'));
  };
  const name = (c: ChannelInfo) => c.displayName.replace(/ \(trình duyệt\)$/, '');
  const all = readyCount === list.length;

  return (
    <>
      <div className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm ${all ? 'border-emerald-200 bg-emerald-50/60' : required ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${all ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-50 text-rose-600'}`}>{all ? <CheckCircle2 className="h-4 w-4" /> : <PlugZap className="h-4 w-4" />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-800">{all ? tt('Đã kết nối Gmail, Zalo, TikTok', 'Gmail, Zalo and TikTok connected') : required ? tt('Cần kết nối kênh để gửi lời mời', 'Connect a channel to send invitations') : tt('Kênh liên hệ của bạn', 'Your contact channels')}</p>
          <p className="flex flex-wrap gap-x-3 text-[11px] text-slate-500">
            {states.map(({ c, ready }) => <span key={c.channel} className={ready ? 'text-emerald-600' : ''}>{ready ? '●' : '○'} {name(c)}</span>)}
          </p>
        </div>
        <button className={`${all ? secondary : primary} px-3.5 py-1.5 text-xs`} onClick={() => setOpen(true)}>{all ? tt('Quản lý', 'Manage') : tt('Kết nối', 'Connect')}</button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">{tt('Kết nối kênh của bạn', 'Connect your channels')}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{tt('Bạn tự đăng nhập, agent không nhập mật khẩu hay OTP.', 'You sign in yourself; the agent never types passwords or OTPs.')}</p>
              </div>
              <button className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" onClick={() => setOpen(false)} aria-label={tt('Đóng', 'Close')}><X className="h-4 w-4" /></button>
            </div>
            <ul className="mt-4 space-y-2.5">
              {states.map(({ c, acc, paused, ready }) => {
                const Icon = ICON[c.channel] ?? PlugZap;
                const waiting = pending === c.channel;
                const sub = ready ? tt('Đã kết nối', 'Connected') : paused && acc?.pauseReason ? acc.pauseReason : c.channel === 'gmail' ? (acc?.label ?? '') + tt(' · email bạn đăng nhập hệ thống', ' · the email you sign in with') : c.channel === 'zalo' ? tt('Quét mã QR trong cửa sổ Chrome sẽ mở', 'Scan the QR code in the Chrome window that opens') : tt('Chọn "Sử dụng mã QR" rồi quét bằng app TikTok trên điện thoại', 'Choose "Use QR code" and scan it with the TikTok app on your phone');
                return (
                  <li key={c.channel} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TINT[c.channel] ?? 'bg-slate-100 text-slate-600'}`}><Icon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900">{name(c)}</p>
                      <p className={`truncate text-[11px] ${ready ? 'text-emerald-600' : 'text-slate-500'}`}>{sub}</p>
                    </div>
                    {waiting ? (
                      <div className="flex shrink-0 flex-col gap-1">
                        <button className={`${primary} px-2.5 py-1.5 text-xs`} disabled={!!busy} onClick={() => finish(c)}>{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null} {tt('Đã đăng nhập xong', 'I have signed in')}</button>
                        <button className="text-[11px] text-slate-400 underline" onClick={() => run('cancel', () => post(`${C(c.channel)}/login/cancel`)).then(() => setPending(null))}>{tt('Hủy', 'Cancel')}</button>
                      </div>
                    ) : (
                      <div className="flex shrink-0 gap-1.5">
                        {c.loginKind !== 'none' && <button className={`${ready ? secondary : primary} px-2.5 py-1.5 text-xs`} disabled={!!busy} onClick={() => start(c)}>{ready ? tt('Kết nối lại', 'Reconnect') : c.channel === 'gmail' ? tt('Cho phép gửi thư', 'Allow sending') : tt('Đăng nhập', 'Sign in')}</button>}
                        {paused && ready === false && <button className={`${secondary} px-2.5 py-1.5 text-xs`} disabled={!!busy} onClick={() => run('resume', () => post(`${C(c.channel)}/resume`), tt('Đã mở lại kênh', 'Channel reactivated'))}>{tt('Mở lại', 'Reactivate')}</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[11px] leading-snug text-slate-400">{tt('Zalo và TikTok mở Chrome trên máy đang chạy ứng dụng, nên cần chạy trên máy có màn hình.', 'Zalo and TikTok open Chrome on the machine running the app, so it needs a computer with a screen.')}</p>
          </div>
        </div>
      )}
    </>
  );
};
