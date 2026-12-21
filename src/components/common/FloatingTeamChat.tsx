import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AtSign, Loader2, MessageCircle, Minimize2, Plus, RefreshCw, Reply, Search, Send, X } from 'lucide-react';
import { getActiveTenantId } from '../../services/workspace';

interface Props {
  currentUser?: { id?: string; name?: string; fullName?: string } | null;
  onShowToast?: (title: string, description: string, type: 'success' | 'error' | 'info') => void;
}

// Mỗi công ty một phòng chat; server chỉ cho thành viên của công ty đó vào.
const roomId = () => `team:${getActiveTenantId()}`;
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join('').slice(-2).toUpperCase();

export const FloatingTeamChat: React.FC<Props> = ({ currentUser, onShowToast }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const me = currentUser?.id || 'current-user';
  const name = currentUser?.name || currentUser?.fullName || 'Bạn';

  const load = async () => {
    try {
      const response = await fetch(`/api/booking-rooms/${roomId()}`);
      if (!response.ok) throw new Error('Chat server unavailable');
      const data = await response.json();
      setMessages(data.messages || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages.length]);

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const response = await fetch(`/api/booking-rooms/${roomId()}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: draft.trim(), senderUserId: me, senderName: name, replyToMessageId: replyTo?.id || null })
      });
      if (!response.ok) throw new Error();
      const item = await response.json();
      setMessages((previous) => [...previous, item]);
      setDraft('');
      setReplyTo(null);
    } catch {
      onShowToast?.('Không thể gửi tin nhắn', 'Vui lòng thử lại.', 'error');
    } finally {
      setSending(false);
    }
  };

  const shown = messages.filter((message) => !query || `${message.message} ${message.senderName}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <div className={`fixed bottom-[170px] right-4 z-50 transition-all duration-200 ${open ? 'pointer-events-none scale-95 opacity-0' : 'opacity-100'}`}>
        <button aria-label="Mở Team Chat" title="Team Chat" onClick={() => setOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-400 bg-rose-500 text-white transition-all hover:-translate-y-0.5 hover:bg-rose-600 active:translate-y-0 active:scale-95 sm:h-12 sm:w-12">
          <MessageCircle className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <div className="fixed bottom-[145px] right-5 z-50 flex h-[min(560px,calc(100vh-170px))] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white animate-[chatIn_.18s_ease-out]">
          <header className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2"><div className="rounded-xl bg-rose-500 p-2 text-white"><MessageCircle className="h-4 w-4" /></div><div><div className="text-sm font-bold text-slate-900">Team Chat</div><div className="text-[10px] text-slate-500">Trao đổi công việc cùng team</div></div></div>
            <div className="flex items-center gap-1"><button onClick={() => setSearching((value) => !value)} className="rounded-lg p-2 text-slate-400 hover:bg-white" aria-label="Tìm kiếm Team Chat"><Search className="h-4 w-4" /></button><button onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white" aria-label="Thu gọn Team Chat"><Minimize2 className="h-4 w-4" /></button><button onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white" aria-label="Đóng Team Chat"><X className="h-4 w-4" /></button></div>
          </header>
          {searching && <div className="border-b border-slate-100 p-2"><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tin nhắn..." className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs" /></div>}
          {loadError && <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50 px-3 py-2 text-[10px] text-amber-800"><span className="flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" />Mất kết nối Team Chat</span><button onClick={() => { setLoading(true); void load(); }} className="flex items-center gap-1 font-bold"><RefreshCw className="h-3 w-3" />Thử lại</button></div>}
          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 px-4 py-4">
            {loading && !messages.length ? <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />Đang tải hội thoại...</div> : shown.length ? shown.map((message) => {
              const own = message.senderUserId === me;
              return <div key={message.id} className={`group flex gap-2 ${own ? 'justify-end' : ''}`}><div className={`flex max-w-[84%] gap-2 ${own ? 'flex-row-reverse' : ''}`}><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-600">{initials(message.senderName || 'TV')}</div><div><div className={`mb-1 flex items-baseline gap-2 ${own ? 'justify-end' : ''}`}><span className="text-[11px] font-bold text-slate-700">{message.senderName}</span><span className="text-[9px] text-slate-400">{new Date(message.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div><div className={`rounded-2xl px-3 py-2 text-xs shadow-sm ${own ? 'rounded-tr-md bg-rose-500 text-white' : 'rounded-tl-md border border-slate-100 bg-white text-slate-800'}`}>{message.message}</div><button onClick={() => setReplyTo(message)} className="mt-1 text-[10px] text-slate-400 opacity-0 transition-opacity group-hover:opacity-100"><Reply className="mr-1 inline h-3 w-3" />Trả lời</button></div></div></div>;
            }) : <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">Chưa có trao đổi<br />Gửi tin nhắn đầu tiên để bắt đầu.</div>}
            <div ref={endRef} />
          </div>
          <div className="border-t border-slate-100 bg-white p-3">
            {replyTo && <div className="mb-2 flex items-center justify-between rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] text-rose-700">Đang trả lời {replyTo.senderName}: “{String(replyTo.message).slice(0, 50)}”<button onClick={() => setReplyTo(null)}><X className="h-3 w-3" /></button></div>}
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }} rows={2} placeholder="Nhập tin nhắn cho team..." className="w-full resize-none border-0 text-xs focus:outline-none" />
            <div className="flex items-center justify-between pt-1"><div className="flex gap-1"><button className="rounded p-1.5 text-slate-400 hover:bg-slate-50"><Plus className="h-4 w-4" /></button><button onClick={() => setDraft((value) => `${value}@`)} className="rounded p-1.5 text-slate-400 hover:bg-slate-50"><AtSign className="h-4 w-4" /></button></div><button disabled={!draft.trim() || sending} onClick={send} className="flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"><span>{sending ? '...' : 'Gửi'}</span><Send className="h-3 w-3" /></button></div>
          </div>
        </div>
      )}
    </>
  );
};
