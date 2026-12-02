import { useState } from 'react'

import '../styles/PasswordInput.css'

function PasswordInput({ id, label, value, onChange, autoComplete, required, disabled }) {
  const [visible, setVisible] = useState(false)

  return (
    <label className="password-field" htmlFor={id}>
      <span className="password-field-label">{label}</span>
      <div className="password-field-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {visible ? (
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6Z" strokeLinejoin="round" />
              <circle cx="10" cy="10" r="2.4" />
              <path d="M3 3l14 14" />
            </svg>
          ) : (
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6Z" strokeLinejoin="round" />
              <circle cx="10" cy="10" r="2.4" />
            </svg>
          )}
        </button>
      </div>
    </label>
  )
}

export default PasswordInput
