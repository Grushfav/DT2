import React from 'react'
import { motion } from 'framer-motion'
import HeroSearchBar from './HeroSearchBar'

export default function Hero({ onSearch = () => {} }) {
  return (
    <section className="relative min-h-[90vh] flex items-center" aria-label="Hero">
      <div className="absolute inset-0 overflow-hidden">
        <img src="/images/main.jpg" alt="Tropical coastline — BT2 travel" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[rgba(11,29,58,0.5)] via-[rgba(11,29,58,0.25)] to-[rgba(11,29,58,0.55)]" />
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto px-5 md:px-8 py-24 md:py-28 text-center text-white">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="font-serif text-4xl md:text-6xl leading-tight"
        >
          Seamless Travel, Tailored for You.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mt-4 text-lg md:text-xl text-white/90 max-w-2xl mx-auto"
        >
          Flights, visas, hotels & getaways — all handled by Jamaica’s trusted travel expert.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.15 }}
          className="mt-8 md:mt-10"
        >
          <HeroSearchBar onSearch={onSearch} />
        </motion.div>
      </div>
    </section>
  )
}
