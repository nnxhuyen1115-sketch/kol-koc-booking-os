import { EN, EN_PATTERNS } from './i18nDict';

/**
 * Dịch giao diện sang tiếng Anh bằng cách thay chữ hiển thị theo từ điển (src/i18nDict.ts).
 * Chỉ đổi chữ hiển thị (text node và placeholder/title/aria-label/alt), không đụng giá trị logic hay dữ liệu người dùng.
 */
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);

export const translateText = (raw: string): string => {
  if (!raw || !VI.test(raw)) return raw;
  const lead = /^\s*/.exec(raw)![0];
  const trail = /\s*$/.exec(raw)![0];
  const key = raw.replace(/\s+/g, ' ').trim();
  const direct = EN[key];
  if (direct !== undefined) return lead + direct + trail;
  for (const [re, to] of EN_PATTERNS) {
    if (re.test(key)) return lead + key.replace(re, to as string) + trail;
  }
  return raw;
};

const skip = (el: Element | null): boolean => {
  for (let e = el; e; e = e.parentElement) if (SKIP.has(e.tagName) || e.hasAttribute('data-no-i18n')) return true;
  return false;
};

const fixNode = (n: Node) => {
  if (n.nodeType === Node.TEXT_NODE) {
    const v = n.nodeValue ?? '';
    if (!VI.test(v) || skip(n.parentElement)) return;
    const out = translateText(v);
    if (out !== v) n.nodeValue = out;
    return;
  }
  if (n.nodeType !== Node.ELEMENT_NODE) return;
  const el = n as Element;
  if (SKIP.has(el.tagName)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && VI.test(v) && !skip(el)) {
      const out = translateText(v);
      if (out !== v) el.setAttribute(a, out);
    }
  }
  el.childNodes.forEach(fixNode);
};

/** Bật bộ dịch cho cả trang; trả về hàm tắt. */
export const startDomTranslator = (root: HTMLElement = document.body): (() => void) => {
  fixNode(root);
  const obs = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(fixNode);
      else if (r.type === 'characterData') fixNode(r.target);
      else if (r.type === 'attributes') fixNode(r.target);
    }
  });
  obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return () => obs.disconnect();
};
