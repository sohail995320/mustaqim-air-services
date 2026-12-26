import test from 'node:test'
import assert from 'node:assert/strict'
import { buildContactMessage, buildInquiryMessage, formatTravelDate, isValidDate, localToday, validPhone, validateInquiry, whatsappUrl } from '../src/lib/inquiry.ts'
import type { TravelInquiry } from '../src/lib/inquiry.ts'

const base: TravelInquiry = { from: 'Islamabad', destination: 'Dubai', departure: '2026-12-10', returnDate: '', passengers: '2', tripType: 'one-way', name: 'Test Traveller', phone: '+92 300 1234567' }
test('one way is valid without a return date and excludes any stale return value', () => {
  assert.deepEqual(validateInquiry(base, '2026-10-02'), {})
  assert.match(buildInquiryMessage({ ...base, returnDate: '2026-12-15' }), /Return: Not required \(one way\)/)
})
test('round trip accepts same-day return but rejects missing and earlier dates', () => {
  assert.ok(validateInquiry({ ...base, tripType: 'round-trip' }, '2026-10-02').returnDate)
  assert.ok(validateInquiry({ ...base, tripType: 'round-trip', returnDate: '2026-12-09' }, '2026-10-02').returnDate)
  assert.deepEqual(validateInquiry({ ...base, tripType: 'round-trip', returnDate: '2026-12-10' }, '2026-10-02'), {})
})
test('past departure, identical route, fractional passenger counts and invalid numbers are rejected', () => {
  assert.ok(validateInquiry(base, '2026-12-11').departure)
  assert.ok(validateInquiry({ ...base, destination: '  islamabad ' }, '2026-10-02').destination)
  for (const passengers of ['0', '31', '1.5', '1e1']) assert.ok(validateInquiry({ ...base, passengers }, '2026-10-02').passengers)
  for (const phone of ['abc123456789', '123', '1234567890123456', '+92 3<script>']) assert.equal(validPhone(phone), false)
})
test('dates are calendar-valid and local date extraction does not use UTC slicing', () => {
  assert.equal(isValidDate('2026-02-30'), false)
  assert.equal(isValidDate('2028-02-29'), true)
  assert.equal(isValidDate('2026-02-29'), false)
  assert.equal(isValidDate('abc'), false)
  assert.equal(localToday(new Date(2026, 9, 2, 0, 15)), '2026-10-02')
  assert.equal(formatTravelDate('2026-12-10'), '10 Dec 2026')
})
test('WhatsApp encodes punctuation, Urdu and line breaks without adding query parameters', () => {
  const message = buildInquiryMessage({ ...base, name: 'فaisal & Sohail + family', destination: 'Dubai?extra=yes#test' })
  const url = new URL(whatsappUrl('+92 304 9276918', message))
  assert.equal(url.origin, 'https://wa.me')
  assert.equal(url.pathname, '/923049276918')
  assert.equal(url.searchParams.size, 1)
  assert.equal(url.searchParams.get('text'), message)
  assert.equal(url.hash, '')
  assert.match(message, /Phone \/ WhatsApp: \+92 300 1234567/)
})
test('Urdu inquiries and contacts preserve names and normalize Urdu and Arabic phone digits', () => {
  const details = { ...base, from: 'اسلام آباد', destination: 'دبئی', name: 'آزمائشی مسافر', phone: '۰۳۰۰۱۲۳۴۵۶۷' }
  assert.equal(validPhone(details.phone), true)
  assert.equal(validPhone('٠٣٠٠١٢٣٤٥٦٧'), true)
  assert.deepEqual(validateInquiry(details, '2026-10-02'), {})
  const message = buildInquiryMessage(details, 'ur')
  assert.match(message, /منزل: دبئی/)
  assert.match(message, /نام: آزمائشی مسافر/)
  assert.match(message, /فون \/ واٹس ایپ: 03001234567/)
  assert.match(message, /واپسی کی تاریخ: درکار نہیں/)
  const contact = buildContactMessage({ ...details, message: 'پرواز کی معلومات چاہیے۔' }, 'ur')
  assert.match(contact, /نام: آزمائشی مسافر/)
  assert.match(contact, /03001234567/)
  assert.equal(new URL(whatsappUrl('923049276918', contact)).searchParams.get('text'), contact)
})
