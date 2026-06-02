import React from 'react'
import { motion } from 'framer-motion'

export default function Hero({ onPrimaryClick = () => {}, onBrowsePackages = () => {} }) {
  return (
    <section className="relative h-screen flex items-center" aria-label="Hero">
      <div className="absolute inset-0 overflow-hidden">
        <img src="/images/main.jpg" alt="Tropical coastline — BT2 Horizon travel" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[rgba(11,29,58,0.45)] to-[rgba(11,29,58,0.15)]" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center text-white">
        <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="font-serif text-4xl md:text-6xl leading-tight">
          Seamless Travel, Tailored for You.
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="mt-4 text-lg md:text-xl text-white/90">
          Flights, visas, hotels & getaways — all handled by Jamaica’s trusted travel expert.
        </motion.p>

        <motion.div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button type="button" onClick={onPrimaryClick} className="bg-teal hover:brightness-110 text-navy font-semibold px-6 py-3 md:px-8 md:py-4 rounded-full shadow-lg text-base md:text-lg touch-target touch-manipulation w-full sm:w-auto">
            Start Your Booking
          </button>
          <button type="button" onClick={onBrowsePackages} className="border border-white/40 hover:bg-white/10 text-white font-semibold px-6 py-3 md:px-8 rounded-full text-base touch-target touch-manipulation w-full sm:w-auto">
            Browse Packages
          </button>
        </motion.div>
      </div>
    </section>
  )
}
