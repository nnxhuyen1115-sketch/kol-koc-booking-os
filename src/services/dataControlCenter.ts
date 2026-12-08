export type ControlCenterHealth = 'healthy' | 'attention' | 'empty';

interface CreatorState {
  kalodataSyncStatus?: string;
}

interface ImportState {
  totalRows: number;
  errorRows: number;
  status: string;
}

export interface DataControlInput {
  creators: CreatorState[];
  imports: ImportState[];
  sheetConnected: boolean;
  gmailConnected: boolean;
}

export interface DataControlSummary {
  totalCreators: number;
  syncedCreators: number;
  needsReview: number;
  importedRows: number;
  importErrors: number;
  healthySources: number;
  totalSources: number;
  health: ControlCenterHealth;
}

const KALODATA_REVIEW_STATES = new Set(['error', 'not_found', 'ambiguous', 'pending', 'unresolved', 'resolving', 'syncing']);

export const buildDataControlSummary = ({ creators, imports, sheetConnected, gmailConnected }: DataControlInput): DataControlSummary => {
  const syncedCreators = creators.filter((creator) => creator.kalodataSyncStatus === 'synced').length;
  const needsReview = creators.filter((creator) => !creator.kalodataSyncStatus || KALODATA_REVIEW_STATES.has(creator.kalodataSyncStatus)).length;
  const importedRows = imports.reduce((total, item) => total + Math.max(0, Number(item.totalRows) || 0), 0);
  const importErrors = imports.reduce((total, item) => total + Math.max(0, Number(item.errorRows) || 0), 0);
  const excelReady = imports.length > 0;
  const kalodataReady = creators.length > 0 && syncedCreators === creators.length;
  const healthySources = [sheetConnected, excelReady, kalodataReady, gmailConnected].filter(Boolean).length;
  const totalSources = 4;

  return {
    totalCreators: creators.length,
    syncedCreators,
    needsReview,
    importedRows,
    importErrors,
    healthySources,
    totalSources,
    health: healthySources === totalSources && importErrors === 0 ? 'healthy' : healthySources === 0 ? 'empty' : 'attention'
  };
};
