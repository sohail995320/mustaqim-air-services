import { useLanguage } from '../lib/language'
import { useState } from 'react'
import { Plane } from 'lucide-react'
import { destinations, business } from '../data/business'
import { whatsappUrl } from '../lib/inquiry'
import { SectionTitle } from './Shared'

export function Destinations() {
  const { t, language } = useLanguage()
  const [filter, setFilter] = useState('all')
  return <section id="destinations" className="section destinations-section"><div className="container">
    <div className="section-top" data-reveal><SectionTitle eyebrow={t("FIND YOUR NEXT HORIZON")} title={<>{t("So many places.")}<br />{t("One place to start.")}</>}>{t("A few ideas for your next journey. Ask us about flights that fit your plans.")}</SectionTitle>
      <div className="destination-filters" aria-label={t("Filter destinations")}>{[['all', 'All destinations'], ['international', 'International'], ['pakistan', 'Pakistan']].map(([value, label]) => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={filter === value ? 'active' : ''}>{t(label)}</button>)}</div>
    </div>
    <div className="destinations-grid" aria-live="polite">{destinations.filter(d => filter === 'all' || d.category === filter).map(d => <article className="destination-card" key={d.name}>
      <img src={`/assets/${d.image}-800.webp`} srcSet={`/assets/${d.image}-480.webp 480w, /assets/${d.image}-800.webp 800w`} sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 30vw" alt={t(d.alt)} width="800" height="1000" loading="lazy" decoding="async" />
      <div className="destination-overlay" /><span className="destination-code">{d.code}</span>
      <div className="destination-copy"><span>{t(d.country)}</span><h3>{t(d.name)}</h3><a href={whatsappUrl(business.whatsapp, language === 'ur' ? `السلام علیکم مستقیم ایئر سروسز، مجھے ${t(d.name)}، ${t(d.country)} کی پروازوں کے بارے میں معلومات درکار ہیں۔ براہ کرم مناسب پرواز کے انتخاب میں رہنمائی کریں۔` : `Assalamualaikum Mustaqim Air Services, I would like to ask about flights to ${d.name}, ${d.country}. Please help me with suitable options.`)} target="_blank" rel="noopener noreferrer"><span>{t("Ask About Flights")}<span className="sr-only">{language === 'ur' ? ' — ' : ' to '}{t(d.name)}</span></span><Plane size={18} aria-hidden="true" /></a></div>
    </article>)}</div>
    <p className="destination-note">{t("Destinations are travel inquiry ideas. Routes, schedules and fares depend on airline availability.")}</p>
  </div></section>
}
