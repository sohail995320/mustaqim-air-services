import {usePublicContent} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { Plane, PlaneTakeoff, Globe2, Ticket, Compass, Users, HeartHandshake, RefreshCw, Hotel, FileCheck, Landmark, Globe, Car, MapPin } from 'lucide-react'
import { SectionTitle, WhatsAppLink } from './Shared'

const services = [
  { icon: Ticket, title: 'Air Ticket Booking', text: 'Share your travel plans. We’ll help you explore flight options and arrange your ticket.' },
  { icon: Plane, title: 'Domestic Flights', text: 'Stay connected across Pakistan with personal assistance for your next flight.' },
  { icon: Globe2, title: 'International Flights', text: 'Planning a journey abroad? Let’s find an option that fits your travel needs.' },
  { icon: PlaneTakeoff, title: 'Reservation Assistance', text: 'Get help understanding schedules, connections and reservation details.' },
  { icon: Compass, title: 'Travel Consultation', text: 'Talk through your plans and questions with someone who is ready to help.' },
  { icon: Users, title: 'Group Travel', text: 'Coordinate dates and flight requirements when you’re travelling together.' },
  { icon: HeartHandshake, title: 'Family Travel', text: 'Discuss passenger details and your family’s needs before confirming your trip.' },
  { icon: RefreshCw, title: 'Ticket Changes & Support', text: 'Ask about ticket changes and travel queries, subject to your airline’s rules.' },
]
export function Services() {
  const { t,language } = useLanguage()
  const content = usePublicContent()
  const entries = content?.services?.length ? content.services.map((s: any) => ({icon: ({Plane,Hotel,FileCheck,Landmark,Globe,Car,MapPin} as Record<string,typeof Plane>)[s.icon] || Plane,title:language === "ur" && s.name_ur ? s.name_ur:s.name,text:language === "ur" && s.description_ur?s.description_ur:s.description,id:s.id,image:s.image})) : services
  return <section id="services" className="section services-section"><div className="container">
    <div className="section-top" data-reveal><SectionTitle eyebrow={t("TRAVEL, MADE PERSONAL")} title={<>{t("A little assistance.")}<br />{t("A world of possibilities.")}</>}>{t("From a quick domestic flight to a journey overseas, start with a conversation.")}</SectionTitle><WhatsAppLink className="text-link">{t("Talk to Faisal")}</WhatsAppLink></div>
    <div className="services-grid">{entries.map(({ icon: Icon, title, text, id, image }: any, i: number) => <article key={t(title)} className="service-card" data-reveal style={{ '--reveal-delay': `${(i % 4) * 60}ms` } as React.CSSProperties}>{image&&<img src={image} alt="" loading="lazy" width="400" height="220" style={{width:"100%",height:140,objectFit:"cover",borderRadius:12,marginBottom:16}}/>}<span className="service-icon"><Icon size={25} strokeWidth={1.6} aria-hidden="true" /></span><span className="service-number">0{i + 1}</span><h3>{t(title)}</h3><p>{t(text)}</p>{id&&<a className="text-link" href={"/portal/bookings/new?service="+id}>{t("Request a booking")}</a>}</article>)}</div>
  </div></section>
}
