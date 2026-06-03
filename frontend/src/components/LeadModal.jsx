import React, { useEffect, useState, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import FormModal from './forms/FormModal'
import { FormField, FormFooter, FORM_INPUT_CLASS, FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { useFormDraft } from './forms/useFormDraft'
import { submitLead } from './forms/submitLead'
import { isValidPhone, isValidEmail } from '../utils/formValidation'
import { getUserContactPrefill } from '../utils/userContactPrefill'

export default function LeadModal({
  open,
  onClose,
  selectedPackage,
  draftId = null,
  prefillNotes = '',
  prefillService = 'Packages',
}) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    service: 'Packages',
    notes: '',
  })

  const calculateProgress = useCallback(() => {
    const requiredFilled = ['name', 'phone'].filter((f) => formData[f]?.trim()).length
    const optionalFilled = ['email', 'service', 'notes'].filter((f) => formData[f]?.trim()).length
    return Math.round((requiredFilled / 2) * 70 + (optionalFilled / 3) * 30)
  }, [formData])

  const getFormDataForSave = useCallback(
    () => ({
      ...formData,
      packageCode: selectedPackage?.code || null,
    }),
    [formData, selectedPackage]
  )

  const { currentDraftId, saving, saveDraft, loadDraft, markDraftSubmitted } = useFormDraft({
    formType: 'booking',
    formData,
    open,
    user,
    submitted,
    draftId,
    calculateProgress,
    getFormDataForSave,
    shouldAutoSave: (data) => !!(data.name?.trim() || data.phone?.trim() || data.email?.trim()),
  })

  useEffect(() => {
    if (draftId && open) {
      loadDraft(draftId).then((draft) => {
        if (draft?.form_data) setFormData(draft.form_data)
      })
    } else if (open && !draftId) {
      const contact = getUserContactPrefill(user)
      setFormData({
        name: contact.name,
        phone: contact.phone,
        email: contact.email,
        service: selectedPackage ? 'Packages' : prefillService,
        notes: prefillNotes,
      })
    } else if (!open) {
      setSubmitted(false)
      setError('')
      setFormData({ name: '', phone: '', email: '', service: 'Packages', notes: '' })
    }
  }, [open, draftId, prefillNotes, prefillService, selectedPackage, user, loadDraft])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!isValidPhone(formData.phone)) {
      setError('Please enter a valid phone number (7–15 digits).')
      return
    }
    if (formData.email?.trim() && !isValidEmail(formData.email)) {
      setError('Please enter a valid email address.')
      return
    }

    setLoading(true)
    try {
      const { ok, data } = await submitLead({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email?.trim() || null,
        service: formData.service,
        notes: formData.notes?.trim() || null,
        packageCode: selectedPackage?.code || null,
        userId: user?.id || null,
        formPayload: {
          type: 'booking',
          service: formData.service,
          packageCode: selectedPackage?.code || null,
        },
      })

      if (ok) {
        await markDraftSubmitted()
        setSubmitted(true)
      } else {
        setError(data.error || 'Failed to submit')
      }
    } catch (err) {
      console.error('Submit error:', err)
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={submitted ? undefined : 'Start Your Booking'}
      maxWidth="max-w-md"
      sheetOnMobile
    >
      {submitted ? (
        <div className="form-modal-light__success">
          <div className="text-4xl mb-2">🎉</div>
          <h4 className="text-lg font-semibold text-slate-800">Got it!</h4>
          <p className="mt-2 text-slate-600">A BT2 Specialist will reach out to you within 2 hours.</p>
          <button type="button" onClick={onClose} className="form-modal-light__btn-primary mt-6 px-8">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {selectedPackage && (
            <div className="form-modal-light__package-badge">
              Package code: <strong>{selectedPackage.code}</strong>
            </div>
          )}
          {error && <div className="form-modal-light__error">{error}</div>}

          <FormField id="lead-name" label="Name" required>
            <input
              id="lead-name"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={FORM_INPUT_CLASS}
              placeholder="Your full name"
              autoComplete="name"
            />
          </FormField>

          <FormField id="lead-phone" label="Phone Number" required>
            <input
              id="lead-phone"
              required
              type="tel"
              inputMode="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className={FORM_INPUT_CLASS}
              placeholder="+1 876 555 1234"
              autoComplete="tel"
            />
          </FormField>

          <FormField id="lead-email" label="Email" hint="Recommended so we can send your quote.">
            <input
              id="lead-email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={FORM_INPUT_CLASS}
              placeholder="your@email.com"
              autoComplete="email"
            />
          </FormField>

          <FormField id="lead-service" label="Service">
            <select
              id="lead-service"
              value={formData.service}
              onChange={(e) => setFormData({ ...formData, service: e.target.value })}
              className={FORM_SELECT_CLASS}
            >
              <option>Flights</option>
              <option>Visa Assistance</option>
              <option>Hotels</option>
              <option>Group Travel</option>
              <option>Packages</option>
            </select>
          </FormField>

          <FormField id="lead-notes" label="Tell us the details">
            <textarea
              id="lead-notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className={FORM_TEXTAREA_CLASS}
              rows={3}
              placeholder="Tell us about your travel plans..."
            />
          </FormField>

          <FormFooter
            progress={calculateProgress()}
            saving={saving}
            currentDraftId={currentDraftId}
            onSaveDraft={saveDraft}
            user={user}
          >
            <button type="submit" disabled={loading} className="form-modal-light__btn-primary">
              {loading ? 'Sending...' : 'Submit'}
            </button>
            <button type="button" onClick={onClose} className="form-modal-light__btn-secondary">
              Cancel
            </button>
          </FormFooter>
        </form>
      )}
    </FormModal>
  )
}
