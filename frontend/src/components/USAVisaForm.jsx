import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import FormModal from './forms/FormModal'
import { FormField, FormFooter, FORM_INPUT_CLASS, FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { useFormDraft } from './forms/useFormDraft'
import { submitStructuredLead, usaVisaNotes } from './forms/applicationFormHelpers'
import { isValidPhone, isValidEmail } from '../utils/formValidation'

const INITIAL_FORM_DATA = {
  fullName: '',
  allNamesUsed: '',
  dateOfBirth: '',
  placeOfBirth: '',
  otherCitizenships: '',
  nationalIdNumber: '',
  socialMediaHandles: '',
  previousUSTravel: '',
  usRefusalsOverstays: '',
  countriesVisited: '',
  currentEmployerName: '',
  currentEmployerAddress: '',
  jobTitle: '',
  jobDuties: '',
  monthlyIncome: '',
  previousEmployers: '',
  arrestsConvictions: '',
  immigrationViolations: '',
  militaryService: '',
  declarationAccepted: false,
}

export default function USAVisaForm({ open, onClose, draftId = null }) {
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
    const requiredFields = ['fullName', 'dateOfBirth', 'placeOfBirth', 'currentEmployerName', 'jobTitle']
    const optionalFields = [
      'allNamesUsed', 'otherCitizenships', 'nationalIdNumber', 'socialMediaHandles', 'previousUSTravel',
      'usRefusalsOverstays', 'countriesVisited', 'currentEmployerAddress', 'jobDuties', 'monthlyIncome',
      'previousEmployers', 'arrestsConvictions', 'immigrationViolations', 'militaryService',
    ]

    const requiredFilled = requiredFields.filter((field) => formData[field]?.trim()).length
    const optionalFilled = optionalFields.filter((field) => formData[field]?.trim()).length

    return Math.round((requiredFilled / requiredFields.length) * 70 + (optionalFilled / optionalFields.length) * 30)
  }, [formData])

  const { currentDraftId, saving, saveDraft, loadDraft, markDraftSubmitted } = useFormDraft({
    formType: 'usa_visa',
    formData,
    open,
    user,
    submitted,
    draftId,
    calculateProgress,
    shouldAutoSave: (data) =>
      !!(data.fullName?.trim() || data.currentEmployerName?.trim() || data.jobTitle?.trim()),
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
        service: 'USA Visa (DS-160)',
        notes: usaVisaNotes(formData),
        userId: user?.id || null,
        formPayload: {
          type: 'usa_visa',
          service: 'USA Visa (DS-160)',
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
      title={submitted ? undefined : 'BT² USA Visa (DS‑160) – Full Client Intake Form'}
      subtitle={submitted ? undefined : 'Please fill out all required fields'}
    >
      {submitted ? (
        <div className="form-modal-light__success">
          <div className="text-4xl mb-2">✅</div>
          <h3 className="text-xl font-semibold text-slate-800">Application Submitted!</h3>
          <p className="mt-2 text-slate-600">
            Thank you for submitting your USA Visa (DS-160) application. A BT² specialist will review your information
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
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Personal History</h3>
              <div className="space-y-4">
                <FormField id="usa-fullName" label="Full name (passport)" required>
                  <input
                    id="usa-fullName"
                    required
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Enter your full name as it appears on passport"
                  />
                </FormField>

                <FormField id="usa-allNamesUsed" label="All names ever used">
                  <textarea
                    id="usa-allNamesUsed"
                    value={formData.allNamesUsed}
                    onChange={(e) => setFormData({ ...formData, allNamesUsed: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Maiden names, previous names, aliases, etc."
                  />
                </FormField>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField id="usa-dateOfBirth" label="Date of birth" required>
                    <input
                      id="usa-dateOfBirth"
                      required
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className={FORM_INPUT_CLASS}
                    />
                  </FormField>
                  <FormField id="usa-placeOfBirth" label="Place of birth" required>
                    <input
                      id="usa-placeOfBirth"
                      required
                      type="text"
                      value={formData.placeOfBirth}
                      onChange={(e) => setFormData({ ...formData, placeOfBirth: e.target.value })}
                      className={FORM_INPUT_CLASS}
                      placeholder="City, Country"
                    />
                  </FormField>
                </div>

                <FormField id="usa-otherCitizenships" label="Other citizenships">
                  <input
                    id="usa-otherCitizenships"
                    type="text"
                    value={formData.otherCitizenships}
                    onChange={(e) => setFormData({ ...formData, otherCitizenships: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="List all citizenships"
                  />
                </FormField>

                <FormField id="usa-nationalIdNumber" label="National ID number">
                  <input
                    id="usa-nationalIdNumber"
                    type="text"
                    value={formData.nationalIdNumber}
                    onChange={(e) => setFormData({ ...formData, nationalIdNumber: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="National identification number"
                  />
                </FormField>

                <FormField id="usa-socialMediaHandles" label="Social media handles (last 5 years)">
                  <textarea
                    id="usa-socialMediaHandles"
                    value={formData.socialMediaHandles}
                    onChange={(e) => setFormData({ ...formData, socialMediaHandles: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Facebook, Twitter, Instagram, LinkedIn, etc."
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Travel History</h3>
              <div className="space-y-4">
                <FormField id="usa-previousUSTravel" label="Previous travel to USA (dates & visa type)">
                  <textarea
                    id="usa-previousUSTravel"
                    value={formData.previousUSTravel}
                    onChange={(e) => setFormData({ ...formData, previousUSTravel: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Dates, visa type, and purpose of visit"
                  />
                </FormField>

                <FormField id="usa-usRefusalsOverstays" label="US refusals or overstays (details)">
                  <textarea
                    id="usa-usRefusalsOverstays"
                    value={formData.usRefusalsOverstays}
                    onChange={(e) => setFormData({ ...formData, usRefusalsOverstays: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of any visa refusals or overstays"
                  />
                </FormField>

                <FormField id="usa-countriesVisited" label="Countries visited last 5 years">
                  <textarea
                    id="usa-countriesVisited"
                    value={formData.countriesVisited}
                    onChange={(e) => setFormData({ ...formData, countriesVisited: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="List countries and dates"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Employment History (5 years)</h3>
              <div className="space-y-4">
                <FormField id="usa-currentEmployerName" label="Current employer name & address" required>
                  <input
                    id="usa-currentEmployerName"
                    required
                    type="text"
                    value={formData.currentEmployerName}
                    onChange={(e) => setFormData({ ...formData, currentEmployerName: e.target.value })}
                    className={`${FORM_INPUT_CLASS} mb-2`}
                    placeholder="Employer name"
                  />
                  <textarea
                    value={formData.currentEmployerAddress}
                    onChange={(e) => setFormData({ ...formData, currentEmployerAddress: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Full employer address"
                  />
                </FormField>

                <FormField id="usa-jobTitle" label="Job title and duties" required>
                  <input
                    id="usa-jobTitle"
                    required
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    className={`${FORM_INPUT_CLASS} mb-2`}
                    placeholder="Job title"
                  />
                  <textarea
                    value={formData.jobDuties}
                    onChange={(e) => setFormData({ ...formData, jobDuties: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Describe your job duties and responsibilities"
                  />
                </FormField>

                <FormField id="usa-monthlyIncome" label="Monthly income">
                  <input
                    id="usa-monthlyIncome"
                    type="text"
                    value={formData.monthlyIncome}
                    onChange={(e) => setFormData({ ...formData, monthlyIncome: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Amount in local currency"
                  />
                </FormField>

                <FormField id="usa-previousEmployers" label="Previous employers (details)">
                  <textarea
                    id="usa-previousEmployers"
                    value={formData.previousEmployers}
                    onChange={(e) => setFormData({ ...formData, previousEmployers: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={3}
                    placeholder="Employer names, dates, and job titles for the last 5 years"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Security & Background</h3>
              <div className="space-y-4">
                <FormField id="usa-arrestsConvictions" label="Arrests or convictions">
                  <textarea
                    id="usa-arrestsConvictions"
                    value={formData.arrestsConvictions}
                    onChange={(e) => setFormData({ ...formData, arrestsConvictions: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of any arrests or convictions (if none, state 'None')"
                  />
                </FormField>

                <FormField id="usa-immigrationViolations" label="Immigration violations">
                  <textarea
                    id="usa-immigrationViolations"
                    value={formData.immigrationViolations}
                    onChange={(e) => setFormData({ ...formData, immigrationViolations: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of any immigration violations (if none, state 'None')"
                  />
                </FormField>

                <FormField id="usa-militaryService" label="Military / law enforcement service">
                  <textarea
                    id="usa-militaryService"
                    value={formData.militaryService}
                    onChange={(e) => setFormData({ ...formData, militaryService: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of military or law enforcement service (if none, state 'None')"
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
