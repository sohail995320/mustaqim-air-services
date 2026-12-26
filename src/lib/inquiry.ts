export type TravelInquiry = {
  from: string
  destination: string
  departure: string
  returnDate: string
  passengers: string
  tripType: 'one-way' | 'round-trip'
  name: string
  phone: string
}
export type InquiryErrors = Partial<Record<keyof TravelInquiry, string>>

export function localToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.includes(digit) ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) : '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}

export function validPhone(raw: string) {
  const value = normalizeDigits(raw)
  const digits = value.replace(/\D/g, '')
  return /^[+\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15
}

export function validateInquiry(data: TravelInquiry, today = localToday()): InquiryErrors {
  const errors: InquiryErrors = {}
  if (data.from.trim().length < 2) errors.from = 'Enter your departure city or airport.'
  if (data.destination.trim().length < 2) errors.destination = 'Enter your destination city or airport.'
  else if (data.from.trim().toLowerCase() === data.destination.trim().toLowerCase()) errors.destination = 'Choose a different destination from your departure city.'
  if (!isValidDate(data.departure)) errors.departure = 'Choose a valid departure date.'
  else if (data.departure < today) errors.departure = 'Choose today or a future departure date.'
  if (data.tripType === 'round-trip') {
    if (!isValidDate(data.returnDate)) errors.returnDate = 'Choose a valid return date.'
    else if (data.returnDate < data.departure) errors.returnDate = 'Return must be on or after departure.'
  }
  if (!/^\d+$/.test(data.passengers) || Number(data.passengers) < 1 || Number(data.passengers) > 30) errors.passengers = 'Choose between 1 and 30 passengers.'
  if (data.name.trim().length < 2) errors.name = 'Enter your name (at least 2 characters).'
  if (!validPhone(data.phone)) errors.phone = 'Enter a valid phone number, including country code if outside Pakistan.'
  return errors
}

export function formatTravelDate(value: string) {
  if (!isValidDate(value)) return value
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

export function buildInquiryMessage(data: TravelInquiry, language: 'en' | 'ur' = 'en') {
  if (language === 'ur') return [
    'السلام علیکم مستقیم ایئر سروسز،', '', 'مجھے سفری رہنمائی درکار ہے۔', '',
    `روانگی کا شہر: ${data.from.trim()}`,
    `منزل: ${data.destination.trim()}`,
    `روانگی کی تاریخ: ${data.departure}`,
    `واپسی کی تاریخ: ${data.tripType === 'round-trip' ? data.returnDate : 'درکار نہیں (یک طرفہ)'}`,
    `مسافر: ${data.passengers}`,
    `سفر کی نوعیت: ${data.tripType === 'round-trip' ? 'آنے جانے کا سفر' : 'یک طرفہ'}`,
    `نام: ${data.name.trim()}`,
    `فون / واٹس ایپ: ${normalizeDigits(data.phone.trim())}`, '', 'براہ کرم دستیاب پروازوں کے بارے میں رہنمائی کریں۔',
  ].join('\n')
  return [
    'Assalamualaikum Mustaqim Air Services,', '',
    'I would like travel assistance.', '',
    `From: ${data.from.trim()}`,
    `Destination: ${data.destination.trim()}`,
    `Departure: ${formatTravelDate(data.departure)}`,
    `Return: ${data.tripType === 'round-trip' ? formatTravelDate(data.returnDate) : 'Not required (one way)'}`,
    `Passengers: ${data.passengers}`,
    `Trip Type: ${data.tripType === 'round-trip' ? 'Round trip' : 'One way'}`,
    `Name: ${data.name.trim()}`,
    `Phone / WhatsApp: ${normalizeDigits(data.phone.trim())}`, '',
    'Please provide available options.',
  ].join('\n')
}

export function buildContactMessage(data: { name: string; phone: string; message: string }, language: 'en' | 'ur' = 'en') {
  return language === 'ur'
    ? `السلام علیکم مستقیم ایئر سروسز،\n\nنام: ${data.name.trim()}\nفون / واٹس ایپ: ${normalizeDigits(data.phone.trim())}\n\n${data.message.trim()}`
    : `Assalamualaikum Mustaqim Air Services,\n\nName: ${data.name.trim()}\nPhone / WhatsApp: ${normalizeDigits(data.phone.trim())}\n\n${data.message.trim()}`
}

export function whatsappUrl(number: string, message: string) {
  return `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}
