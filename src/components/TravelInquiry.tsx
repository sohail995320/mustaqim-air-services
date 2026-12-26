import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage } from '../lib/language'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, MapPin, Plane, Users, UserRound, Phone, ShieldCheck } from 'lucide-react'
import { buildInquiryMessage, localToday, validateInquiry, whatsappUrl } from '../lib/inquiry'
import type { InquiryErrors, TravelInquiry as Inquiry } from '../lib/inquiry'
import { ReadyMessage } from './Shared'

const initial: Inquiry = { from: '', destination: '', departure: '', returnDate: '', passengers: '1', tripType: 'one-way', name: '', phone: '' }

export function TravelInquiry() {
  const business = usePublicBusiness()
  const { t, language } = useLanguage()
  const [values, setValues] = useState<Inquiry>(initial)
  const [errors, setErrors] = useState<InquiryErrors>({})
  const [ready, setReady] = useState('')
  const [today, setToday] = useState('')
  useEffect(() => { setToday(localToday()) }, [])
  const form = useRef<HTMLFormElement>(null)
  const update = (key: keyof Inquiry, value: string) => {
    setValues(previous => ({ ...previous, [key]: value }))
    setErrors(previous => ({ ...previous, [key]: undefined }))
    setReady('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors = validateInquiry(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      setReady('')
      const first = Object.keys(nextErrors)[0]
      form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus()
      return
    }
    setReady(whatsappUrl(business.whatsapp, buildInquiryMessage(values, language)))
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('.ready-message')?.focus())
  }
  const fieldProps = (name: keyof Inquiry) => ({
    name, dir: 'auto' as const, id: `travel-${name}`, value: values[name], 'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `error-${name}` : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => update(name, event.target.value),
  })
  const error = (name: keyof Inquiry) => errors[name] ? <span className="field-error" id={`error-${name}`}>{t(errors[name]!)}</span> : null
  return <section id="inquiry" className="inquiry-section" aria-labelledby="inquiry-title">
    <div className="container">
      <div className="inquiry-card" data-reveal>
        <div className="inquiry-heading"><div><p className="eyebrow">{t("WHERE WOULD YOU LIKE TO GO?")}</p><h2 id="inquiry-title">{t("Let’s plan your next journey.")}</h2></div><span className="inquiry-label"><Plane size={16} />{t("TRAVEL INQUIRY")}</span></div>
        <form ref={form} onSubmit={submit} noValidate>
          <fieldset className="trip-toggle"><legend className="sr-only">{t("Trip type")}</legend>
            {(['one-way', 'round-trip'] as const).map(type => <label key={type} className={values.tripType === type ? 'selected' : ''}><input type="radio" name="tripType" value={type} checked={values.tripType === type} onChange={() => { update('tripType', type); setErrors({}) }} />{t(type === 'one-way' ? 'One way' : 'Round trip')}</label>)}
          </fieldset>
          <div className="travel-grid">
            <div className="field"><label htmlFor="travel-from"><MapPin />{t("From")}</label><input {...fieldProps('from')} placeholder={t("City or airport")} maxLength={100} autoComplete="off" required />{error('from')}</div>
            <div className="field"><label htmlFor="travel-destination"><MapPin />{t("Destination")}</label><input {...fieldProps('destination')} placeholder={t("Where to?")} maxLength={100} autoComplete="off" required />{error('destination')}</div>
            <div className="field"><label htmlFor="travel-departure"><CalendarDays />{t("Departure")}</label><input {...fieldProps('departure')} type="date" min={today || undefined} required />{error('departure')}</div>
            <div className={`field ${values.tripType === 'one-way' ? 'field-disabled' : ''}`}><label htmlFor="travel-returnDate"><CalendarDays />{t("Return")}</label><input {...fieldProps('returnDate')} type="date" disabled={values.tripType === 'one-way'} min={values.departure || today || undefined} required={values.tripType === 'round-trip'} />{values.tripType === 'one-way' && <span className="field-hint">{t("Select round trip to add")}</span>}{error('returnDate')}</div>
            <div className="field"><label htmlFor="travel-passengers"><Users />{t("Passengers")}</label><select {...fieldProps('passengers')}>{Array.from({ length: 30 }, (_, i) => <option value={i + 1} key={i}>{i + 1} {t(i === 0 ? 'person' : 'people')}</option>)}</select>{error('passengers')}</div>
          </div>
          <div className="traveler-grid">
            <div className="field"><label htmlFor="travel-name"><UserRound />{t("Your name")}</label><input {...fieldProps('name')} placeholder={t("Full name")} autoComplete="name" maxLength={100} required />{error('name')}</div>
            <div className="field"><label htmlFor="travel-phone"><Phone />{t("Phone / WhatsApp")}</label><input {...fieldProps('phone')} placeholder={t("e.g. +92 3XX XXXXXXX")} type="tel" autoComplete="tel" maxLength={24} required />{error('phone')}</div>
            <button className="button button-primary inquiry-submit" type="submit">{t("Request Travel Assistance")}</button>
          </div>
          <div className="inquiry-footnote"><ShieldCheck size={16} aria-hidden="true" /><p>{t("We’ll prepare your inquiry for WhatsApp. Availability and fares are confirmed personally by Faisal.")}</p></div>
          {Object.values(errors).some(Boolean) && <p className="form-error-summary" role="alert">{t("Please check the highlighted fields.")}</p>}
          {ready && <ReadyMessage href={whatsappUrl(business.whatsapp, buildInquiryMessage(values, language))} />}
        </form>
      </div>
    </div>
  </section>
}
