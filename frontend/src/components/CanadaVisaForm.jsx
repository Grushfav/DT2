import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import FormModal from './forms/FormModal'
import { FormField, FormFooter, FORM_INPUT_CLASS, FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from './forms/FormField'
import { useFormDraft } from './forms/useFormDraft'
import { submitStructuredLead, canadaVisaNotes } from './forms/applicationFormHelpers'
import { isValidPhone, isValidEmail } from '../utils/formValidation'

const INITIAL_FORM_DATA = {
  fullName: '',
  citizenships: '',
  maritalStatus: '',
  spouseChildrenDetails: '',
  countriesVisited: '',
  previousCanadianVisa: '',
  currentEmployer: '',
  lengthOfEmployment: '',
  approvedLeaveDates: '',
  propertyOrBusiness: '',
  bankName: '',
  accountType: '',
  averageBalance: '',
  otherAssets: '',
  declarationAccepted: false,
}

export default function CanadaVisaForm({ open, onClose, draftId = null }) {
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
    const requiredFields = ['fullName', 'citizenships', 'maritalStatus', 'currentEmployer', 'bankName', 'accountType']
    const optionalFields = [
      'spouseChildrenDetails', 'countriesVisited', 'previousCanadianVisa', 'lengthOfEmployment',
      'approvedLeaveDates', 'propertyOrBusiness', 'averageBalance', 'otherAssets',
    ]

    const requiredFilled = requiredFields.filter((field) => formData[field]?.trim()).length
    const optionalFilled = optionalFields.filter((field) => formData[field]?.trim()).length

    return Math.round((requiredFilled / requiredFields.length) * 70 + (optionalFilled / optionalFields.length) * 30)
  }, [formData])

  const { currentDraftId, saving, saveDraft, loadDraft, markDraftSubmitted } = useFormDraft({
    formType: 'canada_visa',
    formData,
    open,
    user,
    submitted,
    draftId,
    calculateProgress,
    shouldAutoSave: (data) =>
      !!(data.fullName?.trim() || data.currentEmployer?.trim() || data.bankName?.trim()),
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
        service: 'Canada Visitor Visa',
        notes: canadaVisaNotes(formData),
        userId: user?.id || null,
        formPayload: {
          type: 'canada_visa',
          service: 'Canada Visitor Visa',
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
      title={submitted ? undefined : 'BT² Canada Visitor Visa – Full Client Intake Form'}
      subtitle={submitted ? undefined : 'Please fill out all required fields'}
    >
      {submitted ? (
        <div className="form-modal-light__success">
          <div className="text-4xl mb-2">✅</div>
          <h3 className="text-xl font-semibold text-slate-800">Application Submitted!</h3>
          <p className="mt-2 text-slate-600">
            Thank you for submitting your Canada Visitor Visa application. A BT² specialist will review your information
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
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Personal & Family</h3>
              <div className="space-y-4">
                <FormField id="canada-fullName" label="Full name" required>
                  <input
                    id="canada-fullName"
                    required
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Enter your full name"
                  />
                </FormField>

                <FormField id="canada-citizenships" label="Citizenship(s)" required>
                  <input
                    id="canada-citizenships"
                    required
                    type="text"
                    value={formData.citizenships}
                    onChange={(e) => setFormData({ ...formData, citizenships: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="e.g., Jamaican, Canadian"
                  />
                </FormField>

                <FormField id="canada-maritalStatus" label="Marital status" required>
                  <select
                    id="canada-maritalStatus"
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
                    <option value="Common-law">Common-law</option>
                  </select>
                </FormField>

                <FormField id="canada-spouseChildrenDetails" label="Spouse & children details">
                  <textarea
                    id="canada-spouseChildrenDetails"
                    value={formData.spouseChildrenDetails}
                    onChange={(e) => setFormData({ ...formData, spouseChildrenDetails: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={3}
                    placeholder="Names, ages, and relationship"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Travel History</h3>
              <div className="space-y-4">
                <FormField id="canada-countriesVisited" label="Countries visited last 10 years">
                  <textarea
                    id="canada-countriesVisited"
                    value={formData.countriesVisited}
                    onChange={(e) => setFormData({ ...formData, countriesVisited: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="List countries and dates"
                  />
                </FormField>

                <FormField id="canada-previousCanadianVisa" label="Previous Canadian visa or refusal">
                  <textarea
                    id="canada-previousCanadianVisa"
                    value={formData.previousCanadianVisa}
                    onChange={(e) => setFormData({ ...formData, previousCanadianVisa: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of previous applications"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Employment & Ties</h3>
              <div className="space-y-4">
                <FormField id="canada-currentEmployer" label="Current employer" required>
                  <input
                    id="canada-currentEmployer"
                    required
                    type="text"
                    value={formData.currentEmployer}
                    onChange={(e) => setFormData({ ...formData, currentEmployer: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Company name"
                  />
                </FormField>

                <FormField id="canada-lengthOfEmployment" label="Length of employment">
                  <input
                    id="canada-lengthOfEmployment"
                    type="text"
                    value={formData.lengthOfEmployment}
                    onChange={(e) => setFormData({ ...formData, lengthOfEmployment: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="e.g., 5 years"
                  />
                </FormField>

                <FormField id="canada-approvedLeaveDates" label="Approved leave dates">
                  <input
                    id="canada-approvedLeaveDates"
                    type="text"
                    value={formData.approvedLeaveDates}
                    onChange={(e) => setFormData({ ...formData, approvedLeaveDates: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="e.g., Dec 15, 2024 - Jan 5, 2025"
                  />
                </FormField>

                <FormField id="canada-propertyOrBusiness" label="Property or business owned">
                  <textarea
                    id="canada-propertyOrBusiness"
                    value={formData.propertyOrBusiness}
                    onChange={(e) => setFormData({ ...formData, propertyOrBusiness: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Details of property or business ownership"
                  />
                </FormField>
              </div>
            </div>

            <div className="border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Financial Information</h3>
              <div className="space-y-4">
                <FormField id="canada-bankName" label="Bank name" required>
                  <input
                    id="canada-bankName"
                    required
                    type="text"
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Bank name"
                  />
                </FormField>

                <FormField id="canada-accountType" label="Account type" required>
                  <select
                    id="canada-accountType"
                    required
                    value={formData.accountType}
                    onChange={(e) => setFormData({ ...formData, accountType: e.target.value })}
                    className={FORM_SELECT_CLASS}
                  >
                    <option value="">Select account type</option>
                    <option value="Checking">Checking</option>
                    <option value="Savings">Savings</option>
                    <option value="Investment">Investment</option>
                    <option value="Other">Other</option>
                  </select>
                </FormField>

                <FormField id="canada-averageBalance" label="Average balance (6 months)">
                  <input
                    id="canada-averageBalance"
                    type="text"
                    value={formData.averageBalance}
                    onChange={(e) => setFormData({ ...formData, averageBalance: e.target.value })}
                    className={FORM_INPUT_CLASS}
                    placeholder="Amount in CAD"
                  />
                </FormField>

                <FormField id="canada-otherAssets" label="Other assets">
                  <textarea
                    id="canada-otherAssets"
                    value={formData.otherAssets}
                    onChange={(e) => setFormData({ ...formData, otherAssets: e.target.value })}
                    className={FORM_TEXTAREA_CLASS}
                    rows={2}
                    placeholder="Investments, property, vehicles, etc."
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
