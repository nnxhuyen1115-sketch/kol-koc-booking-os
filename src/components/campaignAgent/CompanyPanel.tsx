import React from 'react';
import { ResearchSourcesPanel } from './ResearchSourcesPanel';
import { CreatorListPanel } from './CreatorListPanel';
import type { Toast } from './shared';
import { tt } from '../../i18n';

/** Công ty tự quản lý: nguồn research và danh sách KOC của mình. Thành viên và vai trò nằm ở Cài đặt. */
export const CompanyPanel: React.FC<{ T: string; isOwner: boolean; canWrite: boolean; toast: Toast }> = ({ T, isOwner, canWrite, toast }) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
    <ResearchSourcesPanel T={T} isOwner={isOwner} toast={toast} />
    <CreatorListPanel T={T} canWrite={canWrite} isOwner={isOwner} toast={toast} />
    <p className="text-[11px] text-slate-400 lg:col-span-2">{tt('Mời thành viên và đổi vai trò ở Cài đặt → Thành viên.', 'Invite members and change roles under Settings → Members.')}</p>
  </div>
);
