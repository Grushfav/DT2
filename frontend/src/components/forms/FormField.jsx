import React from 'react'

export const FORM_INPUT_CLASS = 'form-modal-light__input'
export const FORM_SELECT_CLASS = 'form-modal-light__select'
export const FORM_TEXTAREA_CLASS = 'form-modal-light__textarea'

export function FormField({ id, label, required, children, hint }) {
  return (
    <div className="form-modal-light__field">
      {label && (
        <label htmlFor={id} className="form-modal-light__label">
          {label}
          {required && <span className="form-modal-light__required"> *</span>}
        </label>
      )}
      {children}
      {hint && <p className="form-modal-light__hint">{hint}</p>}
    </div>
  )
}

export function FormFooter({ progress, saving, currentDraftId, onSaveDraft, user, children }) {
  return (
    <div className="form-modal-light__footer">
      <div className="form-modal-light__actions">{children}</div>
      {user && (
        <div className="form-modal-light__draft-row">
          {typeof progress === 'number' && <span>Progress: {progress}%</span>}
          <button
            type="button"
            onClick={() => onSaveDraft(false)}
            disabled={saving}
            className="form-modal-light__save-link"
          >
            {saving ? 'Saving...' : currentDraftId ? 'Update saved' : 'Save progress'}
          </button>
        </div>
      )}
    </div>
  )
}
