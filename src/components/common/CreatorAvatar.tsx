import React, { useMemo, useState } from 'react';
import { AvatarSource } from '../../types';

interface Props {
  name?: string;
  handle?: string;
  src?: string | null;
  avatarUrl?: string | null;
  avatarSource?: AvatarSource;
  username?: string;
  size?: 'sm' | 'md' | 'lg' | '2xl';
  shape?: 'circle' | 'rounded';
  className?: string;
  showSourceBadge?: boolean;
}
const palettes = ['bg-rose-100 text-rose-700 border-rose-200', 'bg-violet-100 text-violet-700 border-violet-200', 'bg-sky-100 text-sky-700 border-sky-200', 'bg-emerald-100 text-emerald-700 border-emerald-200', 'bg-amber-100 text-amber-700 border-amber-200'];
export const CreatorAvatar: React.FC<Props> = ({
  name = '', handle = '', username = '', src, avatarUrl, avatarSource,
  size = 'md', shape = 'circle', className = '', showSourceBadge = false
}) => {
  const [failed, setFailed] = useState(false);
  const resolvedHandle = username || handle;
  const resolvedSrc = avatarUrl ?? src;
  const key = `${resolvedHandle || name}`.toLowerCase();
  const color = useMemo(() => palettes[[...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % palettes.length], [key]);
  const initials = (name || resolvedHandle || '?').replace(/^@/, '').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const dimensions = { sm: 'h-9 w-9 text-[10px]', md: 'h-10 w-10 text-xs', lg: 'h-12 w-12 text-sm', '2xl': 'h-24 w-24 text-xl' }[size];
  const radius = shape === 'rounded' ? 'rounded-2xl' : 'rounded-full';
  return <div className={`relative ${dimensions} ${className}`}>
    <div className={`h-full w-full overflow-hidden ${radius} border flex items-center justify-center font-semibold ${!resolvedSrc || failed ? color : 'bg-slate-100 border-slate-200'}`}>
      {resolvedSrc && !failed ? <img src={resolvedSrc} alt={name || resolvedHandle || 'Creator'} loading="lazy" className="h-full w-full object-cover object-center" onError={() => setFailed(true)} /> : initials}
    </div>
    {showSourceBadge && avatarSource && avatarSource !== 'placeholder' && (
      <span title={`Nguồn ảnh: ${avatarSource}`} className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
    )}
  </div>;
};
