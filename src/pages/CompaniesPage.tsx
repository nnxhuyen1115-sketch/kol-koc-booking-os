import React, { useState } from 'react';
import {
  Building2,
  Plus,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Users,
  Megaphone,
  Briefcase
} from 'lucide-react';
import { Company } from '../types';

interface CompaniesPageProps {
  companies: Company[];
  activeCompany: Company;
  onSwitchCompany: (company: Company) => void;
  onOpenAddCompany: () => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const CompaniesPage: React.FC<CompaniesPageProps> = ({
  companies,
  activeCompany,
  onSwitchCompany,
  onOpenAddCompany,
  onShowToast
}) => {
  const [selectedCompanyForDetails, setSelectedCompanyForDetails] = useState<Company>(activeCompany);

  const handleSelectWorkspace = (company: Company) => {
    onSwitchCompany(company);
    setSelectedCompanyForDetails(company);
    onShowToast(
      'Chuyển đổi workspace thành công',
      `Đang hoạt động trong không gian ${company.name}`,
      'success'
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Quản lý Không gian Doanh Nghiệp (Multi-tenant)
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {companies.length} Doanh nghiệp
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Một tài khoản có thể linh hoạt chuyển đổi và quản lý chiến dịch độc lập cho nhiều thương hiệu.
          </p>
        </div>

        <button
          onClick={onOpenAddCompany}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm doanh nghiệp</span>
        </button>
      </div>

      {/* Companies Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {companies.map((comp) => {
          const isActive = comp.id === activeCompany.id;

          return (
            <div
              key={comp.id}
              onClick={() => handleSelectWorkspace(comp)}
              className={`rounded-xl border p-5 transition-all cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'bg-white border-indigo-600 ring-2 ring-indigo-500/20 shadow-md'
                  : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm tracking-tight ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {comp.logo}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{comp.name}</h3>
                      <span className="text-[11px] font-medium text-slate-400">{comp.industry}</span>
                    </div>
                  </div>

                  {isActive && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      Đang chọn
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {comp.tagline}
                </p>

                {/* Metrics */}
                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="p-2 bg-slate-50 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">Chiến dịch</span>
                    <span className="font-bold text-slate-800">{comp.activeCampaignsCount} đang chạy</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">KOCs phụ trách</span>
                    <span className="font-bold text-indigo-600">{comp.creatorsCount}</span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">
                  {comp.membersCount} thành viên
                </span>
                <button
                  type="button"
                  className={`text-xs font-semibold flex items-center gap-1 transition-colors ${
                    isActive ? 'text-indigo-600' : 'text-slate-600 hover:text-indigo-600'
                  }`}
                >
                  <span>{isActive ? 'Workspace hiện tại' : 'Chuyển sang'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Brand Knowledge Section for Selected Company */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-purple-100 text-purple-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                AI Brand Knowledge: {selectedCompanyForDetails.name}
              </h3>
              <p className="text-[11px] text-slate-400">
                Hệ tri thức thương hiệu giúp AI sinh thông điệp outreach chuẩn tone-of-voice
              </p>
            </div>
          </div>

          <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200">
            Tự động kích hoạt cho mọi KOC
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-medium block">Brand Voice (Giọng văn thương hiệu)</span>
            <p className="font-semibold text-slate-800 mt-1">
              {selectedCompanyForDetails.aiBrandKnowledge.brandVoice}
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-medium block">Tệp khách hàng mục tiêu</span>
            <p className="font-semibold text-slate-800 mt-1">
              {selectedCompanyForDetails.aiBrandKnowledge.targetAudience}
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-medium block">Ngân sách sample hàng tháng</span>
            <p className="font-semibold text-emerald-600 mt-1">
              {selectedCompanyForDetails.aiBrandKnowledge.sampleBudgetMonthly}
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-slate-400 font-medium block">Kênh truyền thông ưu tiên</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {selectedCompanyForDetails.aiBrandKnowledge.preferredPlatforms.map((p) => (
                <span key={p} className="bg-white border border-slate-200 px-2 py-0.5 rounded font-semibold text-slate-700">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
