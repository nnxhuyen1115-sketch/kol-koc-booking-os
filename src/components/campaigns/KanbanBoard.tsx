import React, { useEffect, useRef, useState } from 'react';
import { Creator, CreatorStatus } from '../../types';
import { KANBAN_COLUMNS } from '../../data/mockData';
import { AIScoreBadge } from '../common/AIScoreBadge';
import { MoreHorizontal, ArrowRightLeft, Sparkles, GripVertical, Truck, Check } from 'lucide-react';

interface KanbanBoardProps {
  creators: Creator[];
  onSelectCreator: (creator: Creator) => void;
  onUpdateStatus: (creatorId: string, newStatus: CreatorStatus) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  creators,
  onSelectCreator,
  onUpdateStatus
}) => {
  const [activeMenuCreatorId, setActiveMenuCreatorId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [draggingCreatorId, setDraggingCreatorId] = useState<string | null>(null);

  // Mở bảng thì cuộn tới cột đầu tiên có creator, khỏi thấy cả màn hình trống.
  const boardRef = useRef<HTMLDivElement>(null);
  const firstFilled = KANBAN_COLUMNS.findIndex((col) => creators.some((c) => c.status === col.id));
  useEffect(() => {
    const el = boardRef.current;
    const col = firstFilled > 0 ? (el?.firstElementChild?.children[firstFilled] as HTMLElement | undefined) : undefined;
    if (el && col) el.scrollLeft = Math.max(0, col.offsetLeft - 12);
  }, [firstFilled]);

  // Group creators by status
  const getCreatorsByColumn = (status: CreatorStatus) => {
    return creators.filter((c) => c.status === status);
  };

  const handleStatusChange = (creatorId: string, newStatus: CreatorStatus) => {
    onUpdateStatus(creatorId, newStatus);
    setActiveMenuCreatorId(null);
  };

  const handleDragStart = (e: React.DragEvent, creatorId: string) => {
    e.dataTransfer.setData('creatorId', creatorId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingCreatorId(creatorId);
  };

  const handleDragEnd = () => {
    setDraggingCreatorId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, columnStatus: CreatorStatus) => {
    e.preventDefault();
    const creatorId = e.dataTransfer.getData('creatorId') || draggingCreatorId;
    if (creatorId) {
      onUpdateStatus(creatorId, columnStatus);
    }
    setDragOverColumn(null);
    setDraggingCreatorId(null);
  };

  return (
    <div ref={boardRef} className="overflow-x-auto pb-4 pt-1 select-none">
      <div className="flex gap-3 min-w-max">
        {KANBAN_COLUMNS.map((col) => {
          const colCreators = getCreatorsByColumn(col.id);
          const isOver = dragOverColumn === col.id;

          return (
            <div
              key={col.id}
              onDragOver={handleDragOver}
              onDragEnter={() => setDragOverColumn(col.id)}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                if (dragOverColumn === col.id) setDragOverColumn(null);
              }}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`${colCreators.length === 0 && !draggingCreatorId ? 'w-44' : 'w-72'} rounded-2xl p-3 flex flex-col shrink-0 border transition-all ${
                isOver
                  ? 'bg-indigo-50/80 border-indigo-300 ring-2 ring-indigo-200 shadow-md'
                  : 'bg-slate-100/70 border-slate-200/70'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-200/80">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${col.color}`}>
                    {col.label}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-white text-slate-700 text-[11px] font-bold flex items-center justify-center shadow-2xs border border-slate-200/60">
                    {colCreators.length}
                  </span>
                </div>
              </div>

              {/* Creator Cards List in this Column */}
              <div className="space-y-2 flex-1 overflow-y-auto max-h-[calc(100vh-270px)] pr-1 min-h-[140px]">
                {colCreators.length === 0 ? (
                  <div className="py-8 px-2 text-center text-slate-400 text-xs italic border-2 border-dashed border-slate-200/80 rounded-xl">
                    Kéo thả KOC vào đây
                  </div>
                ) : (
                  colCreators.map((creator) => {
                    const isMenuOpen = activeMenuCreatorId === creator.id;
                    const isBeingDragged = draggingCreatorId === creator.id;

                    return (
                      <div
                        key={creator.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, creator.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onSelectCreator(creator)}
                        className={`bg-white rounded-xl border border-slate-200/80 p-3 shadow-2xs hover:shadow-md hover:border-indigo-300 transition-all cursor-grab active:cursor-grabbing relative group ${
                          isBeingDragged ? 'opacity-40 border-dashed border-indigo-400' : ''
                        }`}
                      >
                        {/* Top: Avatar, Username, Priority & Grip */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="text-slate-300 group-hover:text-slate-500 cursor-grab">
                              <GripVertical className="w-3.5 h-3.5" />
                            </div>
                            <img
                              src={creator.avatar || undefined}
                              alt={creator.fullName}
                              className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight break-words line-clamp-1">
                                {creator.fullName}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                @{creator.username}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                              creator.priority === 'High'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : creator.priority === 'Medium'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-50 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {creator.priority}
                          </span>
                        </div>

                        {/* Shipping tracking pill if shipping updated */}
                        {creator.shippingInfo?.trackingCode && (
                          <div className="mt-2 px-2 py-1 rounded-lg bg-teal-50/70 border border-teal-100 flex items-center justify-between text-[10px] gap-1">
                            <span className="flex items-center gap-1 font-semibold text-teal-800 shrink-0">
                              <Truck className="w-3 h-3 text-teal-600" />
                              {creator.shippingInfo.carrier || 'Vận đơn'}
                            </span>
                            <span className="font-mono text-teal-700 font-semibold break-all text-[10px]">
                              {creator.shippingInfo.trackingCode}
                            </span>
                          </div>
                        )}

                        {/* Mid stats: Niche & Followers / GMV */}
                        <div className="mt-2 flex items-center justify-between text-xs pt-1.5 border-t border-slate-100">
                          <span className="text-[10px] font-medium text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded">
                            {creator.niche}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-700">
                            {creator.metrics.followersDisplay} flw
                          </span>
                        </div>

                        {/* Bottom: AI Score & Quick Move */}
                        <div className="mt-2 flex items-center justify-between pt-1">
                          <AIScoreBadge score={creator.aiAnalysis.productFitScore} size="sm" />

                          {/* Quick Change Status Trigger */}
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => setActiveMenuCreatorId(isMenuOpen ? null : creator.id)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center gap-1 text-[11px] font-medium transition-colors"
                              title="Chuyển trạng thái"
                            >
                              <ArrowRightLeft className="w-3 h-3 text-indigo-500" />
                              <span className="text-[10px] text-indigo-600">Chuyển</span>
                            </button>

                            {/* Dropdown status options */}
                            {isMenuOpen && (
                              <div className="absolute right-0 bottom-full mb-1 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-30 text-xs animate-in fade-in-50">
                                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                  Chuyển sang cột:
                                </div>
                                {KANBAN_COLUMNS.map((item) => (
                                  <button
                                    key={item.id}
                                    onClick={() => handleStatusChange(creator.id, item.id)}
                                    className={`w-full text-left px-2.5 py-1.5 hover:bg-slate-50 text-[11px] font-medium flex items-center justify-between ${
                                      creator.status === item.id ? 'text-indigo-600 font-bold bg-indigo-50/50' : 'text-slate-700'
                                    }`}
                                  >
                                    <span>{item.label}</span>
                                    {creator.status === item.id && <Check className="w-3 h-3 text-indigo-600" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
