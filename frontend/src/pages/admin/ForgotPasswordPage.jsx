import { useState } from 'react'

import { apiRequest } from '../../lib/api'
import Alert from '../../components/Alert'

const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/

function ForgotPasswordPage({ onBackToLogin }) {
  const [step, setStep] = useState('request')
  const [correo, setCorreo] = useState('')
  const [codigo, setCodigo] = useState('')
  const [nuevaContrasena, setNuevaContrasena] = useState('')
  const [confirmarContrasena, setConfirmarContrasena] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)

  async function handleRequestCode(event) {
    event.preventDefault()
    setLoading(true)
    setFeedback(null)

    try {
      const payload = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ correo }),
      })

      setFeedback({ type: 'success', text: payload.message })
      setStep('reset')
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'No se pudo enviar el código' })
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    setFeedback(null)

    if (nuevaContrasena !== confirmarContrasena) {
      setFeedback({ type: 'error', text: 'Las contraseñas no coinciden' })
      return
    }

    if (!PASSWORD_POLICY.test(nuevaContrasena)) {
      setFeedback({
        type: 'error',
        text: 'La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula, número y símbolo especial',
      })
      return
    }

    setLoading(true)

    try {
      const payload = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ correo, codigo, nueva_contrasena: nuevaContrasena }),
      })

      setFeedback({ type: 'success', text: payload.message })
      setStep('done')
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'No se pudo cambiar la contraseña' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-auth-shell">
      <section className="admin-auth-card">
        <h1 className="admin-login-title">Recuperar contraseña</h1>

        {step === 'request' && (
          <form className="admin-form" onSubmit={handleRequestCode}>
            <label>
              Correo electrónico
              <input type="email" value={correo} onChange={(event) => setCorreo(event.target.value)} required />
            </label>

            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

            <div className="admin-actions">
              <button type="submit" className="admin-primary-button" disabled={loading}>
                {loading ? 'Enviando...' : 'Enviar código'}
              </button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form className="admin-form" onSubmit={handleResetPassword}>
            <label>
              Código de 6 dígitos
              <input
                value={codigo}
                onChange={(event) => setCodigo(event.target.value)}
                inputMode="numeric"
                maxLength={6}
                required
              />
            </label>

            <label>
              Nueva contraseña
              <input
                type="password"
                value={nuevaContrasena}
                onChange={(event) => setNuevaContrasena(event.target.value)}
                required
              />
            </label>

            <label>
              Confirmar contraseña
              <input
                type="password"
                value={confirmarContrasena}
                onChange={(event) => setConfirmarContrasena(event.target.value)}
                required
              />
            </label>

            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

            <div className="admin-actions">
              <button type="submit" className="admin-primary-button" disabled={loading}>
                {loading ? 'Cambiando...' : 'Cambiar contraseña'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

        <button type="button" className="admin-auth-link" onClick={onBackToLogin}>
          Volver a iniciar sesión
        </button>
      </section>
    </div>
  )
}

export default ForgotPasswordPage
