import React from 'react';
import { Sparkles } from 'lucide-react';

interface AIScoreBadgeProps {
  score: number;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const AIScoreBadge: React.FC<AIScoreBadgeProps> = ({ score, showIcon = true, size = 'md' }) => {
  let colorStyle = 'bg-purple-50/80 text-purple-700 border-purple-200';
  if (score >= 90) {
    colorStyle = 'bg-rose-50 text-rose-700 border-rose-200 shadow-2xs';
  } else if (score >= 80) {
    colorStyle = 'bg-purple-50 text-purple-700 border-purple-200';
  } else if (score >= 70) {
    colorStyle = 'bg-amber-50 text-amber-800 border-amber-200';
  }

  const sizeClasses = {
    sm: 'px-1.5 py-0.5 text-xs font-medium',
    md: 'px-2.5 py-1 text-xs font-semibold',
    lg: 'px-3 py-1.5 text-sm font-bold'
  }[size];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border ${colorStyle} ${sizeClasses}`}>
      {showIcon && <Sparkles className="w-3.5 h-3.5" />}
      <span>AI {score}</span>
    </span>
  );
};
