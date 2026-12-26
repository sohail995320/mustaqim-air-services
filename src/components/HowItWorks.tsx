import { useLanguage } from '../lib/language'
import { MessageSquareText, ListChecks, TicketCheck, PlaneTakeoff } from 'lucide-react'
import { SectionTitle } from './Shared'

const steps = [
  { icon: MessageSquareText, title: 'Tell us your travel plan', text: 'Share your destination, dates and who’s travelling.' },
  { icon: ListChecks, title: 'We check suitable options', text: 'Discuss available flights, fares and travel requirements.' },
  { icon: TicketCheck, title: 'Confirm your travel', text: 'Review the details, ticket conditions and arrangements.' },
  { icon: PlaneTakeoff, title: 'Get ready to fly', text: 'Check your documents and prepare for your journey.' },
]
export function HowItWorks() {
  const { t } = useLanguage()
  return <section className="section how-section" id="how-it-works"><div className="container">
    <div className="centered-title" data-reveal><SectionTitle eyebrow={t("FROM HELLO TO TAKEOFF")} title={t("Your journey, in four simple steps.")} /></div>
    <div className="steps-grid">{steps.map(({ icon: Icon, title, text }, i) => <article key={t(title)} data-reveal><div className="step-icon"><Icon size={29} strokeWidth={1.6} /><span>0{i + 1}</span></div><h3>{t(title)}</h3><p>{t(text)}</p></article>)}</div>
  </div></section>
}
