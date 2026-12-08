import React, { useState } from 'react';
import {
  Send,
  Sparkles,
  Users,
  Layers,
  History,
  CheckCircle2,
  Wand2,
  ListFilter
} from 'lucide-react';
import {
  OutreachMessageItem,
  OutreachQueueItem,
  Company,
  Creator,
  Campaign,
  Product,
  ActivityLogItem
} from '../types';
import { currentUser } from '../data/currentUser';
import { OutreachQueueTable } from '../components/outreach/OutreachQueueTable';
import { OutreachSetupWorkspace } from '../components/outreach/OutreachSetupWorkspace';

interface OutreachPageProps {
  outreachItems?: OutreachMessageItem[];
  queueItems: OutreachQueueItem[];
  activityLogs: ActivityLogItem[];
  creators: Creator[];
  companies: Company[];
  campaigns: Campaign[];
  products: Product[];
  activeCompany: Company;
  onSelectCreator: (creator: Creator) => void;
  onApproveItem: (id: string) => void;
  onRegenerateItem: (id: string) => void;
  onEditItem: (id: string, newContent: string) => void;
  onMarkSent: (id: string, channel: string) => void;
  onAddQueueItems: (items: OutreachQueueItem[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const OutreachPage: React.FC<OutreachPageProps> = ({
  queueItems,
  activityLogs,
  creators,
  companies,
  campaigns,
  products,
  activeCompany,
  onSelectCreator,
  onApproveItem,
  onRegenerateItem,
  onEditItem,
  onMarkSent,
  onAddQueueItems,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<'queue' | 'setup'>('queue');

  // Filter items for current active company
  const companyQueueItems = queueItems.filter((i) => i.companyId === activeCompany.id);
  const pendingApprovalCount = companyQueueItems.filter((i) => i.messageStatus === 'Đã tạo').length;
  const followUpCount = companyQueueItems.filter((i) => i.contactStatus === 'Cần Follow-up').length;

  const handleGenerateSuccess = (newItems: OutreachQueueItem[]) => {
    onAddQueueItems(newItems);
    setActiveTab('queue');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Trung Tâm Tiếp Cận & Outreach AI
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                  {activeCompany.name}
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Thiết lập kịch bản tiếp cận, cá nhân hóa AI và quản lý hàng đợi gửi tin nhắn cho từng KOC.
              </p>
            </div>
          </div>
        </div>

        {/* View Mode Switcher Pills */}
        <div className="flex items-center bg-white p-1 rounded-2xl border border-rose-100/80 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'queue'
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-rose-50/50'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>Hàng đợi tiếp cận (Queue)</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeTab === 'queue' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {companyQueueItems.length}
            </span>
            {pendingApprovalCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Có tin chờ duyệt" />
            )}
            {followUpCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-red-500" title="Cần follow-up" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'setup'
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-rose-50/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thiết lập tiếp cận (Outreach Setup)</span>
          </button>
        </div>
      </div>

      {/* Main Tab Views */}
      {activeTab === 'queue' ? (
        <OutreachQueueTable
          queueItems={queueItems}
          activeCompany={activeCompany}
          activityLogs={activityLogs}
          onApproveItem={onApproveItem}
          onRegenerateItem={onRegenerateItem}
          onEditItem={onEditItem}
          onMarkSent={onMarkSent}
          onShowToast={onShowToast}
          onOpenSetup={() => setActiveTab('setup')}
        />
      ) : (
        <OutreachSetupWorkspace
          activeCompany={activeCompany}
          companies={companies}
          campaigns={campaigns}
          products={products}
          creators={creators}
          onGenerateSuccess={handleGenerateSuccess}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
