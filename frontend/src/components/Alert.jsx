import { useEffect, useState } from 'react'

import '../styles/Alert.css'

const ALERT_DISPLAY_MS = 5000

const ICONS = {
  info: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5" strokeLinecap="round" />
      <circle cx="10" cy="6.2" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  ),
  success: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="10" cy="10" r="8" />
      <path d="M6.5 10.2l2.3 2.3 4.7-4.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M10 2.8 18 16.5H2z" strokeLinejoin="round" />
      <path d="M10 8.3v3.6" strokeLinecap="round" />
      <circle cx="10" cy="14.2" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="10" cy="10" r="8" />
      <path d="M7.3 7.3l5.4 5.4M12.7 7.3l-5.4 5.4" strokeLinecap="round" />
    </svg>
  ),
  danger: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="10" cy="10" r="8" />
      <path d="M7.3 7.3l5.4 5.4M12.7 7.3l-5.4 5.4" strokeLinecap="round" />
    </svg>
  ),
  neutral: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="10" cy="10" r="8" />
      <path d="M6.5 10h7" strokeLinecap="round" />
    </svg>
  ),
}

function Alert({ type = 'neutral', children, role }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    setVisible(true)
    const timeoutId = setTimeout(() => setVisible(false), ALERT_DISPLAY_MS)

    return () => clearTimeout(timeoutId)
  }, [type, children])

  if (!children || !visible) {
    return null
  }

  return (
    <div className={`alert alert-${type}`} role={role || (type === 'error' ? 'alert' : 'status')}>
      <span className="alert-icon" aria-hidden="true">
        {ICONS[type] || ICONS.neutral}
      </span>
      <span className="alert-text">{children}</span>
    </div>
  )
}

export default Alert
