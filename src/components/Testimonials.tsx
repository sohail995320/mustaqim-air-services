import {usePublicContent} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { Quote } from 'lucide-react'
import { reviews } from '../data/business'
import { SectionTitle } from './Shared'

export function Testimonials() {
  const { t } = useLanguage()
  const content=usePublicContent()
  const entries=content?.reviews?.map((r: any)=>({name:r.author,text:r.content,context:"★".repeat(r.rating)})) || reviews
  if (entries.length === 0) return null
  return <section className="section"><div className="container"><SectionTitle eyebrow={t("TRAVELLER STORIES")} title={t("Journeys worth sharing.")} /><div className="reviews-grid">{entries.map((review: any) => <figure key={`${review.name}-${review.context}`} className="review-card"><Quote aria-hidden="true" /><blockquote>{review.text}</blockquote><figcaption><strong>{review.name}</strong><span>{review.context}</span></figcaption></figure>)}</div></div></section>
}
