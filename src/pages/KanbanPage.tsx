import React, { useState } from 'react';
import { KanbanBoard } from '../components/campaigns/KanbanBoard';
import { Creator, CreatorStatus, Company, Campaign } from '../types';
import { Kanban as KanbanIcon, Filter, Plus } from 'lucide-react';
import { AppSelect } from '../components/common/AppSelect';

interface KanbanPageProps {
  creators: Creator[];
  activeCompany: Company;
  campaigns: Campaign[];
  onSelectCreator: (creator: Creator) => void;
  onUpdateCreatorStatus: (creatorId: string, newStatus: CreatorStatus) => void;
  onOpenAddCreator: () => void;
}

export const KanbanPage: React.FC<KanbanPageProps> = ({
  creators,
  activeCompany,
  campaigns,
  onSelectCreator,
  onUpdateCreatorStatus,
  onOpenAddCreator
}) => {
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('all');

  const filteredCreators = creators.filter((c) => {
    if (selectedCampaignId === 'all') return true;
    return c.campaignId === selectedCampaignId;
  });

  return (
    <div className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Kanban Pipeline Toàn Diện
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 border border-slate-200">
              {activeCompany.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi luồng xử lý KOC qua 9 bước tiếp cận từ Mới đến Hoàn thành bài đăng.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Campaign Filter */}
          <AppSelect
            ariaLabel="Chọn chiến dịch"
            value={selectedCampaignId}
            onChange={setSelectedCampaignId}
            leading={<Filter className="h-4 w-4 shrink-0 text-slate-400" />}
            className="w-[300px]"
            options={[
              { value: 'all', label: `Tất cả chiến dịch (${campaigns.length})` },
              ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name }))
            ]}
          />

          <button
            onClick={onOpenAddCreator}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs shadow-rose-200/50 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Creator</span>
          </button>
        </div>
      </div>

      {/* Board Container */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-4 shadow-xs">
        <KanbanBoard
          creators={filteredCreators}
          onSelectCreator={onSelectCreator}
          onUpdateStatus={onUpdateCreatorStatus}
        />
      </div>
    </div>
  );
};
