import {usePublicBusiness} from '../platform/PublicContent'
import { useLanguage, LanguageSwitch } from '../lib/language'
import { useEffect, useRef, useState } from 'react'
import { MapPin, Menu, Phone, X } from 'lucide-react'
import { Brand } from './Shared'

const links = [['Home', 'home'], ['Services', 'services'], ['Destinations', 'destinations'], ['About', 'about'], ['Packages', 'packages'], ['Contact', 'contact']]

export function Navbar() {
  const business = usePublicBusiness()
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1100px)')
    const close = () => { if (media.matches) setOpen(false) }
    media.addEventListener('change', close)
    return () => media.removeEventListener('change', close)
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus() }
    }
    const outside = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', outside)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', outside) }
  }, [open])
  return <>
    <div className="topbar"><div className="container flex items-center justify-between gap-4">
      <span><MapPin size={13} aria-hidden="true" />{t("Timergara, Lower Dir, Pakistan")}</span>
      <a href={`tel:${business.telephone}`}><Phone size={13} aria-hidden="true" /><span>{t("Speak to Faisal")}</span><b><bdi dir="ltr">{business.phone}</bdi></b></a>
    </div></div>
    <header className={`site-header ${scrolled ? 'scrolled' : ''}`}>
      <nav className="container navigation" aria-label={t("Main navigation")} ref={nav}>
        <Brand />
        <LanguageSwitch />
        <button ref={button} className="menu-toggle" aria-label={t(open ? 'Close navigation menu' : 'Open navigation menu')} aria-controls="main-links" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        <div id="main-links" className={`nav-links ${open ? 'open' : ''}`}>
          {links.map(([text, id]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>{t(text)}</a>)}
          <a href="/portal" className="button button-primary" onClick={() => setOpen(false)}>{t("My travel portal")}</a>
        </div>
      </nav>
    </header>
  </>
}
