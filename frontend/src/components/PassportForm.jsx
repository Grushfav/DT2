import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import FormModal from './forms/FormModal'
import { FormField, FormFooter, FORM_INPUT_CLASS, FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { useFormDraft } from './forms/useFormDraft'
import { submitStructuredLead, passportNotes } from './forms/applicationFormHelpers'
import CountrySelect from './CountrySelect'
import { isValidPhone, isValidEmail, isExpiryAfterIssue } from '../utils/formValidation'

const INITIAL_FORM_DATA = {
  fullName: '',
  otherNames: '',
  dateOfBirth: '',
  placeOfBirth: '',
  nationality: '',
  maritalStatus: '',
  residentialAddress: '',
  phone: '',
  email: '',
  passportNumber: '',
  dateOfIssue: '',
  dateOfExpiry: '',
  parentsFullNames: '',
  emergencyContact: '',
  declarationAccepted: false,
}

function formatNationality(nationality) {
  if (!nationality) return ''
  if (typeof nationality === 'string') return nationality
  return nationality.name || nationality.country_name || nationality.country || ''
}

function hasNationality(nationality) {
  return formatNationality(nationality).trim().length > 0
}

export default function PassportForm({ open, onClose, draftId = null }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState(INITIAL_FORM_DATA)

  const calculateProgress = useCallback(() => {
    const requiredFields = [
      'fullName',
      'dateOfBirth',
      'placeOfBirth',
      'nationality',
      'maritalStatus',
      'residentialAddress',
      'phone',
      'email',
    ]
    const optionalFields = [
      'otherNames',
      'passportNumber',
      'dateOfIssue',
      'dateOfExpiry',
      'parentsFullNames',
      'emergencyContact',
    ]

    const requiredFilled = requiredFields.filter((field) => {
      if (field === 'nationality') return hasNationality(formData.nationality)
      const value = formData[field]
      return value && String(value).trim() !== ''
    }).length

    const optionalFilled = optionalFields.filter((field) => {
      const value = formData[field]
      return value && String(value).trim() !== ''
    }).length

    const requiredProgress = (requiredFilled / requiredFields.length) * 70
    const optionalProgress = (optionalFilled / optionalFields.length) * 30

    return Math.round(requiredProgress + optionalProgress)
  }, [formData])

  const { currentDraftId, saving, saveDraft, loadDraft, markDraftSubmitted } = useFormDraft({
    formType: 'passport',
    formData,
    open,
    user,
    submitted,
    draftId,
    calculateProgress,
    shouldAutoSave: (data) =>
      !!(data.fullName?.trim() || data.phone?.trim() || data.email?.trim()),
  })

  useEffect(() => {
    if (draftId && open) {
      loadDraft(draftId).then((draft) => {
        if (draft?.form_data) {
          setFormData({
            ...INITIAL_FORM_DATA,
            ...draft.form_data,
            declarationAccepted: draft.form_data.declarationAccepted || false,
          })
        }
      })
    } else if (!open) {
      setSubmitted(false)
      setError('')
      setFormData(INITIAL_FORM_DATA)
    }
  }, [open, draftId, loadDraft])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!formData.declarationAccepted) {
      showToast('Please accept the declaration to continue', 'error')
      return
    }

    if (!hasNationality(formData.nationality)) {
      setError('Please select your nationality.')
      return
    }

    if (!isValidPhone(formData.phone)) {
      setError('Please enter a valid phone number (7–15 digits).')
      return
    }

    if (!isValidEmail(formData.email)) {
      setError('Please enter a valid email address.')
      return
    }

    if (!isExpiryAfterIssue(formData.dateOfIssue, formData.dateOfExpiry)) {
      setError('Date of expiry must be after date of issue.')
      return
    }

    setLoading(true)

    try {
      const notesPayload = {
        ...formData,
        nationality: formatNationality(formData.nationality),
      }

      const { ok, data } = await submitStructuredLead({
        name: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        service: 'Passport Application',
        notes: passportNotes(notesPayload),
        userId: user?.id || null,
        formPayload: { type: 'passport', ...formData },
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
      title={submitted ? undefined : 'BT² Passport Application Information Form'}
      subtitle={submitted ? undefined : 'Please fill out all required fields'}
    >
      {submitted ? (
        <div className="form-modal-light__success text-center py-8">
          <div className="text-6xl mb-4">✅</div>
          <h3 className="text-2xl font-semibold text-slate-800 mb-2">Application Submitted!</h3>
          <p className="text-slate-600 mb-6">
            Thank you for submitting your passport application form. A BT² specialist will review
            your information and contact you within 24-48 hours to proceed with your application.
          </p>
          <button type="button" onClick={onClose} className="form-modal-light__btn-primary px-6 py-3">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && <div className="form-modal-light__error mb-4">{error}</div>}

          <div className="space-y-4">
            <FormField
              id="passport-fullName"
              label="Full Name (as per passport/birth certificate)"
              required
            >
              <input
                id="passport-fullName"
                required
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="Enter your full name"
              />
            </FormField>

            <FormField id="passport-otherNames" label="Other names used (maiden/previous)">
              <input
                id="passport-otherNames"
                type="text"
                value={formData.otherNames}
                onChange={(e) => setFormData({ ...formData, otherNames: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="Enter other names if applicable"
              />
            </FormField>

            <FormField id="passport-dateOfBirth" label="Date of Birth" required>
              <input
                id="passport-dateOfBirth"
                required
                type="date"
                value={formData.dateOfBirth}
                onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                className={FORM_INPUT_CLASS}
              />
            </FormField>

            <FormField id="passport-placeOfBirth" label="Place of Birth" required>
              <input
                id="passport-placeOfBirth"
                required
                type="text"
                value={formData.placeOfBirth}
                onChange={(e) => setFormData({ ...formData, placeOfBirth: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="City, Country"
              />
            </FormField>

            <CountrySelect
              value={formData.nationality}
              onChange={(v) => setFormData({ ...formData, nationality: v })}
              label="Nationality"
              required
            />

            <FormField id="passport-maritalStatus" label="Marital Status" required>
              <select
                id="passport-maritalStatus"
                required
                value={formData.maritalStatus}
                onChange={(e) => setFormData({ ...formData, maritalStatus: e.target.value })}
                className={FORM_SELECT_CLASS}
              >
                <option value="">Select marital status</option>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
                <option value="Divorced">Divorced</option>
                <option value="Widowed">Widowed</option>
                <option value="Other">Other</option>
              </select>
            </FormField>

            <FormField id="passport-residentialAddress" label="Residential Address" required>
              <textarea
                id="passport-residentialAddress"
                required
                value={formData.residentialAddress}
                onChange={(e) => setFormData({ ...formData, residentialAddress: e.target.value })}
                className={FORM_TEXTAREA_CLASS}
                rows={3}
                placeholder="Enter your full residential address"
              />
            </FormField>

            <FormField id="passport-phone" label="Phone / WhatsApp Number" required>
              <input
                id="passport-phone"
                required
                type="tel"
                inputMode="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="+1 234 567 8900"
              />
            </FormField>

            <FormField id="passport-email" label="Email Address" required>
              <input
                id="passport-email"
                required
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="your@email.com"
              />
            </FormField>

            <FormField id="passport-passportNumber" label="Passport Number (if renewal)">
              <input
                id="passport-passportNumber"
                type="text"
                value={formData.passportNumber}
                onChange={(e) => setFormData({ ...formData, passportNumber: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="Enter passport number if renewing"
              />
            </FormField>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField id="passport-dateOfIssue" label="Date of Issue">
                <input
                  id="passport-dateOfIssue"
                  type="date"
                  value={formData.dateOfIssue}
                  onChange={(e) => setFormData({ ...formData, dateOfIssue: e.target.value })}
                  className={FORM_INPUT_CLASS}
                />
              </FormField>
              <FormField id="passport-dateOfExpiry" label="Date of Expiry">
                <input
                  id="passport-dateOfExpiry"
                  type="date"
                  value={formData.dateOfExpiry}
                  onChange={(e) => setFormData({ ...formData, dateOfExpiry: e.target.value })}
                  className={FORM_INPUT_CLASS}
                />
              </FormField>
            </div>

            <FormField id="passport-parentsFullNames" label="Parents' Full Names">
              <textarea
                id="passport-parentsFullNames"
                value={formData.parentsFullNames}
                onChange={(e) => setFormData({ ...formData, parentsFullNames: e.target.value })}
                className={FORM_TEXTAREA_CLASS}
                rows={2}
                placeholder="Father's name and Mother's name"
              />
            </FormField>

            <FormField id="passport-emergencyContact" label="Emergency Contact">
              <input
                id="passport-emergencyContact"
                type="text"
                value={formData.emergencyContact}
                onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                className={FORM_INPUT_CLASS}
                placeholder="Name and phone number"
              />
            </FormField>
          </div>

          <div className="form-modal-light__disclaimer mt-6">
            <h3 className="font-semibold mb-2">DISCLAIMER:</h3>
            <p className="text-sm text-slate-700">
              BT² provides visa and passport application assistance only and does not guarantee
              approval. All decisions are made solely by the relevant issuing authority.
            </p>
          </div>

          <div className="form-modal-light__declaration mt-6">
            <h3 className="font-semibold mb-2">DECLARATION & AUTHORISATION:</h3>
            <p className="text-sm text-slate-700 mb-3">
              I confirm that the information provided is true and complete. I authorise BT² –
              Bookings | Transport | Travel to prepare and submit applications on my behalf based on
              the information supplied.
            </p>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.declarationAccepted}
                onChange={(e) =>
                  setFormData({ ...formData, declarationAccepted: e.target.checked })
                }
                className="mt-1 w-4 h-4 text-teal focus:ring-teal"
                required
              />
              <span className="text-sm text-slate-700">
                I accept the declaration and authorisation{' '}
                <span className="text-red-500">*</span>
              </span>
            </label>
          </div>

          <FormFooter
            progress={calculateProgress()}
            saving={saving}
            currentDraftId={currentDraftId}
            onSaveDraft={saveDraft}
            user={user}
          >
            <button
              type="submit"
              disabled={loading || !formData.declarationAccepted}
              className="form-modal-light__btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Submitting...' : 'Submit Application'}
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
