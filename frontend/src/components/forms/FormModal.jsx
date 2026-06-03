import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function FormModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-3xl',
  sheetOnMobile = false,
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 z-50 flex ${
            sheetOnMobile ? 'items-end md:items-center' : 'items-center'
          } justify-center p-4 overflow-y-auto`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? 'form-modal-title' : undefined}
        >
          <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
          <motion.div
            className={`form-modal-light relative w-full ${maxWidth} z-50 max-h-[90vh] overflow-y-auto ${
              sheetOnMobile ? 'rounded-t-xl md:rounded-xl' : 'rounded-xl'
            } p-6 md:p-8`}
            initial={sheetOnMobile ? { y: '100%' } : { scale: 0.95, y: 20 }}
            animate={sheetOnMobile ? { y: 0 } : { scale: 1, y: 0 }}
            exit={sheetOnMobile ? { y: '100%' } : { scale: 0.95, y: 20 }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="form-modal-light__close"
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
            {(title || subtitle) && (
              <header className="form-modal-light__header mb-6 pr-8">
                {title && (
                  <h2 id="form-modal-title" className="form-modal-light__title">
                    {title}
                  </h2>
                )}
                {subtitle && <p className="form-modal-light__subtitle">{subtitle}</p>}
              </header>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
