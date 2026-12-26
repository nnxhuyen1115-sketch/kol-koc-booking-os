import React, { useEffect, useState } from 'react';
import { Check, Search, Send, Sparkles, UserCheck } from 'lucide-react';
import { tt } from '../../i18n';

/**
 * Khối minh họa ở trang đăng nhập: agent tìm creator, người dùng duyệt, rồi mới booking.
 * Chỉ là hoạt ảnh trang trí với tên mẫu, không đọc dữ liệu thật.
 */

const CREATORS = [
  { name: 'Mai Anh', niche: ['Đồ gia dụng', 'Home'], reach: '412K', hue: 'from-rose-300 to-rose-500' },
  { name: 'Hà Linh', niche: ['Làm đẹp', 'Beauty'], reach: '286K', hue: 'from-amber-200 to-orange-400' },
  { name: 'Minh Khoa', niche: ['Công nghệ', 'Tech'], reach: '530K', hue: 'from-sky-300 to-indigo-400' },
  { name: 'Thu Trang', niche: ['Mẹ & bé', 'Mom & baby'], reach: '198K', hue: 'from-emerald-200 to-teal-400' }
];

const FOUND = [8, 14, 19, 25, 25, 25];

export const LoginHero: React.FC = () => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1900);
    return () => window.clearInterval(id);
  }, []);

  const stages = [
    { label: tt('Đang tìm', 'Searching'), cls: 'bg-white/20 text-white', icon: <Search className="h-3 w-3" /> },
    { label: tt('Chờ duyệt', 'Pending'), cls: 'bg-amber-300 text-amber-950', icon: <UserCheck className="h-3 w-3" /> },
    { label: tt('Đã duyệt', 'Approved'), cls: 'bg-emerald-300 text-emerald-950', icon: <Check className="h-3 w-3" /> },
    { label: tt('Đã booking', 'Booked'), cls: 'bg-white text-rose-700', icon: <Send className="h-3 w-3" /> }
  ];
  const logs = [
    tt('Đọc brief và mốc mùa vụ…', 'Reading the brief and season…'),
    tt('Tìm creator hợp sản phẩm…', 'Finding creators that fit the product…'),
    tt('Danh sách đã xong, chờ bạn duyệt', 'List ready, waiting for your approval'),
    tt('Chỉ nhắn mời sau khi bạn duyệt', 'Reaching out only after you approve')
  ];
  const found = FOUND[tick % FOUND.length];
  const vi = tt('vi', 'en') === 'vi';

  return (
    <div className="login-glass login-rise relative w-full max-w-[430px] rounded-2xl p-5" style={{ animationDelay: '.25s' }}>
      <img src="/mascot/flo-laptop.png" alt="Flo" width={900} height={632} draggable={false} className="login-float pointer-events-none absolute -right-9 bottom-[calc(100%-22px)] h-auto w-[170px] select-none drop-shadow-xl" />
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white"><Sparkles className="h-3.5 w-3.5 text-amber-200" /> {tt('Agent đang làm việc', 'Agent at work')}</span>
        <span className="inline-flex items-center gap-1.5 text-white/70"><span className="login-pulse h-2 w-2 rounded-full bg-emerald-300" /> live</span>
      </div>

      <p key={tick % logs.length} className="login-fade mt-3 h-4 text-[11px] text-white/80">{logs[tick % logs.length]}</p>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><div className="login-bar h-full rounded-full bg-gradient-to-r from-amber-200 to-white" style={{ width: `${(found / 25) * 100}%` }} /></div>
        <span className="w-14 text-right text-[11px] font-semibold tabular-nums text-white">{found}/25</span>
      </div>

      <ul className="mt-4 space-y-2">
        {CREATORS.map((c, i) => {
          const st = stages[(tick + i) % stages.length];
          return (
            <li key={c.name} className="login-row flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5" style={{ animationDelay: `${0.4 + i * 0.12}s` }}>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${c.hue} text-xs font-bold text-white shadow-sm`}>{c.name.split(' ').map((w) => w[0]).join('')}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-white">{c.name}</span>
                <span className="block truncate text-[11px] text-white/65">{vi ? c.niche[0] : c.niche[1]} · {c.reach}</span>
              </span>
              <span key={`${tick}-${i}`} className={`login-pop inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${st.cls}`}>{st.icon}{st.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
