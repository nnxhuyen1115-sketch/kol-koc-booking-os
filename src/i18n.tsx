/**
 * Hai ngôn ngữ Việt / Anh. Cách dùng:
 *   - Trong component: const { t, lang } = useI18n(); t('Tiếng Việt', 'English')
 *   - Ngoài component (hằng số, hàm tiện ích): tt('Tiếng Việt', 'English')
 * Đổi ngôn ngữ sẽ dựng lại toàn bộ cây giao diện (key theo lang) nên cả hai cách đều cập nhật ngay.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { startDomTranslator } from './i18nDom';

export type Lang = 'vi' | 'en';
const KEY = 'cf.lang';

const detect = (): Lang => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* bỏ qua */
  }
  return 'vi';
};

let current: Lang = detect();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export const getLang = (): Lang => current;
export const tt = (vi: string, en: string): string => (current === 'en' ? en : vi);

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (vi: string, en: string) => string;
}
const I18nContext = createContext<Ctx>({ lang: current, setLang: () => undefined, t: tt });

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* bỏ qua */
    }
    document.documentElement.lang = l;
    setLangState(l);
  }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (vi, en) => (lang === 'en' ? en : vi) }), [lang, setLang]);
  // Tiếng Anh: dịch nốt các chuỗi cố định chưa có cặp t()/tt() bằng từ điển (src/i18nDict.ts).
  useEffect(() => (lang === 'en' ? startDomTranslator() : undefined), [lang]);
  // key theo ngôn ngữ: dựng lại cây để mọi chuỗi (kể cả gọi qua tt()) lấy đúng ngôn ngữ.
  return (
    <I18nContext.Provider value={value}>
      <React.Fragment key={lang}>{children}</React.Fragment>
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);

/** Nút đổi VI | EN. `tone="dark"` cho nền tối. */
export const LanguageSwitch: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { lang, setLang } = useI18n();
  const btn = (l: Lang, label: string) => (
    <button
      type="button"
      onClick={() => lang !== l && setLang(l)}
      aria-pressed={lang === l}
      className={`px-2.5 py-1 text-xs font-semibold transition-colors ${lang === l ? 'bg-rose-600 text-white' : 'bg-white text-slate-500 hover:text-slate-800'}`}
    >
      {label}
    </button>
  );
  return (
    <div className={`inline-flex overflow-hidden rounded-lg border border-slate-300 ${className}`} role="group" aria-label="Language">
      {btn('vi', 'VI')}
      {btn('en', 'EN')}
    </div>
  );
};

/** Bảng tra theo ngôn ngữ hiện tại: đọc lại mỗi lần truy cập nên đổi ngôn ngữ là cập nhật, dùng như một Record bình thường. */
export const lazyMap = <T extends Record<string, string>>(make: () => T): T =>
  new Proxy({} as T, {
    get: (_t, k) => make()[k as string],
    has: (_t, k) => k in make(),
    ownKeys: () => Reflect.ownKeys(make()),
    getOwnPropertyDescriptor: (_t, k) => (k in make() ? { enumerable: true, configurable: true, value: make()[k as string] } : undefined)
  });

/** Mã locale cho định dạng số/ngày. */
export const locale = (): string => (current === 'en' ? 'en-US' : 'vi-VN');
