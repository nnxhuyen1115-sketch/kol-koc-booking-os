import React from 'react';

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
    <div className="fixed bottom-24 right-3 z-40">
      <button
        type="button"
        onClick={onClick}
        className="copilot-bot group relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full transition-transform duration-200 hover:-translate-y-1 hover:scale-105 active:scale-95 sm:h-28 sm:w-28"
        aria-label="Mở Trợ lý AI"
        title="Trợ lý AI"
      >
        <img src="/mascot/flo-bot.png" alt="" width={353} height={360} draggable={false} className="copilot-bot-img pointer-events-none h-full w-full select-none object-contain drop-shadow-[0_10px_14px_rgba(190,24,93,0.28)]" />

        {unreadCount > 0 && (
          <span className="absolute right-3 top-3 h-3 w-3 rounded-full bg-amber-300 ring-2 ring-white" />
        )}
      </button>
    </div>
  );
};
