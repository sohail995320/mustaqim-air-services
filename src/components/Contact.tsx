import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MapPin, Phone, UserRound, ExternalLink, MessageCircle, Send } from 'lucide-react'
import { validPhone, whatsappUrl, buildContactMessage } from '../lib/inquiry'
import { SectionTitle, WhatsAppLink } from './Shared'

export function Contact() {
  const business = usePublicBusiness()
  const { t, language } = useLanguage()
  const [values, setValues] = useState({ name: '', phone: '', message: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const update = (key: keyof typeof values, value: string) => {
    setValues(previous => ({ ...previous, [key]: value }))
    setErrors(previous => ({ ...previous, [key]: '' }))
    setReady('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (values.name.trim().length < 2) next.name = 'Please enter your name.'
    if (!validPhone(values.phone)) next.phone = 'Please enter a valid phone number.'
    if (values.message.trim().length < 10) next.message = 'Tell us a little more (at least 10 characters).'
    setErrors(next)
    if (Object.keys(next).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus(); return }
    setReady(whatsappUrl(business.whatsapp, buildContactMessage(values, language)))
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('.contact-ready')?.focus())
  }
  return <section id="contact" className="section contact-section"><div className="container contact-layout">
    <div data-reveal><SectionTitle eyebrow={t("LET’S START A CONVERSATION")} title={t("Your next journey starts here.")}>{t("A question, a plan, or just a possibility. Get in touch and let’s take it from there.")}</SectionTitle>
      <div className="contact-details"><div><UserRound /><span>{t("YOUR CONTACT")}<strong>{t(business.contact)}</strong></span></div><div><Phone /><span>{t("CALL OR WHATSAPP")}<a href={`tel:${business.telephone}`}><bdi dir="ltr">{business.phone}</bdi></a></span></div><div><MapPin /><span>{t("FIND US IN")}<strong>{t(business.location)}</strong></span></div></div>
      <div className="contact-actions"><WhatsAppLink className="text-link">{t("Chat on WhatsApp")}</WhatsAppLink><a href="#inquiry" className="text-link">{t("Travel Inquiry")}</a></div>
      <div className="location-card"><MapPin size={23} /><div><strong>{t("Timergara, Lower Dir")}</strong><p>{t("View the general area. Contact Faisal for the exact office location.")}</p><a href={business.mapUrl} target="_blank" rel="noopener noreferrer">{t("View Timergara on Google Maps")}<ExternalLink size={14} /></a></div></div>
    </div>
    <div className="contact-form-card" data-reveal><h3>{t("What’s on your travel list?")}</h3><p>{t("Leave your details and continue the conversation on WhatsApp.")}</p><form ref={form} onSubmit={submit} noValidate>
      {(['name', 'phone'] as const).map(key => <div className="field" key={key}><label htmlFor={`contact-${key}`}>{t(key === 'name' ? 'Your name' : 'Phone / WhatsApp')}</label><input dir="auto" id={`contact-${key}`} name={key} type={key === 'phone' ? 'tel' : 'text'} value={values[key]} autoComplete={key === 'name' ? 'name' : 'tel'} maxLength={key === 'name' ? 100 : 24} placeholder={t(key === 'name' ? 'Full name' : 'Your contact number')} onChange={e => update(key, e.target.value)} required aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `contact-error-${key}` : undefined} />{errors[key] && <span className="field-error" id={`contact-error-${key}`}>{t(errors[key])}</span>}</div>)}
      <div className="field"><label htmlFor="contact-message">{t("How can we help?")}</label><textarea dir="auto" id="contact-message" name="message" rows={4} maxLength={1500} placeholder={t("Tell us about your destination, dates or travel questions…")} value={values.message} onChange={e => update('message', e.target.value)} required aria-invalid={!!errors.message} aria-describedby={errors.message ? 'contact-error-message' : undefined} />{errors.message && <span className="field-error" id="contact-error-message">{t(errors.message)}</span>}</div>
      <button className="button button-primary" type="submit"><Send size={18} />{t("Prepare WhatsApp Message")}</button>
      <p className="contact-privacy">{t("Your details are used to prepare your message. This website does not save your inquiry.")}</p>
      {Object.values(errors).some(Boolean) && <p className="form-error-summary" role="alert">{t("Please check the highlighted fields.")}</p>}
      {ready && <div className="contact-ready ready-message" tabIndex={-1} role="status"><div><strong>{t("Your message is ready.")}</strong><p>{t("Continue in WhatsApp, then press Send.")}</p><a className="button button-whatsapp" href={whatsappUrl(business.whatsapp, buildContactMessage(values, language))} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{t("Open WhatsApp")}</a></div></div>}
    </form></div>
  </div></section>
}
