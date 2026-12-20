import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

import type { Campaign } from '../../framework/core/campaign/model';
import type { BriefQuestionConfig } from '../../framework/core/config/tenantConfig';
import { BriefChat } from './BriefChat';
import { tt } from '../../i18n';
import { HttpError, call, post, secondary, card, Run, SOURCE_VI } from './shared';

export const BriefForm: React.FC<{ T: string; U: string; campaign: Campaign; hasBrief: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ T, U, campaign, hasBrief, canWrite, busy, run }) => {
  const sources = useResearchSources(T);
  const [data, setData] = useState<{ questions: BriefQuestionConfig[]; prefill: Record<string, string> } | null | 'error'>(null);
  const load = useCallback(() => {
    setData(null);
    call<{ questions: BriefQuestionConfig[]; prefill: Record<string, string> }>(`${U}/brief-questions`).then(setData).catch(() => setData('error'));
  }, [U]);
  useEffect(load, [load]);
  if (data === 'error') return (
    <div role="alert" className={`${card} space-y-2 text-sm text-red-800 bg-red-50 border-red-200`}>
      <p>{tt('Chưa tải được câu hỏi brief.', 'Could not load the brief questions.')}</p>
      <button className={secondary} onClick={load}>{tt('Thử lại', 'Try again')}</button>
    </div>
  );
  if (!data) return <div className={card}><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>;
  const save = (answers: Record<string, string>) =>
    run('brief', () => call(`${U}/brief`, { method: 'PUT', body: JSON.stringify({ answers }) }), tt('Đã lưu brief', 'Brief saved')).then(() => null).catch((e: HttpError) => (e.errors as Record<string, string>) ?? null);
  const sourcesText = sources === null ? '…' : sources.length ? sources.join(', ') : tt('chưa bật nguồn nào', 'no source enabled');
  return (
    <BriefChat
      questions={data.questions}
      prefill={data.prefill ?? {}}
      ctx={{ category: campaign.product?.category, budgetPerKolVnd: campaign.direction?.budgetPerKolVnd, productName: campaign.product?.name }}
      canWrite={canWrite}
      hasBrief={hasBrief}
      busy={busy}
      sourcesText={sourcesText}
      onSave={save}
      onSaveAndSearch={async (answers) => {
        const errs = await save(answers);
        if (!errs) await run('research', () => post(`${U}/research`), tt('Đã tìm xong KOC — chọn người ở danh sách bên dưới', 'Creator search done — choose people in the list below'));
        return errs;
      }}
      onSearch={() => { run('research', () => post(`${U}/research`), tt('Research xong', 'Research done')); }}
    />
  );
};

export const useResearchSources = (T: string) => {
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    call<{ config: { research: { providers: string[] } } }>(`${T}/config`)
      .then((c) => setNames(c.config.research.providers.map((p) => SOURCE_VI[p] ?? p)))
      .catch(() => setNames([]));
  }, [T]);
  return names;
};
