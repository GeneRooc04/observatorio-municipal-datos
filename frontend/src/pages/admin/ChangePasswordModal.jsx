import { useState } from 'react'

import { apiRequest } from '../../lib/api'
import Modal from '../../components/Modal'
import PasswordInput from '../../components/PasswordInput'
import Alert from '../../components/Alert'
import '../../styles/ChangePasswordModal.css'

const REQUIREMENTS = [
  { label: 'Mínimo 8 caracteres', test: (pw) => pw.length >= 8 },
  { label: 'Al menos una letra mayúscula', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'Al menos una letra minúscula', test: (pw) => /[a-z]/.test(pw) },
  { label: 'Al menos un número', test: (pw) => /[0-9]/.test(pw) },
  { label: 'Al menos un carácter especial (@$!%*?&)', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
]

function StatusIcon({ met }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {met ? <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="8" cy="8" r="6" />}
    </svg>
  )
}

function ChangePasswordModal({ token, onClose, onPasswordChanged }) {
  const [contrasenaActual, setContrasenaActual] = useState('')
  const [nuevaContrasena, setNuevaContrasena] = useState('')
  const [confirmarContrasena, setConfirmarContrasena] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const meetsAllRequirements = REQUIREMENTS.every((requirement) => requirement.test(nuevaContrasena))
  const passwordsMatch = confirmarContrasena.length > 0 && nuevaContrasena === confirmarContrasena
  const canSubmit = contrasenaActual.length > 0 && meetsAllRequirements && passwordsMatch

  async function handleSubmit(event) {
    event.preventDefault()

    if (!canSubmit) {
      return
    }

    setError('')
    setLoading(true)

    try {
      const payload = await apiRequest('/api/perfil/password', {
        token,
        method: 'PUT',
        body: JSON.stringify({ contrasena_actual: contrasenaActual, nueva_contrasena: nuevaContrasena }),
      })

      // Al cambiar la contraseña la sesión anterior caduca: se usa la nueva.
      onPasswordChanged?.(payload)
      setSuccess(true)
      setTimeout(onClose, 900)
    } catch (err) {
      setError(err.message || 'No se pudo cambiar la contraseña')
      setLoading(false)
    }
  }

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      <form className="password-modal-form" onSubmit={handleSubmit}>
        <PasswordInput
          id="contrasena-actual"
          label="Contraseña actual"
          value={contrasenaActual}
          onChange={(event) => setContrasenaActual(event.target.value)}
          autoComplete="current-password"
          disabled={success}
          required
        />

        <PasswordInput
          id="nueva-contrasena"
          label="Nueva contraseña"
          value={nuevaContrasena}
          onChange={(event) => setNuevaContrasena(event.target.value)}
          autoComplete="new-password"
          disabled={success}
          required
        />

        <div className="password-requirements">
          <p className="password-requirements-title">Requisitos de contraseña:</p>
          <ul>
            {REQUIREMENTS.map((requirement) => {
              const met = requirement.test(nuevaContrasena)
              return (
                <li key={requirement.label} className={met ? 'is-met' : ''}>
                  <StatusIcon met={met} />
                  {requirement.label}
                </li>
              )
            })}
          </ul>
        </div>

        <PasswordInput
          id="confirmar-contrasena"
          label="Confirmar nueva contraseña"
          value={confirmarContrasena}
          onChange={(event) => setConfirmarContrasena(event.target.value)}
          autoComplete="new-password"
          disabled={success}
          required
        />

        {confirmarContrasena.length > 0 && (
          <p className={`password-match ${passwordsMatch ? 'is-match' : 'is-mismatch'}`}>
            <StatusIcon met={passwordsMatch} />
            {passwordsMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}
          </p>
        )}

        {error && <Alert type="error">{error}</Alert>}
        {success && <Alert type="success">Contraseña actualizada</Alert>}

        <div className="admin-form-actions">
          <button type="button" className="admin-secondary-button" onClick={onClose} disabled={loading}>
            Cancelar
          </button>
          <button type="submit" className="admin-primary-button" disabled={!canSubmit || loading || success}>
            {loading ? 'Cambiando...' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default ChangePasswordModal
