import { useState, useEffect, useCallback, useRef } from 'react'
import { apiFetch } from '../../config/api'
import { useToast } from '../../contexts/ToastContext'

export function useFormDraft({
  formType,
  formData,
  open,
  user,
  submitted,
  draftId,
  calculateProgress,
  getFormDataForSave,
  shouldAutoSave,
}) {
  const { showToast } = useToast()
  const [currentDraftId, setCurrentDraftId] = useState(draftId ?? null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    if (draftId) setCurrentDraftId(draftId)
  }, [draftId])

  const loadDraft = useCallback(async (id) => {
    try {
      const response = await apiFetch(`/api/form-drafts/${id}`)
      if (response.ok) return response.json()
      if (response.status === 401 || response.status === 403) {
        showToast('Unable to load saved form', 'error')
      }
    } catch (error) {
      console.error('Failed to load draft:', error)
    }
    return null
  }, [showToast])

  const saveDraft = useCallback(
    async (silent = false) => {
      if (!user) {
        if (!silent) showToast('Please log in to save your form progress', 'error')
        return false
      }
      if (savingRef.current) return false

      savingRef.current = true
      setSaving(true)
      try {
        const dataToSave = getFormDataForSave ? getFormDataForSave() : formData
        const payload = {
          userId: user.id,
          formType,
          formData: dataToSave,
          progressPercent: calculateProgress(),
        }
        const url = currentDraftId ? `/api/form-drafts/${currentDraftId}` : '/api/form-drafts'
        const method = currentDraftId ? 'PUT' : 'POST'
        const response = await apiFetch(url, { method, body: JSON.stringify(payload) })

        if (response.ok) {
          const data = await response.json()
          setCurrentDraftId(data.id)
          if (!silent) showToast('Form progress saved!')
          return true
        }
        const err = await response.json().catch(() => ({}))
        if (!silent) showToast(err.error || 'Failed to save draft', 'error')
      } catch (error) {
        console.error('Save draft error:', error)
        if (!silent) showToast('Network error. Please try again.', 'error')
      } finally {
        savingRef.current = false
        setSaving(false)
      }
      return false
    },
    [user, formType, formData, getFormDataForSave, calculateProgress, currentDraftId, showToast]
  )

  const markDraftSubmitted = useCallback(async () => {
    if (!currentDraftId) return
    try {
      await apiFetch(`/api/form-drafts/${currentDraftId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'submitted' }),
      })
    } catch (error) {
      console.error('Failed to update draft status:', error)
    }
  }, [currentDraftId])

  useEffect(() => {
    if (!open || !user || submitted) return
    const interval = setInterval(() => {
      if (shouldAutoSave?.(formData)) saveDraft(true)
    }, 30000)
    return () => clearInterval(interval)
  }, [open, user, submitted, formData, saveDraft, shouldAutoSave])

  return {
    currentDraftId,
    setCurrentDraftId,
    saving,
    saveDraft,
    loadDraft,
    markDraftSubmitted,
  }
}
