import { useLanguage } from '../lib/language'
import { Check, Globe2, Headphones, Plane } from 'lucide-react'
import { WhatsAppLink } from './Shared'

export function Hero() {
  const { t } = useLanguage()
  return <section className="hero" aria-labelledby="hero-title">
    <picture className="hero-picture"><source media="(max-width: 600px)" srcSet="/assets/hero-800.webp" /><img src="/assets/hero-1600.webp" srcSet="/assets/hero-1600.webp 1600w, /assets/hero-2200.webp 2200w" sizes="100vw" width="1600" height="965" alt={t("An aircraft wing in flight beneath a clear blue sky")} fetchPriority="high" /></picture>
    <div className="hero-shade" />
    <div className="container hero-layout">
      <div className="hero-copy">
        <p className="eyebrow hero-eyebrow"><span />{t("YOUR LOCAL CONNECTION TO THE WORLD")}</p>
        <h1 id="hero-title">{t("Your journey")}<br />{t("starts with")}<br /><span>{t("Mustaqim.")}</span></h1>
        <p className="hero-description">{t("From Timergara to your next destination.")}<br className="desktop-break" />{t("Personal travel and air ticketing assistance,")}<br className="desktop-break" />{t("every step of the way.")}</p>
        <div className="hero-actions"><a href="#inquiry" className="button button-white"><Plane size={19} aria-hidden="true" />{t("Plan Your Trip")}</a><WhatsAppLink className="button button-outline-light">{t("WhatsApp Us")}</WhatsAppLink></div>
        <div className="hero-note"><span className="small-line" />{t("A real conversation. A journey made simpler.")}</div>
      </div>
      <div className="journey-note" aria-hidden="true"><div><span>{t("FROM YOUR HOMETOWN")}</span><strong>{t("To new horizons.")}</strong></div><Plane size={25} /><div className="journey-line" /><span className="journey-caption">{t("LET’S MAKE YOUR NEXT JOURNEY HAPPEN")}</span></div>
    </div>
    <div className="hero-bottom"><div className="container"><span><Check size={18} />{t("Easy booking assistance")}</span><span><Headphones size={18} />{t("Local travel support")}</span><span><Globe2 size={18} />{t("Domestic & international")}</span></div></div>
  </section>
}
