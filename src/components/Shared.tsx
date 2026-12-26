import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import type { ReactNode } from 'react'
import { MessageCircle, CheckCircle2 } from 'lucide-react'
import { business } from '../data/business'
import { whatsappUrl } from '../lib/inquiry'

export function Brand({ light = false }: { light?: boolean }) {
  const { t } = useLanguage()
  return <a href="/#home" className={`brand ${light ? 'brand-light' : ''}`} aria-label={t("Mustaqim Air Services — home")}>
    <span className="brand-symbol" aria-hidden="true"><img src="/assets/original-branding.png" width="396" height="315" alt="" /></span>
    <span className="brand-words"><strong>{t("MUSTAQIM")}</strong><span>{t("AIR SERVICES")}</span></span>
  </a>
}

export function WhatsAppLink({ children, message = business.defaultMessage, className = 'button button-whatsapp', label }: { children?: ReactNode; message?: string; className?: string; label?: string }) {
  const business = usePublicBusiness()
  const { t, language } = useLanguage()
  return <a className={className} href={whatsappUrl(business.whatsapp, language === 'ur' && message === business.defaultMessage ? 'السلام علیکم مستقیم ایئر سروسز، مجھے سفر اور ایئر ٹکٹ کی بکنگ کے بارے میں معلومات درکار ہیں۔' : message)} target="_blank" rel="noopener noreferrer" aria-label={label ? t(label) : undefined}>
    <MessageCircle size={19} aria-hidden="true" />{typeof children === 'string' ? t(children) : children}
  </a>
}

export function SectionTitle({ eyebrow, title, children, light = false }: { eyebrow: string; title: ReactNode; children?: ReactNode; light?: boolean }) {
  const { t } = useLanguage()
  return <div className={`section-title ${light ? 'light' : ''}`}>
    <p className="eyebrow">{t(eyebrow)}</p><h2>{typeof title === 'string' ? t(title) : title}</h2>{children && <p className="section-description">{typeof children === 'string' ? t(children) : children}</p>}
  </div>
}

export function ReadyMessage({ href }: { href: string }) {
  const { t } = useLanguage()
  return <div className="ready-message" role="status" tabIndex={-1} id="inquiry-ready">
    <CheckCircle2 size={24} aria-hidden="true" />
    <div><strong>{t("Your inquiry is ready.")}</strong><p>{t("Open WhatsApp, review your message, then press Send to reach Faisal.")}</p>
      <a href={href} target="_blank" rel="noopener noreferrer" className="button button-whatsapp"><MessageCircle size={18} aria-hidden="true" />{t("Continue in WhatsApp")}</a>
    </div>
  </div>
}
