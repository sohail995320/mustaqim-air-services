import './platform/portal.css'
import {PublicContentProvider,ConnectedTravel} from './platform/PublicContent'
import { useLanguage } from './lib/language'
import { useEffect } from 'react'
import { Navbar } from './components/Navbar'
import { Hero } from './components/Hero'
import { TravelInquiry } from './components/TravelInquiry'
import { Services } from './components/Services'
import { Destinations } from './components/Destinations'
import { WhyChooseUs, About } from './components/About'
import { HowItWorks } from './components/HowItWorks'
import { Testimonials } from './components/Testimonials'
import { CTA } from './components/CTA'
import { Contact } from './components/Contact'
import { Faq } from './components/Faq'
import { Footer, FloatingActions } from './components/Footer'

export default function App() {
  const { t } = useLanguage()
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal]')
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target) } })
    }, { threshold: 0.08 })
    elements.forEach(element => { element.classList.add('reveal-ready'); observer.observe(element) })
    return () => { observer.disconnect(); elements.forEach(element => element.classList.remove('reveal-ready')) }
  }, [])
  return <PublicContentProvider><a className="skip-link" href="#main">{t("Skip to content")}</a><div id="home" /><Navbar /><main id="main"><Hero /><TravelInquiry /><Services /><ConnectedTravel /><Destinations /><WhyChooseUs /><About /><HowItWorks /><Testimonials /><CTA /><Faq /><Contact /></main><Footer /><FloatingActions /></PublicContentProvider>
}
