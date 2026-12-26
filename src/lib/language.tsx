import {portalUrdu} from '../data/portal-urdu'
import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { urdu } from '../data/urdu'

export type Language = 'en' | 'ur'
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string }
const LanguageContext = createContext<LanguageContextValue>({ language: 'en', setLanguage: () => {}, t: text => text })

export function LanguageProvider({ children }: { children: ReactNode }) {
  // English matches the prerendered HTML. Restore the visitor's preference after hydration.
  const [language, updateLanguage] = useState<Language>('en')
  useEffect(() => {
    try {
      const saved = localStorage.getItem('mustaqim-language')
      if (saved === 'ur' || saved === 'en') updateLanguage(saved)
    } catch { /* Switching still works when browser storage is unavailable. */ }
  }, [])
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr'
    if (window.location.pathname !== '/') return
    document.title = language === 'ur' ? 'مستقیم ایئر سروسز | تیمرگرہ میں سفر اور ایئر ٹکٹ کی سہولت' : 'Mustaqim Air Services Timergara | Air Tickets & Travel Agency in Lower Dir'
    document.querySelector('meta[name="description"]')?.setAttribute('content', language === 'ur'
      ? 'مستقیم ایئر سروسز، تیمرگرہ، لوئر دیر میں ملکی اور بین الاقوامی سفر اور ایئر ٹکٹ کے لیے فیصل سے رابطہ کریں۔'
      : 'Mustaqim Air Services is a travel agency in Timergara, Lower Dir for air ticket booking — domestic & international flights. Contact Faisal on WhatsApp.')
  }, [language])
  const setLanguage = (next: Language) => {
    updateLanguage(next)
    try { localStorage.setItem('mustaqim-language', next) } catch { /* Optional preference only. */ }
  }
  const t = (text: string) => language === 'ur' ? (portalUrdu[text.trim()] ?? urdu[text.trim()] ?? text) : text
  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>
}

export function useLanguage() { return useContext(LanguageContext) }

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage()
  return <div className="language-switch" role="group" aria-label="Language / زبان" dir="ltr">
    <button type="button" lang="en" aria-label="Switch to English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN<span className="sr-only"> — English</span></button>
    <button type="button" lang="ur" aria-label="اردو میں دیکھیں" aria-pressed={language === 'ur'} onClick={() => setLanguage('ur')}>اردو</button>
  </div>
}
