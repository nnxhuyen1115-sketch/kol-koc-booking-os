import React, { useCallback, useEffect, useState } from 'react';
import { Check, KeyRound, Loader2, Search } from 'lucide-react';
import type { TenantConfig } from '../../framework/core/config/tenantConfig';
import { wsCall } from '../../services/workspace';
import { tt } from '../../i18n';

/**
 * Nguồn research KOC của công ty (chủ công ty chỉnh):
 *  - "Danh sách KOC của công ty" (file công ty tự nhập)
 *  - Kalodata: mỗi công ty dùng API key riêng, lưu mã hóa trên server, không bao giờ hiện lại.
 * Agent gọi lần lượt các nguồn đang bật rồi gộp kết quả.
 */

interface PluginInfo { id: string; kind: string; displayName: string; secrets: Array<{ key: string; label: string; required: boolean }> }
interface ConfigResp { override: Record<string, unknown>; version: number; config: TenantConfig }
type Toast = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;

const card = 'bg-white rounded-2xl border border-slate-200 p-4';
const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50';
const HINT: Record<string, string> = {
  'internal-list': tt('KOC công ty đã nhập (mục "Danh sách KOC của công ty" bên dưới).', 'Creators your company imported (see "Company creator list" below).'),
  kalodata: tt('Tìm creator TikTok Shop theo ngành, GMV, followers trên Kalodata. Cần API key Kalodata của công ty.', 'Find TikTok Shop creators by category, GMV and followers on Kalodata. Needs the company\'s Kalodata API key.')
};

export const ResearchSourcesPanel: React.FC<{ T: string; isOwner: boolean; toast: Toast }> = ({ T, isOwner, toast }) => {
  const [plugins, setPlugins] = useState<PluginInfo[]>([]);
  const [cfg, setCfg] = useState<ConfigResp | null>(null);
  const [secrets, setSecrets] = useState<string[]>([]);
  const [keyInput, setKeyInput] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, c, s] = await Promise.all([
      wsCall<PluginInfo[]>('/api/fw/plugins'),
      wsCall<ConfigResp>(`${T}/config`),
      isOwner ? wsCall<Array<{ name: string }>>(`${T}/secrets`) : Promise.resolve([])
    ]);
    setPlugins(p.filter((x) => x.kind === 'research' && x.id !== 'mock'));
    setCfg(c);
    setSecrets(s.map((x) => x.name));
  }, [T, isOwner]);
  useEffect(() => { load().catch((e) => toast(tt('Không tải được nguồn research', 'Could not load research sources'), e.message, 'error')); }, [load, toast]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, '', 'success');
    } catch (e) {
      toast(tt('Không thực hiện được', 'Could not complete the action'), e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };

  if (!cfg) return <section className={card}><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></section>;
  const enabled = cfg.config.research.providers;
  const toggle = (id: string) => {
    const next = enabled.includes(id) ? enabled.filter((x) => x !== id) : [...enabled, id];
    if (!next.length) return toast(tt('Cần ít nhất một nguồn', 'At least one source is required'), tt('Bật một nguồn khác trước khi tắt nguồn này.', 'Turn on another source before turning this one off.'), 'warning');
    return act(
      () => wsCall(`${T}/config`, { method: 'PUT', body: JSON.stringify({ override: { ...cfg.override, research: { providers: next } }, expectedVersion: cfg.version }) }),
      next.includes(id) ? tt('Đã bật nguồn research', 'Research source enabled') : tt('Đã tắt nguồn research', 'Research source disabled')
    );
  };

  return (
    <section className={`${card} space-y-3`}>
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Search className="w-4 h-4 text-rose-500" /> {tt('Nguồn research KOC', 'Creator research sources')}</h2>
      <p className="text-[11px] text-slate-500">{tt('Sau khi bạn trả lời brief, agent tìm KOC từ các nguồn đang bật rồi đưa danh sách để bạn chọn.', 'After you answer the brief, the agent searches the enabled sources and shows you a list to choose from.')}</p>
      <ul className="space-y-2">
        {plugins.map((p) => {
          const on = enabled.includes(p.id);
          const needKey = p.secrets.filter((s) => s.required);
          const hasKey = needKey.every((s) => secrets.includes(`${p.id}.${s.key}`));
          return (
            <li key={p.id} className="rounded-xl border border-slate-100 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <div className="text-xs font-semibold text-slate-800">{p.id === 'internal-list' ? tt('Danh sách KOC của công ty', 'Company creator list') : p.displayName}</div>
                  <div className="text-[11px] text-slate-500">{HINT[p.id] ?? ''}</div>
                </div>
                {isOwner ? (
                  <button className={`${btn} ${on ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`} disabled={busy} onClick={() => toggle(p.id)}>
                    {on ? <><Check className="w-3.5 h-3.5" /> {tt('Đang bật', 'On')}</> : tt('Bật', 'Turn on')}
                  </button>
                ) : (
                  <span className={`text-[11px] font-semibold ${on ? 'text-emerald-700' : 'text-slate-400'}`}>{on ? tt('Đang bật', 'On') : tt('Tắt', 'Turn off')}</span>
                )}
              </div>
              {isOwner && needKey.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span className={hasKey ? 'text-emerald-700' : 'text-amber-700'}>{hasKey ? tt('Đã lưu API key (không hiển thị lại).', 'API key saved (it will not be shown again).') : tt('Chưa có API key.', 'No API key yet.')}</span>
                  <input
                    type="password"
                    autoComplete="off"
                    className="flex-1 min-w-[160px] rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    placeholder={needKey[0].label}
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                  />
                  <button className={`${btn} bg-slate-900 text-white hover:bg-slate-800`} disabled={busy || keyInput.trim().length < 8}
                    onClick={() => act(() => wsCall(`${T}/secrets/${encodeURIComponent(`${p.id}.${needKey[0].key}`)}`, { method: 'PUT', body: JSON.stringify({ value: keyInput.trim() }) }).then(() => setKeyInput('')), tt('Đã lưu API key', 'API key saved'))}>
                    {hasKey ? tt('Đổi key', 'Change key') : tt('Lưu key', 'Save key')}
                  </button>
                  {hasKey && (
                    <button className="text-slate-400 hover:text-rose-600" disabled={busy} onClick={() => confirm(tt('Xóa API key Kalodata của công ty?', 'Delete the company\'s Kalodata API key?')) && act(() => wsCall(`${T}/secrets/${encodeURIComponent(`${p.id}.${needKey[0].key}`)}`, { method: 'DELETE', body: '{}' }), tt('Đã xóa API key', 'API key deleted'))}>{tt('Xóa key', 'Delete key')}</button>
                  )}
                </div>
              )}
              {on && !hasKey && needKey.length > 0 && <p className="text-[11px] text-amber-700">{tt('Đang bật nhưng chưa có key: research sẽ bỏ qua Kalodata và báo lỗi cấu hình.', 'Enabled but no key yet: research will skip Kalodata and report a configuration error.')}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
