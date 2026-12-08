import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Bot,
  Search,
  Send,
  Clock,
  Truck,
  Video,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Play,
  ArrowRight,
  Check,
  Edit2,
  X,
  RefreshCw,
  Filter,
  Eye,
  Calendar,
  Layers,
  Award
} from 'lucide-react';
import { Company, Campaign, Creator, NavigationRoute, AIAgent, AgentActivityItem } from '../types';
import { currentUser } from '../data/currentUser';
import { PendingHumanReviewTask } from '../data/mockAgents';
import { RunAgentModal } from '../components/agents/RunAgentModal';
import { EditFollowupMessageModal } from '../components/agents/EditFollowupMessageModal';

interface AIAgentCenterPageProps {
  activeCompany: Company;
  campaigns: Campaign[];
  creators: Creator[];
  onNavigate: (route: NavigationRoute) => void;
  onSelectCreator?: (creator: Creator) => void;
  onOpenCopilot?: (prompt?: string) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const AIAgentCenterPage: React.FC<AIAgentCenterPageProps> = ({
  activeCompany,
  campaigns,
  creators,
  onNavigate,
  onSelectCreator,
  onOpenCopilot,
  onShowToast
}) => {
  // Agent definitions, activity and review tasks need a real provider. Never
  // preload prototype actions as if they had happened in this workspace.
  const agents = useMemo<AIAgent[]>(() => [
    { id: 'agent-discovery', name: 'Creator Discovery Agent', subtitle: 'Tìm kiếm creator', description: 'Tìm creator phù hợp từ dữ liệu CreatorFlow hiện có.', iconName: 'Search', category: 'discovery', status: 'ready', sampleInput: 'Lọc creator phù hợp với sản phẩm', lastRun: 'Chưa chạy', metrics: { label: 'Creator trong dữ liệu', value: String(creators.length) } },
    { id: 'agent-scoring', name: 'Creator Scoring Agent', subtitle: 'Đánh giá độ phù hợp', description: 'Đánh giá creator khi đủ dữ liệu GMV, follower và sản phẩm.', iconName: 'Sparkles', category: 'analysis', status: 'ready', sampleInput: 'Đánh giá creator theo sản phẩm', lastRun: 'Chưa chạy', metrics: { label: 'Creator có dữ liệu', value: String(creators.filter((c) => c.metrics?.gmv30D || c.metrics?.followers).length) } },
    { id: 'agent-outreach', name: 'Outreach Agent', subtitle: 'Soạn tin tiếp cận', description: 'Hỗ trợ tạo bản nháp outreach để người dùng kiểm tra trước khi gửi.', iconName: 'Send', category: 'outreach', status: 'ready', sampleInput: 'Soạn tin nhắn cho creator đã chọn', lastRun: 'Chưa chạy' },
    { id: 'agent-followup', name: 'Follow-up Agent', subtitle: 'Theo dõi phản hồi', description: 'Rà soát dữ liệu liên hệ và đề xuất follow-up khi có timestamp thực.', iconName: 'Clock', category: 'outreach', status: 'ready', sampleInput: 'Tìm creator cần follow-up', lastRun: 'Chưa chạy' },
    { id: 'agent-shipment', name: 'Shipment Monitor', subtitle: 'Vận đơn & giao hàng', description: 'Theo dõi booking có mã vận đơn và các trạng thái giao hàng đã đồng bộ.', iconName: 'Truck', category: 'tracking', status: 'ready', sampleInput: 'Rà soát booking thiếu mã vận đơn', lastRun: 'Chưa chạy' },
    { id: 'agent-content', name: 'Content/Air Monitor', subtitle: 'Lịch Air & nội dung', description: 'Theo dõi link video, ngày Air và trạng thái nội dung từ booking.', iconName: 'Video', category: 'tracking', status: 'ready', sampleInput: 'Kiểm tra creator đã nhận hàng nhưng thiếu video', lastRun: 'Chưa chạy' },
    { id: 'agent-reporting', name: 'Reporting Agent', subtitle: 'Báo cáo & phễu', description: 'Tổng hợp các chỉ số đã có từ dữ liệu booking và creator.', iconName: 'BarChart3', category: 'campaign', status: 'ready', sampleInput: 'Tóm tắt hiệu suất booking hiện tại', lastRun: 'Chưa chạy' }
  ], [creators]);
  const [activities, setActivities] = useState<AgentActivityItem[]>([]);
  const [pendingReviews, setPendingReviews] = useState<PendingHumanReviewTask[]>([]);
  const [activeFilterCategory, setActiveFilterCategory] = useState<string>('all');
  const [selectedAgentForRun, setSelectedAgentForRun] = useState<AIAgent | null>(null);

  // Modal Chỉnh sửa kịch bản follow-up state
  const [editingTask, setEditingTask] = useState<PendingHumanReviewTask | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | undefined>(undefined);

  const currentCampaign = campaigns[0];

  const getAgentIcon = (iconName: string) => {
    switch (iconName) {
      case 'Search':
        return Search;
      case 'Sparkles':
        return Sparkles;
      case 'Send':
        return Send;
      case 'Clock':
        return Clock;
      case 'Truck':
        return Truck;
      case 'Video':
        return Video;
      case 'BarChart3':
        return BarChart3;
      default:
        return Bot;
    }
  };

  const filteredAgents = agents.filter((agent) => {
    if (activeFilterCategory === 'all') return true;
    return agent.category === activeFilterCategory;
  });

  const handleRunAgent = (agent: AIAgent) => {
    setSelectedAgentForRun(agent);
  };

  const handleApprovePendingTask = (taskId: string, agentName: string) => {
    setPendingReviews((prev) => prev.filter((t) => t.id !== taskId));
    
    // Add to activity log
    const newAct: AgentActivityItem = {
      id: `act-${Date.now()}`,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      agentName: agentName,
      action: `Duyệt kịch bản follow-up bởi ${currentUser.name}`,
      campaign: currentCampaign?.name || 'Chưa gắn chiến dịch',
      result: 'Đã sẵn sàng sao chép & gửi tin',
      status: 'Completed'
    };
    setActivities((prev) => [newAct, ...prev]);

    onShowToast(
      'Đã duyệt kịch bản',
      `Đề xuất kịch bản đã được phê duyệt thành công bởi ${currentUser.name}.`,
      'success'
    );
  };

  const handleSaveMessage = (taskId: string, itemId: string, newMessage: string) => {
    setPendingReviews((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          previewItems: t.previewItems.map((item) =>
            item.id === itemId ? { ...item, messageDraft: newMessage } : item
          )
        };
      })
    );

    onShowToast(
      'Đã lưu kịch bản',
      'Nội dung tin nhắn follow-up đã được cập nhật thành công.',
      'success'
    );
  };

  const handleSaveAndApprove = (taskId: string, itemId: string, newMessage: string) => {
    // Update message in state
    setPendingReviews((prev) =>
      prev
        .map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            previewItems: t.previewItems.map((item) =>
              item.id === itemId ? { ...item, messageDraft: newMessage } : item
            )
          };
        })
        .filter((t) => t.id !== taskId) // Mark proposal Approved & remove from pending
    );

    const newAct: AgentActivityItem = {
      id: `act-${Date.now()}`,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      agentName: 'Follow-up Agent',
      action: `Duyệt kịch bản follow-up bởi ${currentUser.name} (Đã chỉnh sửa)`,
      campaign: currentCampaign?.name || 'Chưa gắn chiến dịch',
      result: 'Đã lưu & sẵn sàng gửi tin',
      status: 'Completed'
    };
    setActivities((prev) => [newAct, ...prev]);

    onShowToast(
      'Đã duyệt kịch bản',
      'Kịch bản follow-up đã được cập nhật và phê duyệt thành công.',
      'success'
    );
  };

  const handleDismissPendingTask = (taskId: string) => {
    setPendingReviews((prev) => prev.filter((t) => t.id !== taskId));
    onShowToast('Đã bỏ qua tác vụ này', 'Đề xuất tạm thời được cất vào lưu trữ.', 'info');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Hero / Header Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 text-white p-6 shadow-md shadow-rose-200/50">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 skew-x-12 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>AI Agents đang hỗ trợ {currentUser.name} xử lý workflow booking</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">AI Agent Center</h1>
            <p className="text-rose-100 text-xs sm:text-sm leading-relaxed">
              Tự động hóa các tác vụ lặp lại trong quy trình booking creator: rà soát KOC tiềm năng, đối soát vận đơn, kiểm soát ngày Air và chuẩn bị kịch bản tiếp cận cá nhân hóa.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => onOpenCopilot?.('Tóm tắt tình hình các AI Agent')}
              className="px-4 py-2 text-xs font-semibold text-rose-900 bg-white hover:bg-rose-50 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-600" />
              <span>Hỏi Trợ lý AI</span>
            </button>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-rose-50 p-2 text-rose-600"><Sparkles className="h-5 w-5" /></div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">AI TÓM TẮT HÔM NAY</h2>
            <p className="mt-1 text-xs text-slate-500">Phân tích từ dữ liệu CreatorFlow hiện có, không tự tạo số liệu.</p>
            <p className="mt-3 text-sm text-slate-700">Hiện có <strong>{creators.length}</strong> creator trong dữ liệu. Hãy chạy Agent để tạo đề xuất từ dữ liệu mới nhất.</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
        <div className="flex items-center justify-between gap-3">
          <div><h2 className="text-sm font-bold text-slate-900">GỢI Ý CÔNG VIỆC HÔM NAY</h2><p className="mt-1 text-xs text-slate-500">AI tổng hợp các việc cần ưu tiên từ dữ liệu booking hiện tại.</p></div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700"><CheckCircle2 className="mr-1 inline h-3 w-3" />Chưa có đề xuất</span>
        </div>
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">Chưa có dữ liệu booking đủ điều kiện để tạo gợi ý tự động.</div>
      </section>

      <h2 className="text-sm font-bold tracking-wide text-slate-900">CÁC AI AGENT</h2>

      {/* HUMAN-IN-THE-LOOP PENDING APPROVAL SECTION */}
      {pendingReviews.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200/90 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-2xs shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                  <span>Chờ {currentUser.name} duyệt</span>
                  <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-amber-200/80 text-amber-900">
                    Human-in-the-loop
                  </span>
                </h3>
                <p className="text-xs text-amber-800/80 mt-0.5">
                  Agent chỉ tạo đề xuất và dự thảo. Bạn toàn quyền phê duyệt trước khi hành động diễn ra.
                </p>
              </div>
            </div>

            <span className="text-xs font-semibold text-amber-900 bg-white/80 px-2.5 py-1 rounded-lg border border-amber-200">
              {pendingReviews.length} đề xuất chờ duyệt
            </span>
          </div>

          {/* Pending Tasks Cards */}
          <div className="space-y-3">
            {pendingReviews.map((task) => (
              <div
                key={task.id}
                className="bg-white rounded-xl border border-amber-200/80 p-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {task.title}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/60">
                      {task.agentName}
                    </span>
                  </div>

                  {/* Actions: Duyệt / Chỉnh sửa / Bỏ qua */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDismissPendingTask(task.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      Bỏ qua
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setEditingItemId(task.previewItems[0]?.id);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-rose-300 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3 text-slate-400" />
                      <span>Chỉnh sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprovePendingTask(task.id, task.agentName)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 rounded-lg shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Duyệt</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {task.description}
                </p>

                {/* Sample items preview */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {task.previewItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setEditingTask(task);
                        setEditingItemId(item.id);
                      }}
                      className="p-2.5 rounded-lg bg-slate-50 hover:bg-rose-50/40 border border-slate-200/60 hover:border-rose-300 text-xs space-y-1.5 transition-all cursor-pointer group"
                      title="Click để xem & chỉnh sửa tin nhắn cho creator này"
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={item.avatar}
                          alt={item.creatorName}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 group-hover:text-rose-600 transition-colors truncate">
                            {item.creatorName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            @{item.username}
                          </div>
                        </div>
                        <span className="ml-auto text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                          {item.channel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 italic line-clamp-2 bg-white p-1.5 rounded border border-slate-100 group-hover:border-rose-100 leading-relaxed">
                        "{item.messageDraft}"
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FILTER BUTTONS ROW */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: 'Tất cả Agents (7)' },
            { id: 'discovery', label: 'Tìm kiếm & Đánh giá' },
            { id: 'outreach', label: 'Outreach & Follow-up' },
            { id: 'tracking', label: 'Vận đơn & Lịch Air' },
            { id: 'campaign', label: 'Báo cáo & Phễu' }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveFilterCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl font-medium transition-colors cursor-pointer ${
                activeFilterCategory === cat.id
                  ? 'bg-rose-600 text-white font-semibold shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-rose-50/50 hover:text-rose-700 border border-rose-100/90'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500">
          Chiến dịch hiện tại: <strong className="text-slate-800">{currentCampaign?.name}</strong>
        </div>
      </div>

      {/* 7 AGENT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredAgents.map((agent) => {
          const Icon = getAgentIcon(agent.iconName);
          const isWaiting = agent.status === 'waiting_review';

          return (
            <div
              key={agent.id}
              className="bg-white rounded-2xl border border-rose-100/90 hover:border-rose-300 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group"
            >
              <div className="space-y-3">
                {/* Agent Card Top Bar */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-100 text-rose-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                        {agent.name}
                        {isWaiting && (
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {agent.subtitle}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      isWaiting
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {isWaiting ? 'Chờ duyệt' : 'Sẵn sàng'}
                  </span>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-600 leading-relaxed min-h-[36px]">
                  {agent.description}
                </p>

                {/* Sample Prompt / Input */}
                <div className="p-2.5 rounded-xl bg-rose-50/30 border border-rose-100/70 text-[11px] text-slate-600">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider mb-0.5">
                    Mẫu tác vụ tự động
                  </span>
                  <span className="italic font-medium text-slate-700">"{agent.sampleInput}"</span>
                </div>

                {/* Metrics */}
                {agent.metrics && (
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 text-slate-500">
                    <span>{agent.metrics.label}:</span>
                    <strong className="text-rose-700 font-bold">{agent.metrics.value}</strong>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-rose-100/60 flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">
                  Chạy gần nhất: {agent.lastRun}
                </span>

                <div className="flex items-center gap-2">
                  {agent.id === 'agent-followup' ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('outreach')}
                      className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Xem danh sách
                    </button>
                  ) : agent.id === 'agent-content' ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('kanban')}
                      className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Xem Creator
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleRunAgent(agent)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Chạy Agent</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* AGENT ACTIVITY LOG TABLE */}
      <div className="bg-white rounded-2xl border border-rose-100/90 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-rose-100/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <span>NHẬT KÝ HOẠT ĐỘNG AI AGENT (ACTIVITY LOG)</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60">
                Thời gian thực
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ghi nhận mọi lượt quét, tổng hợp và đề xuất tự động từ các tác vụ của Agent
            </p>
          </div>

          <button
            onClick={() => {
              onShowToast('Đã làm mới nhật ký', 'Dữ liệu mới nhất vừa được đồng bộ.', 'info');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-rose-50/30 border-b border-rose-100/70 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-4">Hành động</th>
                <th className="py-3 px-4">Chiến dịch</th>
                <th className="py-3 px-4">Kết quả</th>
                <th className="py-3 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rose-100/60">
              {activities.map((act) => (
                <tr key={act.id} className="hover:bg-rose-50/20 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-slate-500 font-medium">
                    {act.time}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-rose-500" />
                    <span>{act.agentName}</span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    {act.action}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 font-medium">
                    {act.campaign}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    {act.result}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                        act.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : act.status === 'Waiting Review'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {act.status === 'Completed' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span>{act.status}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Run Agent Modal */}
      {selectedAgentForRun && (
        <RunAgentModal
          agent={selectedAgentForRun}
          isOpen={!!selectedAgentForRun}
          onClose={() => setSelectedAgentForRun(null)}
          activeCompany={activeCompany}
          currentCampaign={currentCampaign}
          onShowToast={onShowToast}
          onReviewActionComplete={(agentId) => {
            setSelectedAgentForRun(null);
          }}
        />
      )}

      {/* Edit Follow-up Message Modal */}
      {editingTask && (
        <EditFollowupMessageModal
          isOpen={Boolean(editingTask)}
          onClose={() => {
            setEditingTask(null);
            setEditingItemId(undefined);
          }}
          task={editingTask}
          selectedItemId={editingItemId}
          campaignName={currentCampaign?.name || 'Travel Creator September - STARGO GARDIS'}
          productName="Vali Du Lịch STARGO GARDIS 24"
          onSave={handleSaveMessage}
          onSaveAndApprove={handleSaveAndApprove}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
