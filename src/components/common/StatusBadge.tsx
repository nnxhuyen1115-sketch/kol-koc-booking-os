import React from 'react';
import { CreatorStatus } from '../../types';

interface StatusBadgeProps {
  status: CreatorStatus | 'active' | 'planning' | 'paused' | 'completed';
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs font-medium' : 'px-2.5 py-1 text-xs font-semibold';

  switch (status) {
    case 'new':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          Mới
        </span>
      );
    case 'imported':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
          Mới import (Kalodata)
        </span>
      );
    case 'unreviewed':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Chưa thẩm định
        </span>
      );
    case 'qualified':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-rose-50/70 text-rose-700 border border-rose-200/70 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
          Đủ điều kiện
        </span>
      );
    case 'ready_to_contact':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          Sẵn sàng liên hệ
        </span>
      );
    case 'contacted':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-pink-50 text-pink-700 border border-pink-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
          Đã liên hệ
        </span>
      );
    case 'replied':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          Đã phản hồi
        </span>
      );
    case 'interested':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          Quan tâm
        </span>
      );
    case 'accepted':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Đã đồng ý
        </span>
      );
    case 'shipping_updated':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
          Đã cập nhật vận đơn
        </span>
      );
    case 'waiting_air':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          Chờ Air
        </span>
      );
    case 'late_air':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 font-semibold ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
          Trễ lịch Air
        </span>
      );
    case 'posted':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          Đã đăng bài
        </span>
      );
    case 'completed':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Hoàn thành
        </span>
      );
    case 'rejected':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
          Từ chối
        </span>
      );
    case 'active':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Đang chạy
        </span>
      );
    case 'planning':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          Lập kế hoạch
        </span>
      );
    case 'paused':
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Tạm dừng
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          {status}
        </span>
      );
  }
};
