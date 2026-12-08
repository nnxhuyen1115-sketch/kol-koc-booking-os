export interface ProductColorStyle {
  key: string;
  name: string;
  bg: string;
  text: string;
  border: string;
  dot: string;
  ring: string;
  hexBg: string;
  hexText: string;
  hexBorder: string;
  hexDot: string;
  variantSuffix?: string;
}

export interface ProductRegistryItem {
  productId: string;
  name: string;
  normalizedKey: string;
  colorKey: string;
  workspaceId: string;
  updatedAt: string;
}

// Explicit, reviewed aliases only. Raw imported names are retained for display;
// aliases affect canonical identity so known spreadsheet typos do not split one product.
const PRODUCT_NAME_ALIASES: Record<string, string> = {
  'balo startgo senda': 'balo stargo senda'
};

// Use one reviewed display name for every spelling that maps to a canonical
// product. This prevents reports from splitting "Stargo" and "Startgo".
const CANONICAL_PRODUCT_NAMES: Record<string, string> = {
  'balo du lịch stargo gardis': 'Balo du lịch Stargo Gardis',
  'balo stargo senda': 'Balo Stargo Senda',
  'balo đa năng stargo paron 15.6 inch': 'Balo Đa Năng Stargo Paron 15.6 inch'
};

/**
 * Requirement 4: Pure deterministic normalization function:
 * - trim whitespace
 * - lowercase compare
 * - Unicode normalize (NFC)
 * - remove duplicate spaces
 * - remove invisible zero-width and non-breaking characters
 * - NO deletion of distinguishing product models (e.g. Senda vs Gardis vs Paron are separate)
 */
export function normalizeProductName(name?: string | null): string {
  if (!name || typeof name !== 'string') return '';
  const normalized = name
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return PRODUCT_NAME_ALIASES[normalized] || normalized;
}

export function getCanonicalProductName(name?: string | null): string {
  const normalized = normalizeProductName(name);
  return CANONICAL_PRODUCT_NAMES[normalized] || String(name || '').trim();
}

/** Imported placeholder values are not product assignments. */
export function hasAssignedProduct(name?: string | null): boolean {
  const normalized = normalizeProductName(name);
  return Boolean(normalized) && normalized !== 'sản phẩm booking - huyền';
}

/** A stable internal ID for imported products. It deliberately preserves model
 * differences: only equal normalized names receive the same ID. */
export function productIdFromName(name?: string | null): string {
  const normalized = normalizeProductName(name);
  const slug = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `product-${slug || 'unknown'}`;
}

/**
 * Requirement 6: 16 Distinct Pastel Color Palette
 * High contrast, pastel backgrounds, clear border and vivid dots as specified.
 */
export const PALETTE_CONFIG: Record<string, ProductColorStyle> = {
  rose: {
    key: 'rose',
    name: 'Rose',
    bg: 'bg-[#FFF1F4]',
    text: 'text-[#BE123C]',
    border: 'border-[#FECDD3]',
    dot: 'bg-[#E11D48]',
    ring: 'ring-[#FECDD3]',
    hexBg: '#FFF1F4',
    hexText: '#BE123C',
    hexBorder: '#FECDD3',
    hexDot: '#E11D48'
  },
  lavender: {
    key: 'lavender',
    name: 'Lavender',
    bg: 'bg-[#F5F3FF]',
    text: 'text-[#6D28D9]',
    border: 'border-[#DDD6FE]',
    dot: 'bg-[#7C3AED]',
    ring: 'ring-[#DDD6FE]',
    hexBg: '#F5F3FF',
    hexText: '#6D28D9',
    hexBorder: '#DDD6FE',
    hexDot: '#7C3AED'
  },
  sky: {
    key: 'sky',
    name: 'Sky Blue',
    bg: 'bg-[#F0F9FF]',
    text: 'text-[#0369A1]',
    border: 'border-[#BAE6FD]',
    dot: 'bg-[#0284C7]',
    ring: 'ring-[#BAE6FD]',
    hexBg: '#F0F9FF',
    hexText: '#0369A1',
    hexBorder: '#BAE6FD',
    hexDot: '#0284C7'
  },
  mint: {
    key: 'mint',
    name: 'Mint',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#047857]',
    border: 'border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
    ring: 'ring-[#A7F3D0]',
    hexBg: '#ECFDF5',
    hexText: '#047857',
    hexBorder: '#A7F3D0',
    hexDot: '#10B981'
  },
  amber: {
    key: 'amber',
    name: 'Amber',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    border: 'border-[#FDE68A]',
    dot: 'bg-[#D97706]',
    ring: 'ring-[#FDE68A]',
    hexBg: '#FFFBEB',
    hexText: '#B45309',
    hexBorder: '#FDE68A',
    hexDot: '#D97706'
  },
  blue: {
    key: 'blue',
    name: 'Blue',
    bg: 'bg-[#EFF6FF]',
    text: 'text-[#1D4ED8]',
    border: 'border-[#BFDBFE]',
    dot: 'bg-[#2563EB]',
    ring: 'ring-[#BFDBFE]',
    hexBg: '#EFF6FF',
    hexText: '#1D4ED8',
    hexBorder: '#BFDBFE',
    hexDot: '#2563EB'
  },
  teal: {
    key: 'teal',
    name: 'Teal',
    bg: 'bg-[#F0FDFA]',
    text: 'text-[#0F766E]',
    border: 'border-[#99F6E4]',
    dot: 'bg-[#0D9488]',
    ring: 'ring-[#99F6E4]',
    hexBg: '#F0FDFA',
    hexText: '#0F766E',
    hexBorder: '#99F6E4',
    hexDot: '#0D9488'
  },
  cyan: {
    key: 'cyan',
    name: 'Cyan',
    bg: 'bg-[#ECFEFF]',
    text: 'text-[#0E7490]',
    border: 'border-[#A5F3FC]',
    dot: 'bg-[#06B6D4]',
    ring: 'ring-[#A5F3FC]',
    hexBg: '#ECFEFF',
    hexText: '#0E7490',
    hexBorder: '#A5F3FC',
    hexDot: '#06B6D4'
  },
  purple: {
    key: 'purple',
    name: 'Purple',
    bg: 'bg-[#FAF5FF]',
    text: 'text-[#7E22CE]',
    border: 'border-[#E9D5FF]',
    dot: 'bg-[#9333EA]',
    ring: 'ring-[#E9D5FF]',
    hexBg: '#FAF5FF',
    hexText: '#7E22CE',
    hexBorder: '#E9D5FF',
    hexDot: '#9333EA'
  },
  pink: {
    key: 'pink',
    name: 'Pink',
    bg: 'bg-[#FDF2F8]',
    text: 'text-[#BE185D]',
    border: 'border-[#FBCFE8]',
    dot: 'bg-[#DB2777]',
    ring: 'ring-[#FBCFE8]',
    hexBg: '#FDF2F8',
    hexText: '#BE185D',
    hexBorder: '#FBCFE8',
    hexDot: '#DB2777'
  },
  fuchsia: {
    key: 'fuchsia',
    name: 'Fuchsia',
    bg: 'bg-[#FDF4FF]',
    text: 'text-[#A21CAF]',
    border: 'border-[#F5D0FE]',
    dot: 'bg-[#C026D3]',
    ring: 'ring-[#F5D0FE]',
    hexBg: '#FDF4FF',
    hexText: '#A21CAF',
    hexBorder: '#F5D0FE',
    hexDot: '#C026D3'
  },
  indigo: {
    key: 'indigo',
    name: 'Indigo',
    bg: 'bg-[#EEF2FF]',
    text: 'text-[#4338CA]',
    border: 'border-[#C7D2FE]',
    dot: 'bg-[#4F46E5]',
    ring: 'ring-[#C7D2FE]',
    hexBg: '#EEF2FF',
    hexText: '#4338CA',
    hexBorder: '#C7D2FE',
    hexDot: '#4F46E5'
  },
  green: {
    key: 'green',
    name: 'Green',
    bg: 'bg-[#F0FDF4]',
    text: 'text-[#15803D]',
    border: 'border-[#BBF7D0]',
    dot: 'bg-[#16A34A]',
    ring: 'ring-[#BBF7D0]',
    hexBg: '#F0FDF4',
    hexText: '#15803D',
    hexBorder: '#BBF7D0',
    hexDot: '#16A34A'
  },
  lime: {
    key: 'lime',
    name: 'Lime',
    bg: 'bg-[#F7FEE7]',
    text: 'text-[#4D7C0F]',
    border: 'border-[#D9F99D]',
    dot: 'bg-[#65A30D]',
    ring: 'ring-[#D9F99D]',
    hexBg: '#F7FEE7',
    hexText: '#4D7C0F',
    hexBorder: '#D9F99D',
    hexDot: '#65A30D'
  },
  orange: {
    key: 'orange',
    name: 'Orange',
    bg: 'bg-[#FFF7ED]',
    text: 'text-[#C2410C]',
    border: 'border-[#FED7AA]',
    dot: 'bg-[#EA580C]',
    ring: 'ring-[#FED7AA]',
    hexBg: '#FFF7ED',
    hexText: '#C2410C',
    hexBorder: '#FED7AA',
    hexDot: '#EA580C'
  },
  peach: {
    key: 'peach',
    name: 'Peach',
    bg: 'bg-[#FFF5F5]',
    text: 'text-[#C53030]',
    border: 'border-[#FED7D7]',
    dot: 'bg-[#E53E3E]',
    ring: 'ring-[#FED7D7]',
    hexBg: '#FFF5F5',
    hexText: '#C53030',
    hexBorder: '#FED7D7',
    hexDot: '#E53E3E'
  }
};

export const COLOR_KEYS_ORDER = [
  'rose',
  'lavender',
  'sky',
  'mint',
  'amber',
  'blue',
  'teal',
  'cyan',
  'purple',
  'pink',
  'fuchsia',
  'indigo',
  'green',
  'lime',
  'orange',
  'peach'
];

/**
 * Requirement 3: Workspace-based Persistent Product Color Registry
 */
const STORAGE_KEY = 'kol_product_color_registry_v3';

// In-memory workspace color registry
type RegistryMap = Record<string, Record<string, ProductRegistryItem>>;
let inMemoryRegistry: RegistryMap | null = null;

function loadRegistry(): RegistryMap {
  if (inMemoryRegistry) return inMemoryRegistry;
  inMemoryRegistry = {};

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed === 'object' && parsed !== null) {
          inMemoryRegistry = parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse color registry from localStorage:', e);
    }
  }

  return inMemoryRegistry!;
}

function saveRegistry(reg: RegistryMap) {
  inMemoryRegistry = reg;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reg));
    } catch (e) {
      console.warn('Failed to persist color registry to localStorage:', e);
    }
  }
}

/**
 * Get distinct canonical key preference for common baseline products
 */
function getPreferredCanonicalKey(normName: string): string | null {
  if (normName.includes('gardis')) return 'rose';
  if (normName.includes('senda')) return 'lavender';
  if (normName.includes('paron')) return 'sky';
  if (normName.includes('horizon')) return 'amber';
  if (normName.includes('modpack') || normName.includes('túi')) return 'mint';
  if (normName.includes('serum') || normName.includes('b5')) return 'teal';
  return null;
}

/**
 * Requirement 5:
 * Assigns an UNUSED color in the given workspace.
 * If all 16 are used, picks the least used with a variant suffix.
 */
function assignUnusedColorKey(
  workspaceId: string,
  normKey: string,
  preferredColor?: string | null
): string {
  const reg = loadRegistry();
  const wsMap = reg[workspaceId] || {};
  const usedKeys = new Set<string>();
  const usageCount: Record<string, number> = {};

  COLOR_KEYS_ORDER.forEach((k) => {
    usageCount[k] = 0;
  });

  Object.values(wsMap).forEach((item) => {
    if (item.normalizedKey !== normKey) {
      usedKeys.add(item.colorKey);
      const baseKey = item.colorKey.split('-')[0];
      if (usageCount[baseKey] !== undefined) {
        usageCount[baseKey]++;
      }
    }
  });

  // 1. If preferred canonical color is still unused in workspace, assign it!
  const preferred = preferredColor || getPreferredCanonicalKey(normKey);
  if (preferred && PALETTE_CONFIG[preferred] && !usedKeys.has(preferred)) {
    return preferred;
  }

  // 2. Pick the first unused color from the 16 palette keys
  for (const k of COLOR_KEYS_ORDER) {
    if (!usedKeys.has(k)) {
      return k;
    }
  }

  // 3. Overflow fallback: if workspace has > 16 products, pick least used with variant suffix
  let leastKey = COLOR_KEYS_ORDER[0];
  let minUse = Infinity;
  for (const k of COLOR_KEYS_ORDER) {
    if (usageCount[k] < minUse) {
      minUse = usageCount[k];
      leastKey = k;
    }
  }

  return `${leastKey}-${minUse + 1}`;
}

/**
 * Requirement 3 & 7:
 * Find or register a product color in the workspace registry.
 */
export function getOrRegisterProductColor(
  name: string,
  productId?: string,
  workspaceId: string = 'travel-gear',
  explicitColorKey?: string
): { productId: string; colorKey: string; style: ProductColorStyle } {
  const normKey = normalizeProductName(name);
  if (!normKey) {
    return {
      productId: productId || 'prod_default',
      colorKey: 'rose',
      style: PALETTE_CONFIG.rose
    };
  }

  const reg = loadRegistry();
  if (!reg[workspaceId]) {
    reg[workspaceId] = {};
  }
  const wsMap = reg[workspaceId];

  // 1. Check if already exists in workspace registry
  const existing: ProductRegistryItem | undefined = wsMap[normKey];

  if (existing) {
    const style = getColorStyle(existing.colorKey);
    return { productId: existing.productId, colorKey: existing.colorKey, style };
  }

  // 2. New Product! Assign an unused color
  const assignedKey = explicitColorKey && PALETTE_CONFIG[explicitColorKey]
    ? explicitColorKey
    : assignUnusedColorKey(workspaceId, normKey);

  // Do not use a caller-provided fallback ID here. Sheet imports can supply one
  // context ID for every row (for example, `p-1`), which would merge unrelated
  // products. Product identity comes only from the normalized product name.
  const resolvedId = productIdFromName(name);

  const newItem: ProductRegistryItem = {
    productId: resolvedId,
    name,
    normalizedKey: normKey,
    colorKey: assignedKey,
    workspaceId,
    updatedAt: new Date().toISOString()
  };

  wsMap[normKey] = newItem;
  saveRegistry(reg);

  const style = getColorStyle(assignedKey);
  return { productId: resolvedId, colorKey: assignedKey, style };
}

/**
 * Get Product Color Style by colorKey
 */
export function getColorStyle(colorKey?: string): ProductColorStyle {
  if (!colorKey) return PALETTE_CONFIG.rose;
  const [baseKey, variant] = colorKey.split('-');
  const base = PALETTE_CONFIG[baseKey] || PALETTE_CONFIG.rose;

  if (variant) {
    return {
      ...base,
      key: colorKey,
      name: `${base.name} (${variant})`,
      border: 'border-dashed border-slate-300'
    };
  }

  return base;
}

/**
 * Requirement 10:
 * Top-level color resolver for UI components.
 * Priority: explicit colorKey -> lookup by productId / normalizedProductName in registry.
 * NEVER returns random or row-dependent colors.
 */
export function getProductColor(
  productIdentifier?: string | null,
  fallbackName?: string | null,
  workspaceId: string = 'travel-gear'
): ProductColorStyle {
  const normKey = normalizeProductName(fallbackName || productIdentifier || '');
  if (!normKey) return PALETTE_CONFIG.rose;

  const reg = loadRegistry();
  const wsMap = reg[workspaceId] || {};

  // Check by normKey
  if (wsMap[normKey]) {
    return getColorStyle(wsMap[normKey].colorKey);
  }

  // Check by productId
  const byId = Object.values(wsMap).find(
    (i) => i.productId.toLowerCase() === (productIdentifier || '').toLowerCase()
  );
  if (byId) {
    return getColorStyle(byId.colorKey);
  }

  // If not yet registered, register it right now with an unused color!
  const res = getOrRegisterProductColor(fallbackName || productIdentifier || '', undefined, workspaceId);
  return res.style;
}

/**
 * Requirement 8:
 * Backfill & Data Migration function:
 * 1. Takes all current booking records & products
 * 2. Groups them by normalizedProductName
 * 3. Assigns UNIQUE colorKey to every distinct product without collisions
 * 4. Updates booking records to hold the correct productId and colorKey
 * 5. Returns updated records and debug data table
 */
export function backfillProductColors<T extends { productName?: string; productId?: string; colorKey?: string; companyId?: string }>(
  bookings: T[],
  knownProducts: Array<{ id: string; name: string; colorKey?: string; companyId?: string }> = [],
  workspaceId: string = 'travel-gear'
): {
  updatedBookings: T[];
  debugTable: Array<{ productName: string; normalizedKey: string; productId: string; colorKey: string }>;
} {
  const reg = loadRegistry();
  reg[workspaceId] = {}; // Rebuild fresh to eliminate legacy duplicate colors!

  const debugTable: Array<{ productName: string; normalizedKey: string; productId: string; colorKey: string }> = [];
  const productKeyMap = new Map<string, { productId: string; colorKey: string }>();

  // 1. Process known products first
  knownProducts.forEach((p) => {
    const norm = normalizeProductName(p.name);
    if (!norm) return;
    const res = getOrRegisterProductColor(p.name, undefined, workspaceId);
    productKeyMap.set(norm, { productId: res.productId, colorKey: res.colorKey });
    debugTable.push({
      productName: p.name,
      normalizedKey: norm,
      productId: res.productId,
      colorKey: res.colorKey
    });
  });

  // 2. Process all products from booking rows
  bookings.forEach((b) => {
    const rawName = b.productName || 'Sản phẩm mẫu';
    const norm = normalizeProductName(rawName);
    if (!productKeyMap.has(norm)) {
      const res = getOrRegisterProductColor(rawName, undefined, workspaceId);
      productKeyMap.set(norm, { productId: res.productId, colorKey: res.colorKey });
      debugTable.push({
        productName: rawName,
        normalizedKey: norm,
        productId: res.productId,
        colorKey: res.colorKey
      });
    }
  });

  // 3. Update bookings to reference true productId & colorKey
  const updatedBookings = bookings.map((b) => {
    const norm = normalizeProductName(b.productName);
    const resolved = productKeyMap.get(norm);
    if (resolved) {
      return {
        ...b,
        productName: getCanonicalProductName(b.productName),
        productId: resolved.productId,
        colorKey: resolved.colorKey
      };
    }
    return b;
  });

  saveRegistry(reg);

  // Requirement 9: Log debug table to console in dev mode
  if (typeof console !== 'undefined') {
    console.group('🎯 [Product Color Registry] Data Backfill & Integrity Check');
    console.table(debugTable);
    console.groupEnd();
  }

  return { updatedBookings, debugTable };
}

/**
 * Requirement 11 & 12: Integrity Assertion
 * Asserts that no two distinct products in the same workspace share a colorKey
 * when total products <= palette size (16).
 */
export function assertNoColorCollisions(
  entries: Array<{ productName: string; colorKey: string }>
): { hasCollision: boolean; duplicateColors: string[]; message: string } {
  const distinctProducts = new Map<string, string>();
  entries.forEach((e) => {
    const norm = normalizeProductName(e.productName);
    if (norm && !distinctProducts.has(norm)) {
      distinctProducts.set(norm, e.colorKey);
    }
  });

  const colorToProducts = new Map<string, string[]>();
  distinctProducts.forEach((color, prodNorm) => {
    const list = colorToProducts.get(color) || [];
    list.push(prodNorm);
    colorToProducts.set(color, list);
  });

  const duplicateColors: string[] = [];
  colorToProducts.forEach((prods, color) => {
    if (prods.length > 1) {
      duplicateColors.push(`${color} (shared by: ${prods.join(', ')})`);
    }
  });

  const hasCollision = duplicateColors.length > 0 && distinctProducts.size <= COLOR_KEYS_ORDER.length;

  return {
    hasCollision,
    duplicateColors,
    message: hasCollision
      ? `COLLISION DETECTED: ${duplicateColors.join('; ')}`
      : `OK: All ${distinctProducts.size} distinct products have unique colors.`
  };
}

// Re-export legacy alias for compatibility
export const registerOrGetProductColor = (
  productId?: string | null,
  productName?: string | null,
  preferredColorKey?: string | null,
  workspaceId?: string
): string => {
  return getOrRegisterProductColor(productName || productId || '', productId || undefined, workspaceId, preferredColorKey || undefined).colorKey;
};

export const rebuildProductColorAssignments = (
  products: Array<{ id: string; name: string; companyId?: string; colorKey?: string }>
): Map<string, string> => {
  const res = backfillProductColors([], products);
  const map = new Map<string, string>();
  res.debugTable.forEach((item) => {
    map.set(item.productId, item.colorKey);
    map.set(item.normalizedKey, item.colorKey);
  });
  return map;
};
