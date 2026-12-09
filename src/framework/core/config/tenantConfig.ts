/**
 * Cấu hình riêng của từng tenant. Kênh là chuỗi tự do (không phải union cố định) để plugin kênh mới
 * dùng được mà không phải sửa core. Mọi config được validate trước khi lưu và khi đọc ra.
 */

export interface ChannelRateLimit {
  perHour: number;
  perDay: number;
  /** Delay ngẫu nhiên giữa 2 tin (giây). */
  minDelaySec: number;
  maxDelaySec: number;
  batchSize: number;
  /** Nghỉ dài sau mỗi lô batchSize tin (giây); không đặt thì 900 giây. */
  batchPauseSec?: number;
}

export type BriefQuestionKind = 'ageRange' | 'money' | 'gmv' | 'days' | 'text' | 'collaboration';

/** Trường tiêu chí chuẩn mà câu trả lời được ánh xạ vào; không có = câu hỏi tự do, lưu vào criteria.extra. */
export const BRIEF_FIELDS = ['ageRange', 'gmvMin', 'gmvWindowDays', 'category', 'budgetPerKolMax', 'collaborationTypes'] as const;
export type BriefField = (typeof BRIEF_FIELDS)[number];

export interface BriefQuestionConfig {
  id: string;
  label: string;
  kind: BriefQuestionKind;
  required: boolean;
  placeholder?: string;
  field?: BriefField;
}

export type MessageKind = 'invitation' | 'followup';

/**
 * Mẫu tin theo kênh / loại campaign / ngôn ngữ. '*' = áp dụng cho mọi giá trị.
 * Biến dùng được trong nội dung: {name} {sender} {campaign} {product} {collab} {gmv}.
 */
export interface MessageTemplateConfig {
  id: string;
  kind: MessageKind;
  channel: string;
  campaignType: string;
  language: string;
  subject?: string;
  variants: string[];
}

export interface SeasonalEventConfig {
  key: string;
  name: string;
  month: number;
  day: number;
  goal: string;
  targetConfirmed: number;
  leadDays: number;
  /** Loại campaign để chọn CampaignTemplate/mẫu tin. */
  campaignType?: string;
}

export interface TenantConfig {
  dropRate: { min: number; max: number };
  briefQuestions: BriefQuestionConfig[];
  defaultBudgetPerKolVnd: number | null;
  messageTemplates: MessageTemplateConfig[];
  rateLimits: Record<string, ChannelRateLimit>;
  followUp: { maxCount: number; intervalDays: number };
  channels: { priority: string[]; fallback: boolean };
  seasonalCalendar: SeasonalEventConfig[];
  maxResearchRounds: number;
  trialSize: number;
  /** Approver duyệt danh sách xong thì agent tự gửi (theo lịch + rate limit), không cần bấm "Chạy". */
  autoStartOnApproval: boolean;
  minSampleForLearnedDropRate: number;
  /** Đàm phán giá tự động — ngoài phạm vi, mặc định tắt. */
  negotiation: { enabled: boolean };
  language: string;
  /** Plugin research tenant dùng (id trong registry), gọi theo thứ tự rồi gộp kết quả. */
  research: { providers: string[] };
  /** Plugin LLM; null = chỉ dùng luật cố định. */
  llm: { provider: string | null };
}

export const DEFAULT_BRIEF_QUESTIONS: BriefQuestionConfig[] = [
  { id: 'ageRange', label: 'Độ tuổi KOL/KOC', kind: 'ageRange', required: true, placeholder: 'vd: 18-30', field: 'ageRange' },
  { id: 'gmvMin', label: 'GMV tối thiểu', kind: 'gmv', required: true, placeholder: 'vd: 100tr', field: 'gmvMin' },
  { id: 'gmvWindowDays', label: 'GMV tính trong bao nhiêu ngày gần nhất', kind: 'days', required: true, placeholder: 'vd: 30', field: 'gmvWindowDays' },
  { id: 'category', label: 'Ngành hàng', kind: 'text', required: true, placeholder: 'vd: Balo du lịch', field: 'category' },
  { id: 'budgetPerKolMax', label: 'Ngân sách tối đa mỗi người', kind: 'money', required: true, placeholder: 'vd: 3tr', field: 'budgetPerKolMax' },
  { id: 'collaborationTypes', label: 'Hình thức hợp tác (có phí / hoa hồng / gửi sản phẩm)', kind: 'collaboration', required: true, placeholder: 'vd: hoa hồng, gửi sản phẩm', field: 'collaborationTypes' }
];

export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplateConfig[] = [
  {
    id: 'default-invite-vi',
    kind: 'invitation',
    channel: '*',
    campaignType: '*',
    language: 'vi',
    subject: '[Hợp tác] {campaign} – mời {name}',
    variants: [
      'Chào {name}! Mình là {sender}. Bên mình rất thích cách bạn làm nội dung. Bên mình đang chạy campaign "{campaign}" cho {product}, hình thức {collab}. Bạn có hứng thú trao đổi thêm không ạ?',
      'Hi {name}! Mình là {sender}. Kênh của bạn có tệp người xem rất hợp với {product}. Bên mình đang chạy "{campaign}", hình thức {collab}. Nếu bạn quan tâm, cho mình xin báo giá hoặc lịch trống nhé!',
      'Xin chào {name}! Mình là {sender}, đang tìm đối tác cho campaign "{campaign}" ({product}, {collab}). Bạn phản hồi giúp mình nếu muốn nhận thông tin chi tiết nha.'
    ]
  },
  {
    id: 'default-followup-vi',
    kind: 'followup',
    channel: '*',
    campaignType: '*',
    language: 'vi',
    variants: [
      'Chào {name}, mình nhắn lại về lời mời hợp tác "{campaign}" hôm trước. Bạn xem giúp mình khi rảnh nhé!',
      '{name} ơi, không biết bạn đã xem tin của mình về campaign "{campaign}" chưa ạ? Mình vẫn rất mong được hợp tác.',
      'Hi {name}, mình follow-up lời mời campaign "{campaign}". Nếu chưa tiện thì bạn báo mình một tiếng nha.'
    ]
  }
];

export const DEFAULT_SEASONAL_CALENDAR: SeasonalEventConfig[] = [
  { key: 'tet', name: 'Tết Nguyên Đán', month: 1, day: 20, goal: 'Phủ video quà Tết, du lịch Tết', targetConfirmed: 30, leadDays: 40, campaignType: 'seasonal' },
  { key: '3-3', name: 'Sale 3.3', month: 3, day: 3, goal: 'Đẩy GMV ngày đôi 3.3', targetConfirmed: 15, leadDays: 25, campaignType: 'double-day' },
  { key: '4-4', name: 'Sale 4.4', month: 4, day: 4, goal: 'Đẩy GMV ngày đôi 4.4', targetConfirmed: 15, leadDays: 25, campaignType: 'double-day' },
  { key: 'summer', name: 'Mùa du lịch hè', month: 6, day: 1, goal: 'Nội dung mùa du lịch hè', targetConfirmed: 30, leadDays: 35, campaignType: 'seasonal' },
  { key: '6-6', name: 'Sale giữa năm 6.6', month: 6, day: 6, goal: 'Đẩy GMV sale giữa năm', targetConfirmed: 20, leadDays: 25, campaignType: 'double-day' },
  { key: '7-7', name: 'Sale 7.7', month: 7, day: 7, goal: 'Đẩy GMV ngày đôi 7.7', targetConfirmed: 15, leadDays: 25, campaignType: 'double-day' },
  { key: '8-8', name: 'Sale 8.8', month: 8, day: 8, goal: 'Đẩy GMV ngày đôi 8.8', targetConfirmed: 15, leadDays: 25, campaignType: 'double-day' },
  { key: '9-9', name: 'Sale 9.9', month: 9, day: 9, goal: 'Đẩy GMV ngày đôi 9.9', targetConfirmed: 20, leadDays: 25, campaignType: 'double-day' },
  { key: '10-10', name: 'Sale 10.10', month: 10, day: 10, goal: 'Đẩy GMV ngày đôi 10.10', targetConfirmed: 20, leadDays: 25, campaignType: 'double-day' },
  { key: '11-11', name: 'Siêu sale 11.11', month: 11, day: 11, goal: 'Đợt sale lớn nhất năm', targetConfirmed: 35, leadDays: 30, campaignType: 'double-day' },
  { key: '12-12', name: 'Sale 12.12 & Noel', month: 12, day: 12, goal: 'Sale cuối năm, quà Noel', targetConfirmed: 25, leadDays: 30, campaignType: 'double-day' }
];

export const DEFAULT_TENANT_CONFIG: TenantConfig = {
  dropRate: { min: 0.7, max: 0.8 },
  briefQuestions: DEFAULT_BRIEF_QUESTIONS,
  defaultBudgetPerKolVnd: null,
  messageTemplates: DEFAULT_MESSAGE_TEMPLATES,
  rateLimits: {
    zalo: { perHour: 10, perDay: 40, minDelaySec: 60, maxDelaySec: 180, batchSize: 5 },
    tiktok: { perHour: 8, perDay: 30, minDelaySec: 90, maxDelaySec: 240, batchSize: 5 },
    gmail: { perHour: 30, perDay: 150, minDelaySec: 20, maxDelaySec: 60, batchSize: 10 }
  },
  followUp: { maxCount: 2, intervalDays: 2 },
  channels: { priority: ['zalo', 'gmail', 'tiktok'], fallback: true },
  seasonalCalendar: DEFAULT_SEASONAL_CALENDAR,
  maxResearchRounds: 3,
  trialSize: 15,
  autoStartOnApproval: true,
  minSampleForLearnedDropRate: 30,
  negotiation: { enabled: false },
  language: 'vi',
  // Mặc định dùng danh sách KOC công ty tự nhập (không cần API key); Kalodata là tùy chọn.
  research: { providers: ['internal-list'] },
  llm: { provider: null }
};

/** Phần tenant ghi đè: mọi khóa đều tùy chọn; mảng thay thế nguyên khối, object gộp nông theo khóa. */
export type TenantConfigOverride = {
  [K in keyof TenantConfig]?: TenantConfig[K] extends unknown[] ? TenantConfig[K] : TenantConfig[K] extends object ? Partial<TenantConfig[K]> : TenantConfig[K];
};

export type ConfigResult = { ok: true; config: TenantConfig } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min = 0) => Number.isInteger(v) && (v as number) >= min;
const isStr = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const KINDS: BriefQuestionKind[] = ['ageRange', 'money', 'gmv', 'days', 'text', 'collaboration'];
const KNOWN_KEYS = new Set(Object.keys(DEFAULT_TENANT_CONFIG));

/** Gộp override của tenant vào mặc định framework. */
export const mergeTenantConfig = (override: TenantConfigOverride = {}, base: TenantConfig = DEFAULT_TENANT_CONFIG): TenantConfig => {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    const cur = (base as unknown as Record<string, unknown>)[k];
    out[k] = isObj(v) && isObj(cur) ? { ...cur, ...v } : v;
  }
  return out as unknown as TenantConfig;
};

/** Kiểm tra một config đầy đủ; trả về danh sách lỗi tiếng Việt kèm đường dẫn trường. */
/** Kiểm tra một danh sách câu hỏi brief (dùng cho config tenant và CampaignTemplate). */
export const validateBriefQuestions = (list: unknown, path: string, allowEmpty = false): string[] => {
  const errors: string[] = [];
  if (!Array.isArray(list) || (!allowEmpty && list.length === 0)) return [`${path}: cần ${allowEmpty ? 'một mảng' : 'ít nhất 1 câu hỏi'}`];
  const ids = new Set<string>();
  const fields = new Set<string>();
  (list as BriefQuestionConfig[]).forEach((q, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(q) || !isStr(q.id) || !ID_RE.test(q.id)) return errors.push(`${p}: id không hợp lệ`);
    if (ids.has(q.id)) errors.push(`${p}: trùng id "${q.id}"`);
    ids.add(q.id);
    if (!isStr(q.label)) errors.push(`${p}: thiếu label`);
    if (!KINDS.includes(q.kind)) errors.push(`${p}: kind phải thuộc ${KINDS.join(', ')}`);
    if (typeof q.required !== 'boolean') errors.push(`${p}: required phải là true/false`);
    if (q.field !== undefined) {
      if (!(BRIEF_FIELDS as readonly string[]).includes(q.field)) errors.push(`${p}: field phải thuộc ${BRIEF_FIELDS.join(', ')}`);
      else if (fields.has(q.field)) errors.push(`${p}: field "${q.field}" đã được câu khác dùng`);
      fields.add(q.field);
    }
  });
  return errors;
};

export const validateTenantConfig = (cfg: unknown): string[] => {
  const errors: string[] = [];
  const err = (path: string, msg: string) => errors.push(`${path}: ${msg}`);
  if (!isObj(cfg)) return ['config: phải là object'];
  const c = cfg as unknown as TenantConfig;
  for (const k of Object.keys(cfg)) if (!KNOWN_KEYS.has(k)) err(k, 'khóa không được hỗ trợ');

  const dr = c.dropRate;
  if (!isObj(dr) || typeof dr.min !== 'number' || typeof dr.max !== 'number' || dr.min < 0 || dr.max >= 1 || dr.min > dr.max) {
    err('dropRate', 'cần 0 ≤ min ≤ max < 1');
  }

  errors.push(...validateBriefQuestions(c.briefQuestions, 'briefQuestions'));

  if (c.defaultBudgetPerKolVnd !== null && !isInt(c.defaultBudgetPerKolVnd, 0)) err('defaultBudgetPerKolVnd', 'phải là số nguyên ≥ 0 hoặc null');

  if (!Array.isArray(c.messageTemplates)) err('messageTemplates', 'phải là mảng');
  else {
    const ids = new Set<string>();
    c.messageTemplates.forEach((t, i) => {
      const p = `messageTemplates[${i}]`;
      if (!isObj(t) || !isStr(t.id)) return err(p, 'thiếu id');
      if (ids.has(t.id)) err(p, `trùng id "${t.id}"`);
      ids.add(t.id);
      if (t.kind !== 'invitation' && t.kind !== 'followup') err(p, 'kind phải là invitation hoặc followup');
      if (!isStr(t.channel) || !isStr(t.campaignType) || !isStr(t.language)) err(p, 'cần channel, campaignType, language (dùng "*" cho mọi giá trị)');
      if (!Array.isArray(t.variants) || t.variants.length === 0 || !t.variants.every(isStr)) err(p, 'cần ít nhất 1 biến thể nội dung');
    });
    for (const kind of ['invitation', 'followup'] as const) {
      if (!c.messageTemplates.some((t) => isObj(t) && t.kind === kind && t.channel === '*' && t.campaignType === '*')) {
        err('messageTemplates', `cần một mẫu ${kind} mặc định (channel "*", campaignType "*") để không kênh nào thiếu mẫu`);
      }
    }
  }

  if (!isObj(c.rateLimits)) err('rateLimits', 'phải là object theo kênh');
  else {
    for (const [ch, r] of Object.entries(c.rateLimits)) {
      const p = `rateLimits.${ch}`;
      if (!isObj(r) || !isInt(r.perHour, 1) || !isInt(r.perDay, 1) || r.perDay < r.perHour) err(p, 'cần perHour ≥ 1 và perDay ≥ perHour');
      else if (!isInt(r.minDelaySec, 0) || !isInt(r.maxDelaySec, 0) || r.minDelaySec > r.maxDelaySec) err(p, 'cần 0 ≤ minDelaySec ≤ maxDelaySec');
      else if (!isInt(r.batchSize, 1)) err(p, 'batchSize phải ≥ 1');
      else if (r.batchPauseSec !== undefined && !isInt(r.batchPauseSec, 0)) err(p, 'batchPauseSec phải ≥ 0');
    }
  }

  if (!isObj(c.followUp) || !isInt(c.followUp.maxCount, 0) || !isInt(c.followUp.intervalDays, 1)) err('followUp', 'cần maxCount ≥ 0, intervalDays ≥ 1');

  if (!isObj(c.channels) || !Array.isArray(c.channels.priority) || c.channels.priority.length === 0) err('channels.priority', 'cần ít nhất 1 kênh');
  else {
    if (new Set(c.channels.priority).size !== c.channels.priority.length) err('channels.priority', 'có kênh trùng');
    for (const ch of c.channels.priority) if (isObj(c.rateLimits) && !c.rateLimits[ch]) err('channels.priority', `kênh "${ch}" chưa có rateLimits`);
    if (typeof c.channels.fallback !== 'boolean') err('channels.fallback', 'phải là true/false');
  }

  if (!Array.isArray(c.seasonalCalendar)) err('seasonalCalendar', 'phải là mảng');
  else {
    c.seasonalCalendar.forEach((e, i) => {
      const p = `seasonalCalendar[${i}]`;
      if (!isObj(e) || !isStr(e.key) || !isStr(e.name)) return err(p, 'cần key và name');
      if (!isInt(e.month, 1) || e.month > 12 || !isInt(e.day, 1) || e.day > 31) err(p, 'ngày/tháng không hợp lệ');
      if (!isInt(e.targetConfirmed, 1) || !isInt(e.leadDays, 1)) err(p, 'targetConfirmed và leadDays phải ≥ 1');
    });
  }

  if (!isInt(c.maxResearchRounds, 1) || c.maxResearchRounds > 20) err('maxResearchRounds', 'phải trong 1–20');
  if (!isInt(c.trialSize, 1)) err('trialSize', 'phải ≥ 1');
  if (typeof c.autoStartOnApproval !== 'boolean') err('autoStartOnApproval', 'phải là true/false');
  if (!isInt(c.minSampleForLearnedDropRate, 1)) err('minSampleForLearnedDropRate', 'phải ≥ 1');
  if (!isObj(c.negotiation) || typeof c.negotiation.enabled !== 'boolean') err('negotiation.enabled', 'phải là true/false');
  if (!isStr(c.language)) err('language', 'không được trống');
  if (!isObj(c.research) || !Array.isArray(c.research.providers) || c.research.providers.length === 0 || !c.research.providers.every(isStr)) {
    err('research.providers', 'cần ít nhất 1 plugin research');
  } else if (new Set(c.research.providers).size !== c.research.providers.length) err('research.providers', 'có plugin trùng');
  if (!isObj(c.llm) || (c.llm.provider !== null && !isStr(c.llm.provider))) err('llm.provider', 'phải là id plugin hoặc null');
  return errors;
};

/** Gộp + validate. Dùng ở mọi chỗ đọc config, nên config hỏng không lọt vào engine. */
export const resolveTenantConfig = (override: unknown = {}): ConfigResult => {
  if (!isObj(override)) return { ok: false, errors: ['config: phải là object'] };
  const config = mergeTenantConfig(override as TenantConfigOverride);
  const errors = validateTenantConfig(config);
  return errors.length ? { ok: false, errors } : { ok: true, config };
};
