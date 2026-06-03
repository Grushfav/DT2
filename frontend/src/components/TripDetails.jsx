import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { apiUrl, authHeaders } from '../config/api'
import { FORM_INPUT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { isValidEmail } from '../utils/formValidation'

export default function TripDetails({ trip, onClose, onJoin }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [joining, setJoining] = useState(false)
  const [joinStatus, setJoinStatus] = useState(null)
  const [tripDetail, setTripDetail] = useState(trip)
  const [guestForm, setGuestForm] = useState({
    name: '',
    email: '',
    phone: '',
    notes: '',
  })

  useEffect(() => {
    if (user) {
      setGuestForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
      }))
    }
  }, [user])

  useEffect(() => {
    setTripDetail(trip)
    loadTripDetail()
  }, [trip.id, user?.id])

  const loadTripDetail = async () => {
    try {
      const response = await fetch(apiUrl(`/api/travel-trips/${trip.id}`), {
        headers: authHeaders(),
      })
      if (response.ok) {
        const data = await response.json()
        setTripDetail(data)
        updateJoinStatus(data.participants)
      }
    } catch (error) {
      console.error('Failed to load trip:', error)
    }
  }

  const sameId = (a, b) => a != null && b != null && String(a) === String(b)

  const normalizeStatus = (status) => {
    if (!status || status === 'pending') return 'pending'
    return status
  }

  const updateJoinStatus = (participants = []) => {
    const mine = participants.find((p) => {
      if (user?.id && sameId(p.user_id, user.id)) return true
      if (guestForm.email && p.guest_email?.toLowerCase() === guestForm.email.toLowerCase()) {
        return true
      }
      return false
    })
    setJoinStatus(mine ? normalizeStatus(mine.status) : null)
  }

  const handleJoin = async () => {
    if (!user && (!guestForm.name.trim() || !guestForm.email.trim())) {
      showToast('Please fill in your name and email', 'error')
      return
    }
    if (guestForm.email?.trim() && !isValidEmail(guestForm.email)) {
      showToast('Please enter a valid email address', 'error')
      return
    }

    setJoining(true)
    try {
      const response = await fetch(apiUrl(`/api/travel-trips/${trip.id}/join`), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: user?.id || null,
          guestName: guestForm.name.trim() || user?.name || null,
          guestEmail: guestForm.email.trim() || user?.email || null,
          guestPhone: guestForm.phone.trim() || null,
          notes: guestForm.notes.trim() || null,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setJoinStatus('pending')
        await loadTripDetail()
        onJoin?.()
        showToast(data.message || 'Request submitted! An admin will approve your spot.')
      } else {
        showToast(data.error || 'Failed to submit join request', 'error')
      }
    } catch (error) {
      console.error('Join trip error:', error)
      showToast('Network error. Please try again.', 'error')
    } finally {
      setJoining(false)
    }
  }

  const t = tripDetail || trip
  const startDate = new Date(t.start_date)
  const endDate = new Date(t.end_date)
  const nights = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24))
  const confirmed = Number(t.confirmed_participants ?? t.current_participants ?? 0)
  const pending = Number(t.pending_participants ?? 0)
  const maxSpots = Number(t.max_participants) || 10
  const spotsLeft = Math.max(0, maxSpots - confirmed)
  const isFull = t.status === 'full' || spotsLeft <= 0

  const images = Array.isArray(t.images) && t.images.length > 0
    ? t.images
    : (t.image_url ? [t.image_url] : [])
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const currentImage = images[currentImageIndex] || images[0] || null

  const canRequestJoin = !joinStatus && !isFull && t.status === 'open'

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="form-modal-light rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="relative">
            <div className="relative h-64 bg-gradient-to-br from-teal to-navy">
              {currentImage ? (
                <img src={currentImage} alt={t.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white text-6xl">✈️</div>
              )}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 bg-white/20 hover:bg-white/30 text-white w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-sm z-10"
              >
                ✕
              </button>
              <div className="absolute bottom-4 left-4 right-4 z-10">
                <h2 className="text-3xl font-bold text-white mb-2">{t.title}</h2>
                <div className="flex items-center gap-4 text-white/90 flex-wrap">
                  <span>📍 {t.destination}, {t.country}</span>
                  {isFull ? (
                    <span className="bg-red-500 px-3 py-1 rounded-full text-sm font-semibold">Full</span>
                  ) : (
                    <span className="bg-green-500 px-3 py-1 rounded-full text-sm font-semibold">
                      {spotsLeft} spots left
                    </span>
                  )}
                  {pending > 0 && (
                    <span className="bg-amber-500/90 px-3 py-1 rounded-full text-sm font-semibold">
                      {pending} pending approval
                    </span>
                  )}
                </div>
              </div>
            </div>
            {images.length > 1 && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3">
                <div className="flex gap-2 justify-center overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(idx) }}
                      className={`flex-shrink-0 w-16 h-12 rounded-md overflow-hidden border-2 ${
                        idx === currentImageIndex ? 'border-teal scale-110' : 'border-white/40 opacity-70'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div>
                <div className="text-sm text-slate-600 mb-1">Start Date</div>
                <div className="font-semibold">{startDate.toLocaleDateString()}</div>
              </div>
              <div>
                <div className="text-sm text-slate-600 mb-1">End Date</div>
                <div className="font-semibold">{endDate.toLocaleDateString()}</div>
              </div>
              <div>
                <div className="text-sm text-slate-600 mb-1">Duration</div>
                <div className="font-semibold">{nights} {nights === 1 ? 'night' : 'nights'}</div>
              </div>
              <div>
                <div className="text-sm text-slate-600 mb-1">Price</div>
                <div className="font-semibold text-teal">{t.price_per_person || 'Contact us'}</div>
              </div>
            </div>

            {t.description && (
              <div className="mb-6">
                <h3 className="text-xl font-semibold mb-2">About This Trip</h3>
                <p className="text-slate-600">{t.description}</p>
              </div>
            )}

            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">
                Participants ({confirmed} confirmed / {maxSpots} max)
              </h3>
              <p className="text-sm text-slate-500 mb-2">
                Join requests must be approved by BT2 admin before your spot is confirmed.
              </p>
            </div>

            {canRequestJoin && (
              <div className="border-t border-slate-200 pt-6 px-6 pb-6">
                <h3 className="text-xl font-semibold mb-4 text-slate-800">Request to Join</h3>
                {!user && (
                  <div className="space-y-4 mb-4">
                    <div>
                      <label htmlFor="join-name" className="form-modal-light__label">Name *</label>
                      <input
                        id="join-name"
                        type="text"
                        value={guestForm.name}
                        onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                        className={FORM_INPUT_CLASS}
                        autoComplete="name"
                      />
                    </div>
                    <div>
                      <label htmlFor="join-email" className="form-modal-light__label">Email *</label>
                      <input
                        id="join-email"
                        type="email"
                        value={guestForm.email}
                        onChange={(e) => setGuestForm({ ...guestForm, email: e.target.value })}
                        className={FORM_INPUT_CLASS}
                        autoComplete="email"
                      />
                    </div>
                    <div>
                      <label htmlFor="join-phone" className="form-modal-light__label">Phone</label>
                      <input
                        id="join-phone"
                        type="tel"
                        value={guestForm.phone}
                        onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                        className={FORM_INPUT_CLASS}
                        autoComplete="tel"
                      />
                    </div>
                  </div>
                )}
                <div className="mb-4">
                  <label htmlFor="join-notes" className="form-modal-light__label">Notes</label>
                  <textarea
                    id="join-notes"
                    value={guestForm.notes}
                    onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={3}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={joining || (!user && (!guestForm.name.trim() || !guestForm.email.trim()))}
                  className="form-modal-light__btn-primary w-full py-3"
                >
                  {joining ? 'Submitting…' : 'Request to Join'}
                </button>
              </div>
            )}

            {joinStatus === 'pending' && (
              <div className="border-t pt-6">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                  <div className="font-semibold text-amber-900">Request pending approval</div>
                  <p className="text-sm text-amber-700 mt-1">
                    An admin will review your request. Check My Requests for updates.
                  </p>
                </div>
              </div>
            )}

            {joinStatus === 'confirmed' && (
              <div className="border-t pt-6">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                  <div className="font-semibold text-green-800">You&apos;re confirmed on this trip!</div>
                  <p className="text-sm text-green-600 mt-1">We&apos;ll contact you with more details.</p>
                </div>
              </div>
            )}

            {joinStatus === 'cancelled' && (
              <div className="border-t pt-6">
                <div className="bg-slate-100 rounded-lg p-4 text-center text-slate-700">
                  Your join request was not approved. Contact us if you have questions.
                </div>
              </div>
            )}

            {isFull && !joinStatus && (
              <div className="border-t pt-6">
                <div className="bg-slate-100 rounded-lg p-4 text-center">
                  <div className="font-semibold text-slate-700">This trip is full</div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
