import React from 'react';
import { Sparkles } from 'lucide-react';

interface FloatingCopilotButtonProps {
  onClick: () => void;
  isOpen: boolean;
  unreadCount?: number;
}

export const FloatingCopilotButton: React.FC<FloatingCopilotButtonProps> = ({
  onClick,
  isOpen,
  unreadCount = 2
}) => {
  if (isOpen) return null;

  return (
    <div className="fixed bottom-28 right-4 z-40">
      <button
        type="button"
        onClick={onClick}
        className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-violet-500 bg-violet-600 text-white shadow-lg shadow-violet-200/70 transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-xl active:translate-y-0 active:scale-95 sm:h-12 sm:w-12"
        aria-label="Mở Trợ lý AI"
        title="Trợ lý AI"
      >
        <Sparkles className="h-5 w-5 text-white" />

        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-300 ring-2 ring-white" />
        )}
      </button>
    </div>
  );
};
