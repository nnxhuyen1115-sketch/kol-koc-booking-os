import React from 'react';
import { Sparkles, ShieldCheck, TrendingUp, AlertTriangle, Lightbulb, PackageCheck } from 'lucide-react';
import { AIAnalysisData } from '../../types';

interface AIAnalysisPanelProps {
  analysis: AIAnalysisData;
  relationshipInsight?: string;
}

export const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({ analysis, relationshipInsight }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              AI PHÂN TÍCH
            </h3>
            <span className="text-[11px] text-slate-400">Đánh giá mức độ phù hợp</span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 border border-purple-200">
          <Sparkles className="w-2.5 h-2.5" />
          AI Powered
        </span>
      </div>

      {/* Scores Grid */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <div className="text-[11px] text-slate-500 font-medium">Product Fit</div>
          <div className="text-lg font-bold text-indigo-600 mt-0.5">
            {analysis.productFitScore}<span className="text-xs text-slate-400 font-normal">/100</span>
          </div>
        </div>

        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <div className="text-[11px] text-slate-500 font-medium">Brand Fit</div>
          <div className="text-lg font-bold text-purple-600 mt-0.5">
            {analysis.brandFitScore}<span className="text-xs text-slate-400 font-normal">/100</span>
          </div>
        </div>

        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <div className="text-[11px] text-slate-500 font-medium">Rủi ro hợp tác</div>
          <div className="text-xs font-bold text-emerald-600 mt-2 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{analysis.riskLevel}</span>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="text-xs text-slate-600 bg-indigo-50/50 p-3 rounded-lg border border-indigo-100/60 leading-relaxed">
        <p className="italic">"{analysis.summary}"</p>
      </div>

      {/* AI Collaboration Intelligence Insight */}
      {relationshipInsight && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50/50 border border-rose-100/80 text-xs">
          <div className="p-1 rounded-lg bg-rose-100 text-rose-600 shrink-0 mt-0.5">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold text-rose-900 text-[11px] uppercase tracking-wider">
              Lịch sử hợp tác & Độ tin cậy
            </div>
            <p className="text-slate-700 mt-0.5 font-medium leading-relaxed">
              {relationshipInsight}
            </p>
          </div>
        </div>
      )}

      {/* Strengths */}
      <div>
        <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
          <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          <span>Điểm mạnh nổi bật</span>
        </div>
        <ul className="space-y-1.5">
          {analysis.strengths.map((item, idx) => (
            <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Cautions */}
      <div>
        <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>Lưu ý khi tiếp cận</span>
        </div>
        <ul className="space-y-1.5">
          {analysis.cautions.map((item, idx) => (
            <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Angles */}
      <div className="pt-2 border-t border-slate-100">
        <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-1.5">
          <Lightbulb className="w-3.5 h-3.5 text-indigo-600" />
          <span>Gợi ý góc khai thác nội dung</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
          {analysis.suggestedAngles}
        </p>
      </div>

      {/* Proposal */}
      <div className="pt-1">
        <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-1.5">
          <PackageCheck className="w-3.5 h-3.5 text-purple-600" />
          <span>Đề xuất gói hợp tác</span>
        </div>
        <p className="text-xs font-medium text-purple-900 bg-purple-50/70 p-2.5 rounded-lg border border-purple-100">
          {analysis.collaborationProposal}
        </p>
      </div>
    </div>
  );
};
