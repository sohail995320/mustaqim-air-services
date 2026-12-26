import {usePublicContent} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { MapPin, Check, MessageCircle, Handshake, HeartHandshake, Globe2, Headphones, TicketCheck } from 'lucide-react'
import { SectionTitle, WhatsAppLink } from './Shared'

const benefits = [
  { icon: MessageCircle, title: 'Personal assistance', text: 'Speak with Faisal about your own travel needs.' },
  { icon: Handshake, title: 'Clear communication', text: 'Understand your options before you confirm.' },
  { icon: TicketCheck, title: 'A simple process', text: 'From your first question to your travel arrangements.' },
  { icon: MapPin, title: 'Local to Timergara', text: 'Travel support with a connection to your hometown.' },
  { icon: Globe2, title: 'Near or far', text: 'Assistance for domestic and international journeys.' },
  { icon: HeartHandshake, title: 'Your plans come first', text: 'A conversation centred on what matters to you.' },
]
export function WhyChooseUs() {
  const { t } = useLanguage()
  return <section id="why-us" className="section why-section"><div className="container why-layout">
    <div data-reveal><SectionTitle eyebrow={t("MORE THAN A TICKET")} title={<>{t("Good journeys begin")}<br />{t("with good people.")}</>} light>{t("Travel plans come with questions. We’re here to help you work through them, one conversation at a time.")}</SectionTitle><WhatsAppLink className="button button-white">{t("Let’s Talk Travel")}</WhatsAppLink><div className="why-signoff"><Headphones size={22} /><span>{t("Personal travel assistance")}<br /><strong>{t("from Timergara, Lower Dir.")}</strong></span></div></div>
    <div className="benefits-grid">{benefits.map(({ icon: Icon, title, text }) => <article key={t(title)} data-reveal><Icon size={24} strokeWidth={1.5} /><h3>{t(title)}</h3><p>{t(text)}</p></article>)}</div>
  </div></section>
}

export function About() {
  const content=usePublicContent()
  const {language}=useLanguage()
  const { t } = useLanguage()
  return <section id="about" className="section about-section"><div className="container about-layout">
    <div className="about-visual" data-reveal><img src="/assets/islamabad-800.webp" width="800" height="1000" alt={t("The illuminated Faisal Mosque in Islamabad at night")} loading="lazy" decoding="async" /><span className="photo-label">{t("DESTINATION SPOTLIGHT · ISLAMABAD")}</span><div className="about-location"><MapPin size={23} /><div><span>{t("ROOTED IN YOUR COMMUNITY")}</span><strong>{t("Timergara. To the world.")}</strong></div></div><div className="about-frame" /></div>
    <div data-reveal><SectionTitle eyebrow={t("MEET MUSTAQIM AIR SERVICES")} title={t("Your local travel partner in Timergara.")}>{t("Some journeys bring you closer to home. Others take you somewhere new. Both deserve thoughtful planning.")}</SectionTitle>
      <p className="body-copy">{t("Based in Timergara, Lower Dir, Khyber Pakhtunkhwa, Mustaqim Air Services helps you with travel and air ticketing inquiries across Pakistan and abroad.")}</p>
      <p className="body-copy">{t("Speak with Faisal about your dates, destination and passenger requirements. We’ll help you understand suitable options so you can take the next step with clarity.")}</p>
      <ul className="about-checks"><li><Check />{t("Domestic & international travel assistance")}</li><li><Check />{t("Direct contact with Faisal")}</li><li><Check />{t("Support for individual, family & group journeys")}</li></ul>
      <WhatsAppLink className="button button-primary">{t("Get to Know Us")}</WhatsAppLink>
    </div>
  </div>{content?.settings?.about&&<div className="container connected-note">{language==='ur'&&content.settings.about_ur?content.settings.about_ur:content.settings.about}</div>}</section>
}
