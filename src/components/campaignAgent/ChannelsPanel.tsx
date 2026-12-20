import React, { useState } from 'react';
import { LogIn } from 'lucide-react';

import { ChannelInfo, post, primary, secondary, card, label, Run, channelState } from './shared';
import { tt } from '../../i18n';

export const ChannelsPanel: React.FC<{ T: string; channels: ChannelInfo[]; isOwner: boolean; busy: string | null; run: Run }> = ({ T, channels, isOwner, busy, run }) => {
  const [pending, setPending] = useState<string | null>(null);
  const C = (ch: string) => `${T}/channels/${encodeURIComponent(ch)}`;
  const start = async (ch: ChannelInfo) => {
    const r = await run('login', () => post<{ instructions: string; authUrl?: string }>(`${C(ch.channel)}/login/start`));
    if (!r) return;
    if (r.authUrl) window.location.href = r.authUrl;
    else {
      setPending(ch.channel);
      alert(r.instructions);
    }
  };
  const readyCount = channels.filter((ch) => channelState(ch).ready).length;
  return (
    <section className={card}>
      <div className="flex items-center justify-between mb-2">
        <h2 className={label}>{tt('Kênh liên hệ', 'Contact channels')}</h2>
        <span className="text-[11px] text-slate-400">{readyCount}/{channels.length} {tt('sẵn sàng', 'ready')}</span>
      </div>
      <div className="divide-y divide-slate-100">
        {channels.map((ch) => {
          const { acc, paused, ready } = channelState(ch);
          const dot = !ch.installed ? 'bg-slate-300' : paused ? 'bg-rose-500' : ready ? 'bg-emerald-500' : 'bg-amber-400';
          const text = !ch.installed ? tt('chưa cài', 'not installed') : paused ? tt('đang dừng', 'paused') : ready ? tt('sẵn sàng', 'ready') : tt('chưa đăng nhập', 'not signed in');
          return (
            <div key={ch.channel} className="py-2 first:pt-0 last:pb-0 text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-slate-800 truncate">{ch.displayName.replace(/ \(trình duyệt\)$/, '')}</span>
                  <span className={`block text-[10px] ${paused ? 'text-rose-600' : ready ? 'text-emerald-600' : 'text-slate-400'}`}>{text}</span>
                </span>
                {isOwner && ch.installed && pending !== ch.channel && (
                  paused
                    ? <button className={`${secondary} px-2 py-1`} disabled={!!busy} onClick={() => run('resume', () => post(`${C(ch.channel)}/resume`), tt('Đã mở lại kênh', 'Channel reactivated'))}>{tt('Mở lại', 'Reactivate')}</button>
                    : ch.loginKind !== 'none' && (
                        ready
                          ? <button className="text-[10px] text-slate-400 hover:text-slate-700 underline" disabled={!!busy} onClick={() => start(ch)}>{tt('Kết nối lại', 'Reconnect')}</button>
                          : <button className={`${secondary} px-2 py-1`} disabled={!!busy} onClick={() => start(ch)}><LogIn className="w-3 h-3" /> {tt('Kết nối', 'Connect')}</button>
                      )
                )}
              </div>
              {paused && acc?.pauseReason && <p className="text-[10px] text-rose-600 mt-1 ml-4">{acc.pauseReason}</p>}
              {pending === ch.channel && (
                <div className="flex flex-wrap gap-1.5 mt-2 ml-4">
                  <button className={`${primary} px-2 py-1`} disabled={!!busy} onClick={() => run('finish', () => post<{ state: string; detail?: string }>(`${C(ch.channel)}/login/finish`)).then((s) => { if (s?.state === 'ok') setPending(null); else if (s) alert(s.detail ?? tt('Chưa đăng nhập xong.', 'Sign-in is not finished.')); })}>{tt('Tôi đã đăng nhập xong', 'I have finished signing in')}</button>
                  <button className={`${secondary} px-2 py-1`} onClick={() => run('cancel', () => post(`${C(ch.channel)}/login/cancel`)).then(() => setPending(null))}>{tt('Hủy', 'Cancel')}</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-slate-400 mt-3 leading-snug">{tt('Bạn tự đăng nhập trong cửa sổ được mở; agent không nhập mật khẩu/OTP và không vượt captcha.', 'You sign in yourself in the window that opens; the agent does not type passwords/OTP codes and does not bypass captchas.')}</p>
    </section>
  );
};
