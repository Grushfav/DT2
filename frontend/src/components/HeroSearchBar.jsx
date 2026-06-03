import React, { useEffect, useRef, useState } from 'react'

const GUEST_OPTIONS = [
  { value: 1, label: '1 Guest' },
  { value: 2, label: '2 Guests' },
  { value: 3, label: '3 Guests' },
  { value: 4, label: '4 Guests' },
  { value: 5, label: '5 Guests' },
  { value: 6, label: '6+ Guests' },
]

function formatDateLabel(start, end) {
  if (!start && !end) return null
  const fmt = (d) =>
    new Date(d + 'T12:00:00').toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  if (start) return fmt(start)
  return fmt(end)
}

function ChevronDown() {
  return (
    <svg className="hero-search__chevron" width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function HeroSearchBar({ onSearch = () => {} }) {
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [guests, setGuests] = useState(2)
  const [datesOpen, setDatesOpen] = useState(false)
  const [guestsOpen, setGuestsOpen] = useState(false)
  const panelRef = useRef(null)

  const guestLabel = GUEST_OPTIONS.find((g) => g.value === guests)?.label ?? '2 Guests'
  const datesLabel = formatDateLabel(startDate, endDate)
  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    const onDocClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setDatesOpen(false)
        setGuestsOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    onSearch({ destination: destination.trim(), startDate, endDate, guests: guestLabel })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="hero-search"
      aria-label="Search travel options"
      ref={panelRef}
    >
      <div className="hero-search__bar">
        <div className="hero-search__segment hero-search__segment--wide">
          <label className="sr-only">Destination</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Where do you want to go?"
            className="hero-search__input"
          />
        </div>

        <div className="hero-search__segment">
          <button
            type="button"
            onClick={() => {
              setGuestsOpen(false)
              setDatesOpen((o) => !o)
            }}
            className={`hero-search__trigger ${datesLabel ? 'hero-search__trigger--filled' : ''}`}
            aria-expanded={datesOpen}
          >
            <span className="truncate">{datesLabel || 'Travel Dates'}</span>
            <ChevronDown />
          </button>
          {datesOpen && (
            <div className="hero-search__menu grid grid-cols-1 sm:grid-cols-2 gap-3" role="dialog" aria-label="Select travel dates">
              <div>
                <label>From</label>
                <input type="date" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label>To</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || today}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => setDatesOpen(false)}
                className="sm:col-span-2 text-sm font-semibold text-[#0d9488] hover:underline text-left"
              >
                Done
              </button>
            </div>
          )}
        </div>

        <div className="hero-search__segment">
          <button
            type="button"
            onClick={() => {
              setDatesOpen(false)
              setGuestsOpen((o) => !o)
            }}
            className="hero-search__trigger hero-search__trigger--filled"
            aria-expanded={guestsOpen}
          >
            <span>{guestLabel}</span>
            <ChevronDown />
          </button>
          {guestsOpen && (
            <ul className="hero-search__menu py-1" role="listbox" aria-label="Number of guests">
              {GUEST_OPTIONS.map((opt) => (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={guests === opt.value}
                    onClick={() => {
                      setGuests(opt.value)
                      setGuestsOpen(false)
                    }}
                    className={`hero-search__menu-item ${guests === opt.value ? 'hero-search__menu-item--active' : ''}`}
                  >
                    {opt.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" className="hero-search__submit">
         GO
        </button>
      </div>
    </form>
  )
}
