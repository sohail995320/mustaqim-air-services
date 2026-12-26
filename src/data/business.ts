export const business = {
  name: 'Mustaqim Air Services',
  contact: 'Faisal',
  phone: '+92 304 9276918',
  telephone: '+923049276918',
  whatsapp: '923049276918',
  town: 'Timergara',
  location: 'Timergara, Lower Dir, Khyber Pakhtunkhwa, Pakistan',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Timergara%2C%20Lower%20Dir%2C%20Pakistan',
  defaultMessage: 'Assalamualaikum Mustaqim Air Services, I would like information about travel/flight booking.',
}

export const destinations = [
  { name: 'Dubai', country: 'United Arab Emirates', code: 'DXB', image: 'dubai', alt: 'Dubai skyline with the Burj Khalifa', category: 'international' },
  { name: 'Jeddah', country: 'Saudi Arabia', code: 'JED', image: 'jeddah', alt: 'Jeddah waterfront and city landmarks', category: 'international' },
  { name: 'Riyadh', country: 'Saudi Arabia', code: 'RUH', image: 'riyadh', alt: 'Riyadh city skyline', category: 'international' },
  { name: 'Doha', country: 'Qatar', code: 'DOH', image: 'doha', alt: 'West Bay skyscrapers and palms in Doha', category: 'international' },
  { name: 'Islamabad', country: 'Pakistan', code: 'ISB', image: 'islamabad', alt: 'Faisal Mosque in Islamabad', category: 'pakistan' },
  { name: 'Karachi', country: 'Pakistan', code: 'KHI', image: 'karachi', alt: 'Mazar-e-Quaid mausoleum in Karachi', category: 'pakistan' },
] as const

export type Review = { name: string; text: string; context: string }
// Add only genuine reviews with the reviewer's permission. Empty means no section is rendered.
export const reviews: Review[] = []
