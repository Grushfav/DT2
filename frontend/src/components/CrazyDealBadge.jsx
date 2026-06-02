import React, { useEffect, useState } from 'react'
import Countdown from './countdown/Countdown'
import { apiUrl } from '../config/api'
import { scrollToSection } from '../utils/scrollToSection'

const DISMISS_KEY = 'bt2_deal_dismissed_until'

export default function CrazyDealBadge() {
  const [deal, setDeal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const until = localStorage.getItem(DISMISS_KEY)
    if (until && Date.now() < Number(until)) {
      setDismissed(true)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    setLoading(true)

    fetch(apiUrl('/api/crazy-deals'))
      .then((r) => {
        if (!r.ok) throw new Error('Network error')
        return r.json()
      })
      .then((data) => {
        if (!mounted) return
        if (Array.isArray(data) && data.length > 0) {
          setDeal(data[0])
        }
      })
      .catch((err) => {
        console.warn('Failed to fetch deals:', err)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => { mounted = false }
  }, [])

  const dismiss = (e) => {
    e.stopPropagation()
    e.preventDefault()
    const until = Date.now() + 1000 * 60 * 60 * 24
    localStorage.setItem(DISMISS_KEY, String(until))
    setDismissed(true)
  }

  const goToDeals = () => scrollToSection('deals')

  if (loading || !deal || dismissed) return null

  const endDate = new Date(deal.end_date)

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={goToDeals}
        onKeyDown={(e) => e.key === 'Enter' && goToDeals()}
        className="crazy-badge crazy-badge--animate fixed z-50 right-4 top-20 hidden md:flex items-center gap-4 p-3 pr-4 rounded-2xl shadow-lg max-w-md cursor-pointer hover:brightness-105 transition-all"
      >
        <button type="button" onClick={dismiss} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-navy/90 text-white/80 text-xs hover:bg-navy z-10" aria-label="Dismiss deal">
          ×
        </button>
        <div className="badge-left bg-gradient-to-br from-teal to-[#08a58f] rounded-lg p-3 text-center shrink-0">
          <div className="text-xs text-white/90">Crazy Deal</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1">
            <Countdown end={endDate} />
          </div>
        </div>
        <div className="badge-right pl-1 min-w-0">
          <div className="font-semibold text-white truncate">
            {deal.title}
            {deal.discount_percent ? ` — ${deal.discount_percent}% OFF` : ''}
          </div>
          <div className="text-sm text-white/80 truncate">
            {deal.subtitle || 'Limited seats · Tap to view'}
          </div>
        </div>
      </div>

      <div className="md:hidden fixed bottom-32 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-md">
        <div
          role="button"
          tabIndex={0}
          onClick={goToDeals}
          onKeyDown={(e) => e.key === 'Enter' && goToDeals()}
          className="relative bg-gradient-to-br from-teal to-[#08a58f] text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3 cursor-pointer"
        >
          <button type="button" onClick={dismiss} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-navy text-white text-xs z-10" aria-label="Dismiss">
            ×
          </button>
          <div className="text-sm font-semibold truncate flex-1">
            {deal.title}
            {deal.discount_percent ? ` — ${deal.discount_percent}% OFF` : ''}
          </div>
          <div className="text-base font-mono shrink-0">
            <Countdown end={endDate} />
          </div>
        </div>
      </div>
    </>
  )
}
