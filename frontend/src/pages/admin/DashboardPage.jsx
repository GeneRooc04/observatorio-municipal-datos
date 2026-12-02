import { useEffect, useState } from 'react'

import { apiRequest } from '../../lib/api'
import Alert from '../../components/Alert'

const PERIOD_OPTIONS = [
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'year', label: 'Este año' },
]

const AUTO_REFRESH_MS = 30000

const BAR_COLORS = ['var(--navy-900)', 'var(--navy-700)', 'var(--navy-600)', 'var(--cyan-300)']

function formatShortDate(isoDay) {
  const date = new Date(`${isoDay}T00:00:00`)
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(date)
}

function periodCaption(period) {
  if (period === '7d') return 'Últimos 7 días'
  if (period === 'year') return 'Este año'
  return 'Últimos 30 días'
}

function DailyResponsesChart({ data }) {
  if (!data || data.length === 0) {
    return <p className="mq-empty">Todavía no hay datos.</p>
  }

  const width = 600
  const height = 160
  const padding = 8
  const maxValue = Math.max(1, ...data.map((point) => point.total))
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0

  const points = data.map((point, index) => ({
    x: padding + index * stepX,
    y: height - padding - (point.total / maxValue) * (height - padding * 2),
  }))

  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
  const lastPoint = points[points.length - 1]
  const areaPath = `${linePath} L ${lastPoint.x.toFixed(1)} ${height - padding} L ${points[0].x.toFixed(1)} ${height - padding} Z`

  const midIndex = Math.floor((data.length - 1) / 2)
  const lastPointPercentX = (lastPoint.x / width) * 100
  const lastPointPercentY = (lastPoint.y / height) * 100

  return (
    <div className="dash-chart">
      <div className="dash-chart-plot">
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="dash-chart-svg" aria-hidden="true">
          <path d={areaPath} className="dash-chart-area" />
          <path d={linePath} className="dash-chart-line" />
        </svg>
        <span
          className="dash-chart-dot"
          style={{ left: `${lastPointPercentX}%`, top: `${lastPointPercentY}%` }}
        />
      </div>
      <div className="dash-chart-labels">
        <span>{formatShortDate(data[0].day)}</span>
        {data.length > 2 && <span>{formatShortDate(data[midIndex].day)}</span>}
        <span>{formatShortDate(data[data.length - 1].day)}</span>
      </div>
    </div>
  )
}

function DashboardPage({ token }) {
  const [period, setPeriod] = useState('30d')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    function refresh(showLoading) {
      if (showLoading) setLoading(true)

      return apiRequest(`/api/dashboard?period=${period}`, { token })
        .then((result) => {
          if (!cancelled) setData(result)
        })
        .catch((err) => {
          if (!cancelled && showLoading) setError(err.message)
        })
        .finally(() => {
          if (!cancelled && showLoading) setLoading(false)
        })
    }

    refresh(true)

    // Refresco silencioso en segundo plano: en caso de que la encuesta se
    // responda desde otro dispositivo, los datos se ponen al día solos
    // aunque no llegue el aviso instantáneo de abajo.
    const intervalId = setInterval(() => refresh(false), AUTO_REFRESH_MS)

    // Aviso instantáneo: cuando alguien envía una respuesta desde la
    // encuesta pública (misma pestaña, otra pestaña o el iframe embebido en
    // este mismo navegador), se refresca al toque en vez de esperar al poll.
    let channel
    try {
      channel = new BroadcastChannel('observatorio-respuestas')
      channel.onmessage = () => refresh(false)
    } catch {
      channel = null
    }

    return () => {
      cancelled = true
      clearInterval(intervalId)
      channel?.close()
    }
  }, [period, token])

  if (error) {
    return (
      <section className="dash-page">
        <Alert type="error">{error}</Alert>
      </section>
    )
  }

  if (!data) {
    return (
      <section className="dash-page">
        <p>Cargando...</p>
      </section>
    )
  }

  const maxBar = Math.max(1, ...data.barList.map((item) => item.total))
  const caption = data.departamento
    ? `Municipalidad de Palmares · ${data.departamento.nombre}`
    : 'Municipalidad de Palmares'

  return (
    <section className="dash-page">
      <header className="dash-header">
        <div>
          <p className="dash-header-caption">{caption}</p>
          <h1>Panel de control</h1>
        </div>

        <div className="dash-header-actions">
          <div className="dash-period-pills">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`dash-period-pill ${period === option.value ? 'is-active' : ''}`}
                onClick={() => setPeriod(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className={`dash-content ${loading ? 'dash-loading' : ''}`}>
        <div className="dash-stats">
          {data.stats.map((stat) => (
            <div
              className={`dash-stat-card ${stat.label === 'Preguntas activas' ? 'is-accent' : ''}`}
              key={stat.label}
            >
              <div className="dash-stat-top">
                <strong className="dash-stat-value">{stat.value}</strong>
                {stat.badge && <span className="dash-stat-badge">▲ {stat.badge}</span>}
              </div>
              <span className="dash-stat-label">{stat.label}</span>
              {stat.subtitle && <span className="dash-stat-subtitle">{stat.subtitle}</span>}
            </div>
          ))}
        </div>

        <div className="dash-grid">
          <div className="admin-report-card">
            <div className="dash-chart-card-header">
              <h3>Respuestas por día</h3>
              <span className="dash-chart-period">{periodCaption(period)}</span>
            </div>
            <DailyResponsesChart data={data.dailyResponses} />
          </div>

          <div className="admin-report-card">
            <h3>{data.barListTitle}</h3>
            {data.barList.length === 0 ? (
              <p className="mq-empty">Todavía no hay datos.</p>
            ) : (
              <div className="mq-bars">
                {data.barList.map((item, index) => (
                  <div className="mq-bar-row" key={`${index}-${item.label}`}>
                    <div className="mq-bar-label">
                      <span className="dash-bar-text" title={item.label}>{item.label}</span>
                      <div className="mq-bar-track">
                        <div
                          className="mq-bar-fill"
                          style={{
                            width: `${Math.round((item.total / maxBar) * 100)}%`,
                            backgroundColor: BAR_COLORS[index % BAR_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                    <span className="mq-bar-value">{item.total}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default DashboardPage
