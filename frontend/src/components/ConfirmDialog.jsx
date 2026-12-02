import { useEffect } from 'react'

import '../styles/ConfirmDialog.css'

function ConfirmDialog({ message, confirmLabel = 'Aceptar', cancelLabel = 'Cancelar', onConfirm, onCancel }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCancel()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [onCancel])

  return (
    <div
      className="confirm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel()
        }
      }}
    >
      <div className="confirm-card" role="alertdialog" aria-modal="true" aria-label={message}>
        <p className="confirm-message">{message}</p>
        <div className="confirm-actions">
          <button type="button" className="admin-secondary-button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="admin-danger-button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmDialog
