/**
 * i18n 初始化 — 支持中文（默认）和英文，语言偏好持久化到 localStorage。
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import zh from './zh'
import en from './en'

export const LANG_KEY = 'jdkm-lang'
export type Lang = 'zh' | 'en'

function getStoredLang(): Lang {
  const stored = localStorage.getItem(LANG_KEY)
  if (stored === 'en') return 'en'
  return 'zh'
}

i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: zh },
    en: { translation: en },
  },
  lng: getStoredLang(),
  fallbackLng: 'zh',
  interpolation: {
    escapeValue: false, // React 已经转义
  },
})

export function setLang(lang: Lang) {
  i18n.changeLanguage(lang)
  localStorage.setItem(LANG_KEY, lang)
}

export function getLang(): Lang {
  return (i18n.language as Lang) ?? 'zh'
}

export default i18n
