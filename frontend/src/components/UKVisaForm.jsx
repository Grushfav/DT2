import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import FormModal from './forms/FormModal'
import { FormField, FormFooter, FORM_INPUT_CLASS, FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { useFormDraft } from './forms/useFormDraft'
import { submitStructuredLead, ukVisaNotes } from './forms/applicationFormHelpers'
import { isValidPhone, isValidEmail } from '../utils/formValidation'

const INITIAL_FORM_DATA = {
  fullName: '',
  nationality: '',
  passportNumber: '',
  passportExpiry: '',
  purposeOfVisit: '',
  travelDates: '',
  ukAddress: '',
  employerName: '',
  employerAddress: '',
  jobTitle: '',
  monthlyIncome: '',
  additionalIncome: '',
  ukVisaRefusals: '',
  overstaysRemovals: '',
  declarationAccepted: false,
}

export default function UKVisaForm({ open, onClose, draftId = null }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState(INITIAL_FORM_DATA)

  const resetForm = useCallback(() => {
    setFormData(INITIAL_FORM_DATA)
  }, [])

  const calculateProgress = useCallback(() => {
    const requiredFields = [
      'fullName', 'nationality', 'passportNumber', 'passportExpiry',
      'purposeOfVisit', 'travelDates', 'employerName', 'jobTitle',
    ]
    const optionalFields = [
      'ukAddress', 'employerAddress', 'monthlyIncome', 'additionalIncome',
      'ukVisaRefusals', 'overstaysRemovals',
    ]

    const requiredFilled = requiredFields.filter((field) => formData[field]?.trim()).length
    const optionalFilled = optionalFields.filter((field) => formData[field]?.trim()).length

    return Math.round((requiredFilled / requiredFields.length) * 70 + (optionalFilled / optionalFields.length) * 30)
  }, [formData])

  const { currentDraftId, saving, saveDraft, loadDraft, markDraftSubmitted } = useFormDraft({
    formType: 'uk_visa',
    formData,
    open,
    user,
    submitted,
    draftId,
    calculateProgress,
    shouldAutoSave: (data) =>
      !!(data.fullName?.trim() || data.passportNumber?.trim() || data.employerName?.trim()),
  })

  useEffect(() => {
    if (draftId && open) {
      loadDraft(draftId).then((draft) => {
        if (draft?.form_data) {
          setFormData({
            ...draft.form_data,
            declarationAccepted: draft.form_data.declarationAccepted || false,
          })
        }
      })
    } else if (!open) {
      setSubmitted(false)
      setError('')
      resetForm()
    }
  }, [open, draftId, loadDraft, resetForm])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!formData.declarationAccepted) {
      showToast('Please accept the declaration to continue', 'error')
      return
    }

    const phone = formData.phone?.trim() || user?.phone || ''
    const email = formData.email?.trim() || user?.email || ''

    if (phone && !isValidPhone(phone)) {
      setError('Please enter a valid phone number (7–15 digits).')
      return
    }
    if (email && !isValidEmail(email)) {
      setError('Please enter a valid email address.')
      return
    }

    setLoading(true)
    try {
      const { ok, data } = await submitStructuredLead({
        name: formData.fullName.trim(),
        phone,
        email,
        service: 'UK Standard Visitor Visa',
        notes: ukVisaNotes(formData),
        userId: user?.id || null,
        formPayload: {
          type: 'uk_visa',
          service: 'UK Standard Visitor Visa',
          formData,
        },
      })

      if (ok) {
        await markDraftSubmitted()
        setSubmitted(true)
      } else {
        setError(data.error || 'Failed to submit')
        showToast(data.error || 'Failed to submit', 'error')
      }
    } catch (err) {
      console.error('Submit error:', err)
      setError('Network error. Please try again.')
      showToast('Network error. Please try again.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={submitted ? undefined : 'BT² UK Standard Visitor Visa – Full Client Intake Form'}
      subtitle={submitted ? undefined : 'Please fill out all required fields'}
    >
      {submitted ? (
        <div className="form-modal-light__success">
          <div className="text-4xl mb-2">✅</div>
          <h3 className="text-xl font-semibold text-slate-800">Application Submitted!</h3>
          <p className="mt-2 text-slate-600">
            Thank you for submitting your UK Standard Visitor Visa application. A BT² specialist will review your information
            and contact you within 24-48 hours to proceed with your application.
          </p>
          <button type="button" onClick={onClose} className="form-modal-light__btn-primary mt-6 px-8">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && <div className="form-modal-light__error">{error}</div>}

          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Personal Information</h3>
              <div className="space-y-4">
                <FormField id="uk-fullName" label="Full name" required>
                  <input
                    id="uk-fullName"
                    required
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Enter your full name"
                  />
                </FormField>

                <FormField id="uk-nationality" label="Nationality" required>
                  <input
                    id="uk-nationality"
                    required
                    type="text"
                    value={formData.nationality}
                    onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="e.g., Jamaican"
                  />
                </FormField>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField id="uk-passportNumber" label="Passport number" required>
                    <input
                      id="uk-passportNumber"
                      required
                      type="text"
                      value={formData.passportNumber}
                      onChange={(e) => setFormData({ ...formData, passportNumber: e.target.value })}
                      className={FORM_INPUT_CLASS}
                      placeholder="Passport number"
                    />
                  </FormField>
                  <FormField id="uk-passportExpiry" label="Passport expiry" required>
                    <input
                      id="uk-passportExpiry"
                      required
                      type="date"
                      value={formData.passportExpiry}
                      onChange={(e) => setFormData({ ...formData, passportExpiry: e.target.value })}
                      className={FORM_INPUT_CLASS}
                    />
                  </FormField>
                </div>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Travel Details</h3>
              <div className="space-y-4">
                <FormField id="uk-purposeOfVisit" label="Purpose of visit" required>
                  <select
                    id="uk-purposeOfVisit"
                    required
                    value={formData.purposeOfVisit}
                    onChange={(e) => setFormData({ ...formData, purposeOfVisit: e.target.value })}
                    className={FORM_SELECT_CLASS}
                  >
                    <option value="">Select purpose</option>
                    <option value="Tourism">Tourism</option>
                    <option value="Business">Business</option>
                    <option value="Family Visit">Family Visit</option>
                    <option value="Medical Treatment">Medical Treatment</option>
                    <option value="Study">Study</option>
                    <option value="Other">Other</option>
                  </select>
                </FormField>

                <FormField id="uk-travelDates" label="Travel dates" required>
                  <input
                    id="uk-travelDates"
                    required
                    type="text"
                    value={formData.travelDates}
                    onChange={(e) => setFormData({ ...formData, travelDates: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="e.g., Dec 15, 2024 - Jan 5, 2025"
                  />
                </FormField>

                <FormField id="uk-ukAddress" label="UK address / accommodation">
                  <textarea
                    id="uk-ukAddress"
                    value={formData.ukAddress}
                    onChange={(e) => setFormData({ ...formData, ukAddress: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={3}
                    placeholder="Full address where you will be staying"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Employment & Income</h3>
              <div className="space-y-4">
                <FormField id="uk-employerName" label="Employer name & address" required>
                  <input
                    id="uk-employerName"
                    required
                    type="text"
                    value={formData.employerName}
                    onChange={(e) => setFormData({ ...formData, employerName: e.target.value })}
                    className={`${FORM_INPUT_CLASS} mb-2`}
                    placeholder="Employer name"
                  />
                  <textarea
                    value={formData.employerAddress}
                    onChange={(e) => setFormData({ ...formData, employerAddress: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Employer address"
                  />
                </FormField>

                <FormField id="uk-jobTitle" label="Job title" required>
                  <input
                    id="uk-jobTitle"
                    required
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Your job title"
                  />
                </FormField>

                <FormField id="uk-monthlyIncome" label="Monthly income">
                  <input
                    id="uk-monthlyIncome"
                    type="text"
                    value={formData.monthlyIncome}
                    onChange={(e) => setFormData({ ...formData, monthlyIncome: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Amount in local currency"
                  />
                </FormField>

                <FormField id="uk-additionalIncome" label="Additional income sources">
                  <textarea
                    id="uk-additionalIncome"
                    value={formData.additionalIncome}
                    onChange={(e) => setFormData({ ...formData, additionalIncome: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Other sources of income"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Immigration History</h3>
              <div className="space-y-4">
                <FormField id="uk-ukVisaRefusals" label="UK or other visa refusals">
                  <textarea
                    id="uk-ukVisaRefusals"
                    value={formData.ukVisaRefusals}
                    onChange={(e) => setFormData({ ...formData, ukVisaRefusals: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of any visa refusals"
                  />
                </FormField>

                <FormField id="uk-overstaysRemovals" label="Overstays or removals">
                  <textarea
                    id="uk-overstaysRemovals"
                    value={formData.overstaysRemovals}
                    onChange={(e) => setFormData({ ...formData, overstaysRemovals: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of any overstays or removals"
                  />
                </FormField>
              </div>
            </div>
          </div>

          <div className="form-modal-light__disclaimer">
            <h3>DISCLAIMER:</h3>
            <p>
              BT² provides visa application assistance only and does not guarantee approval.
              All decisions are made solely by the relevant issuing authority.
            </p>
          </div>

          <div className="form-modal-light__declaration">
            <h3>IMPORTANT DECLARATION & AUTHORISATION:</h3>
            <p>
              I confirm that all information provided is true, complete, and accurate. I understand that false, misleading,
              or incomplete information may result in refusal, delays, or bans. I authorise BT² – Bookings | Transport | Travel
              to prepare and submit applications on my behalf.
            </p>
            <label className="flex items-start gap-2 cursor-pointer mt-3">
              <input
                type="checkbox"
                checked={formData.declarationAccepted}
                onChange={(e) => setFormData({ ...formData, declarationAccepted: e.target.checked })}
                className="mt-1"
                required
              />
              <span className="text-sm">
                I accept the declaration and authorisation <span className="form-modal-light__required">*</span>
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
              className="form-modal-light__btn-primary"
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
