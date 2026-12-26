import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { useEffect, useState } from 'react'
import { ChevronUp, MapPin, Phone, Plane, MessageCircle } from 'lucide-react'
import { Brand, WhatsAppLink } from './Shared'
import { whatsappUrl } from '../lib/inquiry'

export function Footer() {
  const business = usePublicBusiness()
  const { t } = useLanguage()
  return <footer className="footer"><div className="container"><div className="footer-grid"><div className="footer-brand"><Brand light /><p>{t("Your local connection to destinations across Pakistan and around the world.")}</p><span className="footer-tagline">{t("From Timergara. With care.")}</span></div><div><h3>{t("Explore")}</h3><a href="#home">{t("Home")}</a><a href="#services">{t("Our services")}</a><a href="#destinations">{t("Destinations")}</a><a href="#about">{t("About us")}</a><a href="#why-us">{t("Why Mustaqim")}</a><a href="#faq">FAQ</a></div><div><h3>{t("Your journey")}</h3><a href="#inquiry">{t("Travel inquiry")}</a><a href="#services">{t("Domestic flights")}</a><a href="#services">{t("International flights")}</a><a href="#how-it-works">{t("How it works")}</a><a href="#contact">{t("Contact us")}</a></div><div className="footer-contact"><h3>{t("Let’s connect")}</h3><a href={`tel:${business.telephone}`}><Phone size={16} /><bdi dir="ltr">{business.phone}</bdi></a><WhatsAppLink className="footer-wa">{t("WhatsApp Faisal")}</WhatsAppLink><p><MapPin size={18} /><span>{t("Timergara, Lower Dir")}<br />{t("Khyber Pakhtunkhwa, Pakistan")}</span></p></div></div><div className="footer-bottom"><p>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> {t('Mustaqim Air Services. All rights reserved.')}</p><div><a href="/privacy.html">{t("Privacy Policy")}</a><a href="/terms.html">{t("Terms & Conditions")}</a><a href="/packages">{t("Tour Packages")}</a><a href="/photo-credits.html" target="_blank" rel="noopener noreferrer">{t("Photo credits")}</a><a href="#home">{t("Back to top")}<ChevronUp size={15} /></a></div></div></div></footer>
}

export function FloatingActions() {
  const business = usePublicBusiness()
  const { t, language } = useLanguage()
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 800)
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return <><div className="floating-actions">{showTop && <a className="back-to-top" href="#home" aria-label={t("Back to top")}><ChevronUp size={22} /></a>}<WhatsAppLink className="floating-whatsapp" label="Chat with Mustaqim Air Services on WhatsApp"><span>{t("Chat with us")}</span></WhatsAppLink></div><div className="mobile-action-bar" aria-label={t("Quick contact")}><a href={`tel:${business.telephone}`}><Phone size={18} />{t("Call")}</a><a href={whatsappUrl(business.whatsapp, language === 'ur' ? 'السلام علیکم مستقیم ایئر سروسز، مجھے سفر اور ایئر ٹکٹ کی بکنگ کے بارے میں معلومات درکار ہیں۔' : business.defaultMessage)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{t("WhatsApp")}</a><a href="#inquiry"><Plane size={18} />{t("Inquiry")}</a></div></>
}
