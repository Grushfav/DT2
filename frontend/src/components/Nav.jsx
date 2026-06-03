import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { scrollToSection } from '../utils/scrollToSection'
import SocialLinks from './SocialLinks'

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'packages', label: 'Packages' },
  { id: 'deals', label: 'Deals' },
  { id: 'services', label: 'Services' },
  { id: 'testimonials', label: 'Testimonials' },
]

function NavLink({ id, label, onNavigate }) {
  return (
    <button
      type="button"
      onClick={() => onNavigate(id)}
      className="w-full text-left block px-3 py-2 rounded-lg hover:bg-white/10 transition-colors text-white/90 hover:text-white"
    >
      {label}
    </button>
  )
}

export default function Nav({
  onPrimaryClick = () => {},
  onLoginClick = () => {},
  onSavedFormsClick = () => {},
  onMyRequestsClick = () => {},
  onBankDetailsClick = () => {},
}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, logout, isAdmin, loading } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()

  const goTo = (sectionId) => {
    scrollToSection(sectionId)
    setMobileOpen(false)
  }

  const openChat = () => {
    window.dispatchEvent(new CustomEvent('openLiveChat'))
    setMobileOpen(false)
  }

  const goToAdmin = () => {
    setMobileOpen(false)
    navigate('/admin')
  }

  return (
    <>
      <aside className="hidden md:flex flex-col fixed left-0 top-0 h-full w-72 bg-white/5 backdrop-blur-md border-r border-white/10 z-50 p-6 text-white">
        <div className="flex items-center gap-3 mb-8">
          <img src="/images/bt2_logo.png" alt="" className="w-11 h-11 rounded-lg object-contain" />
          <div>
            <div className="font-serif text-lg leading-tight">BT2</div>
            <div className="text-xs text-white/60">Travel &amp; Visa</div>
          </div>
        </div>

        <nav className="flex-1" aria-label="Primary">
          <ul className="flex flex-col gap-1 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <NavLink id={item.id} label={item.label} onNavigate={goTo} />
              </li>
            ))}
            {user && (
              <>
                <li className="mt-6 pt-4 border-t border-white/10">
                  <button type="button" onClick={onSavedFormsClick} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white/90">
                    My Saved Forms
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onMyRequestsClick} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white/90">
                    My Requests
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onBankDetailsClick} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white/90">
                    Bank Details
                  </button>
                </li>
              </>
            )}
          </ul>
        </nav>

        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={onPrimaryClick}
            className="w-full bg-teal hover:brightness-110 text-navy font-semibold px-4 py-3 rounded-lg transition-all"
          >
            Book Now
          </button>

          {loading ? (
            <div className="h-10 rounded-lg bg-white/5 animate-pulse" />
          ) : user ? (
            <>
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold truncate">{user.name || user.email}</div>
                  <button
                    type="button"
                    onClick={openChat}
                    className="relative p-2 rounded-lg hover:bg-white/10"
                    aria-label={`Messages${unreadCount ? `, ${unreadCount} unread` : ''}`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold px-1">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>
                </div>
                {isAdmin && (
                  <button type="button" onClick={goToAdmin} className="mt-2 text-xs text-gold hover:underline">
                    Admin dashboard
                  </button>
                )}
              </div>
              <button type="button" onClick={logout} className="w-full text-sm px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10">
                Sign out
              </button>
            </>
          ) : (
            <button type="button" onClick={onLoginClick} className="w-full bg-white/10 hover:bg-white/15 font-semibold px-4 py-3 rounded-lg">
              Sign in
            </button>
          )}
          <div className="mt-4 pt-4 border-t border-white/10">
            <div className="text-xs uppercase tracking-wide text-white/50 mb-2">Follow us</div>
            <SocialLinks />
          </div>
        </div>
      </aside>

      <header className="md:hidden fixed top-0 left-0 right-0 z-[100] bg-navy/90 backdrop-blur-md border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <button type="button" onClick={() => goTo('home')} className="flex items-center gap-2 text-white">
          <img src="/images/bt2_logo.png" alt="" className="w-9 h-9 rounded-lg" />
          <span className="font-semibold">BT2</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="touch-target p-2 bg-white/10 rounded-lg"
          aria-label="Open menu"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>

      {mobileOpen && (
        <>
          <div className="md:hidden fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className="md:hidden fixed inset-y-0 right-0 z-[201] w-[min(100%,320px)] bg-navy border-l border-white/10 text-white p-6 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <span className="font-semibold">Menu</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="touch-target p-2" aria-label="Close menu">✕</button>
            </div>
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <button key={item.id} type="button" onClick={() => goTo(item.id)} className="text-left py-3 px-2 rounded-lg active:bg-white/10 min-h-[44px]">
                  {item.label}
                </button>
              ))}
              {user && (
                <>
                  <button type="button" onClick={() => { setMobileOpen(false); onSavedFormsClick() }} className="text-left py-3 px-2 rounded-lg border-t border-white/10 mt-4 pt-4">
                    My Saved Forms
                  </button>
                  <button type="button" onClick={() => { setMobileOpen(false); onMyRequestsClick() }} className="text-left py-3 px-2 rounded-lg">
                    My Requests
                  </button>
                  <button type="button" onClick={() => { setMobileOpen(false); onBankDetailsClick() }} className="text-left py-3 px-2 rounded-lg">
                    Bank Details
                  </button>
                </>
              )}
            </nav>
            <div className="mt-8 space-y-3">
              <button type="button" onClick={() => { setMobileOpen(false); onPrimaryClick() }} className="w-full bg-teal text-navy font-semibold py-3 rounded-lg">
                Book Now
              </button>
              {user ? (
                <>
                  <button type="button" onClick={openChat} className="w-full py-3 rounded-lg bg-white/10">
                    Live Chat {unreadCount > 0 ? `(${unreadCount})` : ''}
                  </button>
                  {isAdmin && (
                    <button type="button" onClick={goToAdmin} className="w-full py-2 text-gold text-sm">
                      Admin dashboard
                    </button>
                  )}
                  <button type="button" onClick={() => { setMobileOpen(false); logout() }} className="w-full py-3 rounded-lg bg-white/5">
                    Sign out
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => { setMobileOpen(false); onLoginClick() }} className="w-full py-3 rounded-lg bg-white/10">
                  Sign in
                </button>
              )}
              <div className="pt-4 border-t border-white/10">
                <div className="text-xs uppercase tracking-wide text-white/50 mb-2">Follow us</div>
                <SocialLinks />
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
