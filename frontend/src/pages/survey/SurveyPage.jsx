import { useCallback, useEffect, useRef, useState } from 'react'

import { publicRequest } from '../../lib/publicApi'
import Alert from '../../components/Alert'
import '../../styles/SurveyPage.css'
import iconoEncuesta from '../../assets/survey-icon.png'

function SurveyPage() {
  const [pregunta, setPregunta] = useState(null)
  const [seleccion, setSeleccion] = useState('')
  const [seleccionMultiple, setSeleccionMultiple] = useState([])
  const [textoRespuesta, setTextoRespuesta] = useState('')
  const [estado, setEstado] = useState('loading')
  const [feedback, setFeedback] = useState(null)
  const requestController = useRef(null)

  const cargarPregunta = useCallback(async (excludeId = null) => {
    requestController.current?.abort()
    const controller = new AbortController()
    requestController.current = controller
    const query = excludeId ? `?exclude_id=${encodeURIComponent(excludeId)}` : ''

    setEstado('loading')
    setFeedback(null)

    try {
      const payload = await publicRequest(`/api/encuesta/aleatoria${query}`, {
        signal: controller.signal,
      })
      setPregunta(payload.pregunta)
      setSeleccion('')
      setSeleccionMultiple([])
      setTextoRespuesta('')
      setEstado('ready')
    } catch (error) {
      if (error.name === 'AbortError') {
        return
      }

      setPregunta(null)
      setEstado('error')
      setFeedback({ type: 'error', text: error.message || 'Error inesperado al cargar la encuesta' })
    }
  }, [])

  useEffect(() => {
    cargarPregunta()

    return () => requestController.current?.abort()
  }, [cargarPregunta])

  const esTextoLibre = pregunta?.tipo_respuesta === 'texto_libre'
  const esSeleccionMultiple = pregunta?.tipo_respuesta === 'opcion_multiple'

  function toggleSeleccionMultiple(opcionId) {
    setSeleccionMultiple((current) =>
      current.includes(opcionId) ? current.filter((id) => id !== opcionId) : [...current, opcionId],
    )
  }

  async function enviarRespuesta(event) {
    event.preventDefault()

    if (!pregunta) {
      return
    }

    if (esTextoLibre) {
      if (!textoRespuesta.trim()) {
        setFeedback({ type: 'warning', text: 'Escriba una respuesta para continuar' })
        return
      }
    } else if (esSeleccionMultiple) {
      if (seleccionMultiple.length === 0) {
        setFeedback({ type: 'warning', text: 'Seleccione al menos una opción para continuar' })
        return
      }
    } else if (!seleccion) {
      setFeedback({ type: 'warning', text: 'Seleccione una opción para continuar' })
      return
    }

    setEstado('submitting')
    setFeedback(null)

    try {
      await publicRequest('/api/encuesta/respuesta', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          esTextoLibre
            ? { pregunta_id: pregunta.id, respuesta_texto: textoRespuesta.trim() }
            : esSeleccionMultiple
              ? { pregunta_id: pregunta.id, opcion_ids: seleccionMultiple }
              : { pregunta_id: pregunta.id, opcion_id: Number(seleccion) },
        ),
      })

      setEstado('submitted')

      try {
        const channel = new BroadcastChannel('observatorio-respuestas')
        channel.postMessage({ type: 'respuesta-guardada' })
        channel.close()
      } catch {
        // El navegador no soporta BroadcastChannel; el panel de control
        // igual se pone al día por su refresco periódico.
      }
    } catch (error) {
      setEstado('ready')
      setFeedback({ type: 'error', text: error.message || 'Error inesperado al registrar la respuesta' })
    }
  }

  function recargarPregunta() {
    cargarPregunta(pregunta?.id)
  }

  return (
    <main className="survey-shell">
      <section className="survey-card" aria-live="polite">
        <header className="survey-header">
          <span className="survey-badge" aria-hidden="true">
            <img src={iconoEncuesta} alt="" className="survey-badge-img" />
          </span>
          <div>
            <h1>Observatorio Municipal de Datos</h1>
            <p>Participación ciudadana</p>
          </div>
        </header>

        {estado === 'loading' && <div className="survey-status">Cargando pregunta...</div>}

        {estado === 'error' && (
          <div className="survey-empty">
            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}
            <button type="button" onClick={recargarPregunta} className="survey-secondary-button">
              Intentar de nuevo
            </button>
          </div>
        )}

        {estado === 'submitted' && (
          <div className="survey-empty">
            <Alert type="success">Gracias. Su respuesta fue registrada.</Alert>
            <button type="button" onClick={recargarPregunta} className="survey-secondary-button">
              Mostrar otra pregunta
            </button>
          </div>
        )}

        {estado === 'ready' && pregunta && (
          <form className="survey-form" onSubmit={enviarRespuesta}>
            <div className="survey-question">
              <span className="survey-context">{pregunta.departamento}</span>
              <h2>{pregunta.texto}</h2>
            </div>

            {esTextoLibre ? (
              <textarea
                className="survey-textarea"
                value={textoRespuesta}
                onChange={(event) => setTextoRespuesta(event.target.value)}
                placeholder="Escriba su respuesta aquí..."
                rows={5}
                maxLength={1000}
                aria-label="Su respuesta"
              />
            ) : esSeleccionMultiple ? (
              <div className="survey-options" role="group" aria-label="Opciones de respuesta">
                {pregunta.opciones.map((opcion) => (
                  <label key={opcion.id} className="survey-option">
                    <input
                      type="checkbox"
                      value={opcion.id}
                      checked={seleccionMultiple.includes(opcion.id)}
                      onChange={() => toggleSeleccionMultiple(opcion.id)}
                    />
                    <span>{opcion.texto}</span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="survey-options" role="radiogroup" aria-label="Opciones de respuesta">
                {pregunta.opciones.map((opcion) => (
                  <label key={opcion.id} className="survey-option">
                    <input
                      type="radio"
                      name="respuesta"
                      value={opcion.id}
                      checked={seleccion === String(opcion.id)}
                      onChange={(event) => setSeleccion(event.target.value)}
                    />
                    <span>{opcion.texto}</span>
                  </label>
                ))}
              </div>
            )}

            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

            <div className="survey-actions">
              <button type="submit" className="survey-primary-button" disabled={estado === 'submitting'}>
                {estado === 'submitting' ? 'Registrando...' : 'Enviar respuesta'}
              </button>
              <button type="button" onClick={recargarPregunta} className="survey-secondary-button">
                Cambiar pregunta
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  )
}

export default SurveyPage
