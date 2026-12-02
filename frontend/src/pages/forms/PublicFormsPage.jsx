import { useEffect, useState } from 'react'

import { publicRequest as pedir } from '../../lib/publicApi'
import Alert from '../../components/Alert'
import iconoEncuesta from '../../assets/survey-icon.png'
import logoPdf from '../../assets/form-pdf.png'
import { descargarResultadosPdf } from './resultsPdf'
import '../../styles/SurveyPage.css'
import '../../styles/PublicFormsPage.css'

function avisarRespuestaGuardada() {
  try {
    const channel = new BroadcastChannel('observatorio-respuestas')
    channel.postMessage({ type: 'respuesta-guardada' })
    channel.close()
  } catch {
    // El navegador no soporta BroadcastChannel; el panel de control
    // igual se pone al día por su refresco periódico.
  }
}

function estaRespondida(pregunta, valor) {
  if (pregunta.tipo_respuesta === 'texto_libre') {
    return Boolean(valor?.trim())
  }

  if (pregunta.tipo_respuesta === 'opcion_multiple') {
    return Array.isArray(valor) && valor.length > 0
  }

  return Boolean(valor)
}

function armarRespuesta(pregunta, valor) {
  if (pregunta.tipo_respuesta === 'texto_libre') {
    return { pregunta_id: pregunta.id, respuesta_texto: valor.trim() }
  }

  if (pregunta.tipo_respuesta === 'opcion_multiple') {
    return { pregunta_id: pregunta.id, opcion_ids: valor }
  }

  return { pregunta_id: pregunta.id, opcion_id: Number(valor) }
}

function PreguntaFormulario({ pregunta, numero, valor, onChange }) {
  if (pregunta.tipo_respuesta === 'texto_libre') {
    return (
      <textarea
        className="survey-textarea"
        value={valor || ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Escriba su respuesta aquí..."
        rows={4}
        maxLength={1000}
        aria-label={`Respuesta a la pregunta ${numero}`}
      />
    )
  }

  if (pregunta.tipo_respuesta === 'opcion_multiple') {
    const seleccionadas = Array.isArray(valor) ? valor : []

    return (
      <div className="survey-options" role="group" aria-label={`Opciones de la pregunta ${numero}`}>
        {pregunta.opciones.map((opcion) => (
          <label key={opcion.id} className="survey-option">
            <input
              type="checkbox"
              checked={seleccionadas.includes(opcion.id)}
              onChange={() =>
                onChange(
                  seleccionadas.includes(opcion.id)
                    ? seleccionadas.filter((id) => id !== opcion.id)
                    : [...seleccionadas, opcion.id],
                )
              }
            />
            <span>{opcion.texto}</span>
          </label>
        ))}
      </div>
    )
  }

  return (
    <div className="survey-options" role="radiogroup" aria-label={`Opciones de la pregunta ${numero}`}>
      {pregunta.opciones.map((opcion) => (
        <label key={opcion.id} className="survey-option">
          <input
            type="radio"
            name={`pregunta-${pregunta.id}`}
            checked={valor === String(opcion.id)}
            onChange={() => onChange(String(opcion.id))}
          />
          <span>{opcion.texto}</span>
        </label>
      ))}
    </div>
  )
}

function FormulariosPublicosPage() {
  const [formularios, setFormularios] = useState([])
  const [formulario, setFormulario] = useState(null)
  const [respuestas, setRespuestas] = useState({})
  // loading | list | form | submitting | submitted | error
  const [estado, setEstado] = useState('loading')
  const [feedback, setFeedback] = useState(null)
  const [descargando, setDescargando] = useState(false)

  async function cargarLista() {
    setEstado('loading')
    setFeedback(null)
    setFormulario(null)

    try {
      const payload = await pedir('/api/encuesta/formularios')
      setFormularios(payload.formularios)
      setEstado('list')
    } catch (error) {
      setEstado('error')
      setFeedback({ type: 'error', text: error.message || 'No se pudieron cargar los formularios' })
    }
  }

  useEffect(() => {
    cargarLista()
  }, [])

  async function abrirFormulario(id) {
    setEstado('loading')
    setFeedback(null)

    try {
      const payload = await pedir(`/api/encuesta/formularios/${id}`)
      setFormulario(payload.formulario)
      setRespuestas({})
      setEstado('form')
    } catch (error) {
      await cargarLista()
      setFeedback({
        type: 'error',
        text: error.status === 404 ? 'El formulario que seleccionó no está disponible' : error.message || 'No se pudo abrir el formulario',
      })
    }
  }

  async function descargarResultados() {
    setDescargando(true)
    setFeedback(null)

    try {
      const payload = await pedir(`/api/encuesta/formularios/${formulario.id}/resultados`)
      await descargarResultadosPdf(payload.formulario, { logo: logoPdf })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'No se pudo descargar el PDF' })
    } finally {
      setDescargando(false)
    }
  }

  function actualizarRespuesta(preguntaId, valor) {
    setRespuestas((actuales) => ({ ...actuales, [preguntaId]: valor }))
  }

  async function enviarFormulario(event) {
    event.preventDefault()

    const sinResponder = formulario.preguntas.findIndex(
      (pregunta) => !estaRespondida(pregunta, respuestas[pregunta.id]),
    )

    if (sinResponder !== -1) {
      setFeedback({ type: 'warning', text: `Falta responder la pregunta ${sinResponder + 1}` })
      return
    }

    setEstado('submitting')
    setFeedback(null)

    try {
      await pedir(`/api/encuesta/formularios/${formulario.id}/respuestas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          respuestas: formulario.preguntas.map((pregunta) => armarRespuesta(pregunta, respuestas[pregunta.id])),
        }),
      })

      setEstado('submitted')
      avisarRespuestaGuardada()
    } catch (error) {
      setEstado('form')
      setFeedback({ type: 'error', text: error.message || 'Error inesperado al registrar las respuestas' })
    }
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

        {estado === 'loading' && <div className="survey-status">Cargando...</div>}

        {estado === 'error' && (
          <div className="survey-empty">
            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}
            <button type="button" onClick={cargarLista} className="survey-secondary-button">
              Intentar de nuevo
            </button>
          </div>
        )}

        {estado === 'list' && (
          <>
            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

            {formularios.length === 0 ? (
              <div className="survey-status">Por ahora no hay formularios disponibles.</div>
            ) : (
              <div className="pforms-list">
                <h2 className="pforms-list-title">Seleccione un formulario para responder</h2>
                {formularios.map((item) => (
                  <button key={item.id} type="button" className="pforms-item" onClick={() => abrirFormulario(item.id)}>
                    <span className="pforms-item-title">{item.titulo}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {estado === 'submitted' && (
          <div className="survey-empty">
            <Alert type="success">Gracias. Sus respuestas fueron registradas.</Alert>
            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}
            <button
              type="button"
              onClick={descargarResultados}
              className="survey-primary-button"
              disabled={descargando}
            >
              {descargando ? 'Generando...' : 'Descargar respuestas'}
            </button>
            <button type="button" onClick={cargarLista} className="survey-secondary-button">
              Ver otros formularios
            </button>
          </div>
        )}

        {(estado === 'form' || estado === 'submitting') && formulario && (
          <form onSubmit={enviarFormulario}>
            <div className="survey-question">
              <span className="survey-context">{formulario.departamento}</span>
              <h2>{formulario.titulo}</h2>
            </div>

            {formulario.preguntas.map((pregunta, index) => (
              <fieldset key={pregunta.id} className="pforms-question">
                <legend className="pforms-question-text">
                  <span className="pforms-question-number">{index + 1}.</span> {pregunta.texto}
                </legend>
                <PreguntaFormulario
                  pregunta={pregunta}
                  numero={index + 1}
                  valor={respuestas[pregunta.id]}
                  onChange={(valor) => actualizarRespuesta(pregunta.id, valor)}
                />
              </fieldset>
            ))}

            {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

            <div className="survey-actions">
              <button type="submit" className="survey-primary-button" disabled={estado === 'submitting'}>
                {estado === 'submitting' ? 'Registrando...' : 'Enviar respuestas'}
              </button>
              <button
                type="button"
                onClick={cargarLista}
                className="survey-secondary-button"
                disabled={estado === 'submitting'}
              >
                Volver
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  )
}

export default FormulariosPublicosPage
