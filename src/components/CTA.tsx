import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { Phone, Plane } from 'lucide-react'
import { WhatsAppLink } from './Shared'

export function CTA() {
  const business = usePublicBusiness()
  const { t } = useLanguage()
  return <section className="cta-section"><div className="container cta-layout" data-reveal><div><p className="eyebrow">{t("THE NEXT DESTINATION IS YOURS")}</p><h2>{t("Planning your")}<br />{t("next journey?")}</h2><p>{t("Contact Mustaqim Air Services and let us help")}<br className="desktop-break" />{t("you with your travel requirements.")}</p></div><div className="cta-actions"><WhatsAppLink className="button button-white">{t("WhatsApp Faisal")}</WhatsAppLink><a href={`tel:${business.telephone}`} className="cta-phone"><Phone size={18} />{t("Call")}<bdi dir="ltr">{business.phone}</bdi></a></div><Plane className="cta-plane" size={120} strokeWidth={0.8} aria-hidden="true" /></div></section>
}
