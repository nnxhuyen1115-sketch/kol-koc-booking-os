import React from 'react';
import {
  LayoutDashboard,
  Megaphone,
  Users,
  FileSpreadsheet,
  Database,
  Send,
  Kanban,
  BarChart3,
  Building2,
  Package,
  Settings,
  Sparkles,
  Bot,
  LockKeyhole
} from 'lucide-react';
import { NavigationRoute } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { tt } from '../../i18n';

interface SidebarProps {
  currentRoute: NavigationRoute;
  onNavigate: (route: NavigationRoute) => void;
  creatorsCount?: number;
  campaignsCount?: number;
  outreachCount?: number;
  activeCompanyName?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRoute,
  onNavigate,
  creatorsCount = 0,
  campaignsCount = 3,
  outreachCount = 4,
  activeCompanyName
}) => {
  const { currentUser } = useAuth();

  type NavItem = {
    id: NavigationRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    badge?: string;
    badgeColor?: string;
  };
  type NavGroup = { title: string; items: NavItem[] };

  const groups: NavGroup[] = [
    {
      title: tt('Tổng quan', 'Overview'),
      items: [
        { id: 'campaign-agent', label: 'Booking AI', icon: Bot, color: 'text-rose-500' },
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-violet-600' },
        { id: 'analytics', label: 'Analytics', icon: BarChart3, color: 'text-fuchsia-500' }
      ]
    },
    {
      title: 'Booking',
      items: [
        { id: 'campaigns', label: 'Campaigns', icon: Megaphone, color: 'text-orange-500' },
        { id: 'creators', label: 'Creators', icon: Users, color: 'text-pink-500', badge: creatorsCount > 0 ? creatorsCount.toString() : undefined },
        { id: 'booking-operations', label: tt('Theo dõi Booking', 'Booking Tracking'), icon: FileSpreadsheet, color: 'text-emerald-600' },
        { id: 'kanban', label: 'Kanban', icon: Kanban, color: 'text-amber-500' }
      ]
    },
    {
      title: tt('Tiếp cận & AI', 'Outreach & AI'),
      items: [
        { id: 'outreach', label: 'Outreach', icon: Send, color: 'text-indigo-500', badge: outreachCount > 0 ? outreachCount.toString() : undefined, badgeColor: 'bg-indigo-100 text-indigo-700' },
        { id: 'agents', label: 'AI Agents', icon: Sparkles, color: 'text-violet-600', badge: 'New', badgeColor: 'bg-violet-600 text-white' }
      ]
    },
    {
      title: tt('Dữ liệu & Quản trị', 'Data & Admin'),
      items: [
        // Chỉ chủ công ty (owner) thấy Data Hub, Companies, Owner Control Center, Settings.
        ...(currentUser.isOwner ? [{ id: 'data-hub' as NavigationRoute, label: 'Data Hub', icon: Database, color: 'text-cyan-600', badge: 'Sync', badgeColor: 'bg-rose-100 text-rose-700' }] : []),
        { id: 'products', label: 'Products', icon: Package, color: 'text-slate-400' },
        ...(currentUser.isOwner ? [{ id: 'companies' as NavigationRoute, label: 'Companies', icon: Building2, color: 'text-slate-400' }] : []),
        ...(currentUser.isOwner ? [{ id: 'owner-control-center' as NavigationRoute, label: 'Owner Control Center', icon: LockKeyhole, color: 'text-slate-400' }] : []),
        ...(currentUser.isOwner ? [{ id: 'settings' as NavigationRoute, label: 'Settings', icon: Settings, color: 'text-slate-400' }] : [])
      ]
    }
  ];

  const isItemActive = (id: NavigationRoute) =>
    currentRoute === id ||
    (id === 'creators' && currentRoute === 'creator-detail') ||
    (id === 'campaigns' && currentRoute === 'campaign-detail');

  return (
    <aside className="w-56 xl:w-60 bg-white border-r border-slate-200/80 flex flex-col shrink-0 h-screen sticky top-0 select-none z-30 shadow-[4px_0_24px_rgba(15,23,42,0.025)]">
      {/* Brand Header */}
      <div className="px-4 py-3.5 border-b border-slate-200/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-rose-500 flex items-center justify-center text-white font-bold text-xs shadow-sm shadow-rose-200/70">
            CF
          </div>
          <div className="min-w-0">
            <h1 className="font-semibold text-slate-900 text-sm tracking-tight flex items-center gap-1.5">
              CreatorFlow
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </h1>
            <p className="text-[11px] text-slate-400 font-normal truncate">{tt('Quản lý Creator & Booking', 'Creator & Booking management')}</p>
          </div>
        </div>
      </div>

      {/* Navigation Menus */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3.5 bg-slate-50/45">
        {groups.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 mb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = isItemActive(item.id);
                return (
                  <button
                    key={item.id}
                    id={`nav-${item.id}`}
                    onClick={() => onNavigate(item.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 active:scale-[0.97] gap-2 ${
                      isActive
                        ? 'bg-rose-500 text-white font-semibold shadow-sm shadow-rose-300/60'
                        : 'text-slate-600 hover:text-rose-700 hover:bg-white active:bg-rose-500 active:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-white' : item.color}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${
                          isActive ? 'bg-white/90 text-rose-700' : (item.badgeColor || 'bg-slate-100 text-slate-600')
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="p-2.5 border-t border-slate-200/70">
        <button
          onClick={() => onNavigate('settings')}
          className="w-full text-left flex items-center gap-3 p-2 rounded-lg hover:bg-slate-100 transition-colors group"
          title={tt('Xem cài đặt hồ sơ', 'View profile settings')}
        >
          <div
            className={`w-8 h-8 rounded-full text-white font-bold flex items-center justify-center text-xs ring-2 shadow-2xs shrink-0 ${
              currentUser.isOwner
                ? 'bg-violet-600 ring-violet-200'
                : 'bg-rose-500 ring-rose-100'
            }`}
          >
            {currentUser.initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate group-hover:text-rose-600 transition-colors flex items-center gap-1">
              <span>{currentUser.name}</span>
              {currentUser.isOwner && <span>👑</span>}
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate">{currentUser.isSystemOwner ? tt('ADMIN HỆ THỐNG', 'SYSTEM ADMIN') : currentUser.isOwner ? 'OWNER' : (currentUser.role || 'Member')}</span>
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
};
