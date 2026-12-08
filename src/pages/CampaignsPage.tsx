import React, { useState } from 'react';
import { Plus, Megaphone, Search, Filter } from 'lucide-react';
import { Campaign, Company, NavigationRoute } from '../types';
import { CampaignCard } from '../components/campaigns/CampaignCard';
import { AppSelect } from '../components/common/AppSelect';

interface CampaignsPageProps {
  campaigns: Campaign[];
  companies: Company[];
  activeCompany: Company;
  onSelectCampaign: (campaign: Campaign) => void;
  onOpenCreateCampaign: () => void;
}

export const CampaignsPage: React.FC<CampaignsPageProps> = ({
  campaigns,
  companies,
  activeCompany,
  onSelectCampaign,
  onOpenCreateCampaign
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Filter campaigns for active company
  const companyCampaigns = campaigns.filter((c) => c.companyId === activeCompany.id);

  const filteredCampaigns = companyCampaigns.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.productCategory.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Chiến dịch Booking KOC
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-rose-50 text-rose-700 border border-rose-200/70">
              {activeCompany.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý các đợt phát động booking theo mùa, mục tiêu GMV và sản phẩm trọng điểm.
          </p>
        </div>

        <button
          id="btn-create-campaign"
          onClick={onOpenCreateCampaign}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs shadow-rose-200/50 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo chiến dịch</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm kiếm chiến dịch theo tên, ngành hàng..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-rose-50/20 border border-rose-100 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
        </div>

        <AppSelect
          ariaLabel="Lọc trạng thái chiến dịch"
          value={statusFilter}
          onChange={setStatusFilter}
          className="w-[220px]"
          options={[
            { value: 'all', label: `Tất cả (${companyCampaigns.length})` },
            { value: 'active', label: 'Đang chạy' },
            { value: 'planning', label: 'Lập kế hoạch' },
            { value: 'completed', label: 'Hoàn thành' }
          ]}
        />
      </div>

      {/* Campaigns Grid */}
      {filteredCampaigns.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-800">Chưa có chiến dịch nào</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
            Bấm vào nút "+ Tạo chiến dịch" phía trên để khởi tạo chiến dịch booking KOC đầu tiên cho {activeCompany.name}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
          {filteredCampaigns.map((camp) => (
            <CampaignCard
              key={camp.id}
              campaign={camp}
              companyName={activeCompany.name}
              onSelectCampaign={onSelectCampaign}
            />
          ))}
        </div>
      )}
    </div>
  );
};
