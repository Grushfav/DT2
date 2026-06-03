import React from 'react'
import { scrollToSection } from '../utils/scrollToSection'
import SocialLinks from './SocialLinks'

export default function Footer() {
  return (
    <footer className="bg-navy text-white py-10 mt-12 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="font-serif text-lg font-semibold">BT2</div>
          <p className="mt-2 text-sm text-white/70">Proudly Jamaican. Globally connected.</p>
          <div className="mt-4">
            <div className="font-semibold text-xs uppercase tracking-wide text-white/50 mb-2">Follow us</div>
            <SocialLinks />
          </div>
        </div>
        <div>
          <div className="font-semibold text-sm uppercase tracking-wide text-white/50">Explore</div>
          <div className="mt-3 text-sm flex flex-col gap-2">
            <button type="button" onClick={() => scrollToSection('packages')} className="text-left text-white/80 hover:text-teal transition-colors">
              Packages
            </button>
            <button type="button" onClick={() => scrollToSection('services')} className="text-left text-white/80 hover:text-teal transition-colors">
              Services
            </button>
            <button type="button" onClick={() => scrollToSection('deals')} className="text-left text-white/80 hover:text-teal transition-colors">
              Deals &amp; calendar
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('openTestimonialModal'))}
              className="text-left text-white/80 hover:text-teal transition-colors"
            >
              Share your experience
            </button>
          </div>
        </div>
        <div>
          <div className="font-semibold text-sm uppercase tracking-wide text-white/50">Contact</div>
          <p className="mt-3 text-sm text-white/80">
            <a className="hover:text-teal transition-colors" href="mailto:info@bt2horizon.com">info@bt2horizon.com</a>
          </p>
          <p className="mt-2 text-xs text-white/50">© {new Date().getFullYear()} BT2. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
