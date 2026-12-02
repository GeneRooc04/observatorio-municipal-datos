import { useState } from 'react'

import Alert from '../../components/Alert'
import '../../styles/LoginPage.css'
import logo from '../../assets/logo.png'

const CEDULA_PATTERN = /^[0-9]{9}$/
const SUCCESS_DISPLAY_MS = 700

function LoginPage({ onLogin, onLoginSuccess, onForgotPassword }) {
  const [cedula, setCedula] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    const faltaCedula = !String(cedula || '').trim()
    const faltaContrasena = !contrasena

    if (faltaCedula && faltaContrasena) {
      setError('Digite su cédula y contraseña')
      return
    }

    if (faltaCedula) {
      setError('Digite su cédula')
      return
    }

    if (faltaContrasena) {
      setError('Digite su contraseña')
      return
    }

    if (!CEDULA_PATTERN.test(String(cedula).trim())) {
      setError('La cédula debe tener 9 dígitos')
      return
    }

    setLoading(true)
    setError('')

    try {
      const payload = await onLogin({ cedula, contrasena })
      setSuccess(true)
      setTimeout(() => onLoginSuccess(payload), SUCCESS_DISPLAY_MS)
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión')
      setLoading(false)
      setCedula('')
      setContrasena('')
    }
  }

  return (
    <div className="login-shell">
      <section className="login-card">
        <img src={logo} alt="Observatorio Municipal" className="login-brand-logo" />

        <h1 className="login-title">Iniciar sesión</h1>

        <form className="login-form" onSubmit={handleSubmit} noValidate autoComplete="off">
          <label className="login-field">
            <span className="login-label">Cédula</span>
            <input
              type="text"
              className="login-input"
              inputMode="numeric"
              value={cedula}
              onChange={(event) => setCedula(event.target.value)}
              autoComplete="off"
              disabled={success}
              required
            />
          </label>

          <label className="login-field">
            <span className="login-label">Contraseña</span>
            <input
              type="password"
              className="login-input"
              value={contrasena}
              onChange={(event) => setContrasena(event.target.value)}
              autoComplete="new-password"
              disabled={success}
              required
            />
          </label>

          {error && <Alert type="error">{error}</Alert>}

          {success && <Alert type="success">Inicio de sesión exitoso.</Alert>}

          <button
            type="submit"
            className={`login-submit${loading ? ' is-loading' : ''}`}
            disabled={loading || success}
          >
            {loading ? (
              <>
                <span className="login-spinner" aria-hidden="true" />
                Enviando...
              </>
            ) : (
              'Ingresar'
            )}
          </button>

          <button type="button" className="login-link" onClick={onForgotPassword} disabled={success}>
            ¿Olvidó su contraseña?
          </button>
        </form>
      </section>
    </div>
  )
}

export default LoginPage
