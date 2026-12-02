import { useEffect, useState } from 'react'

import { apiRequest } from '../../lib/api'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'

const TIPO_LABELS = {
  opcion_unica: 'Selección única',
  opcion_multiple: 'Selección múltiple',
  texto_libre: 'Texto libre',
}

const OPCIONES_MINIMAS = 2
const EMPTY_PREGUNTA = () => ({ texto: '', tipo_respuesta: 'opcion_unica', opciones: ['', ''], activa: true })
const EMPTY_FORM = () => ({ titulo: '', preguntas: [EMPTY_PREGUNTA()] })

function formatDateTime(value) {
  if (!value) {
    return ''
  }

  return new Date(value).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })
}

function QuestionResults({ pregunta, onToggleOculta, respuestaEnCurso }) {
  return (
    <article className="mq-question-card">
      <div className="mq-question-header">
        <div>
          <p className="mq-question-text">{pregunta.texto}</p>
          <div className="mq-question-meta">
            <span className="mq-type-badge">{TIPO_LABELS[pregunta.tipo_respuesta] || pregunta.tipo_respuesta}</span>
            {!pregunta.activa && <span className="mq-type-badge mq-type-badge-muted">No visible al público</span>}
            <span className="mq-total">
              {pregunta.total_respuestas} respuesta{pregunta.total_respuestas === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {pregunta.tipo_respuesta !== 'texto_libre' ? (
        pregunta.opciones.length === 0 ? (
          <p className="mq-empty">Esta pregunta no tiene opciones.</p>
        ) : (
          <div className="mq-bars">
            {pregunta.opciones.map((opcion) => (
              <div className="mq-bar-row" key={opcion.id}>
                <div className="mq-bar-label">
                  <span>{opcion.texto}</span>
                  <div className="mq-bar-track">
                    <div className="mq-bar-fill" style={{ width: `${opcion.porcentaje}%` }} />
                  </div>
                </div>
                <span className="mq-bar-value">
                  {opcion.total_respuestas} ({opcion.porcentaje}%)
                </span>
              </div>
            ))}
          </div>
        )
      ) : pregunta.respuestas_texto.length === 0 ? (
        <p className="mq-empty">Todavía no hay respuestas.</p>
      ) : (
        <div className="mq-text-responses">
          {pregunta.respuestas_texto.map((respuesta) => (
            <div className={`mq-text-response-item ${respuesta.oculta ? 'is-hidden' : ''}`} key={respuesta.id}>
              <div className="mq-text-response-body">
                {respuesta.oculta && <span className="mq-hidden-badge">Oculta</span>}
                <span>{respuesta.respuesta}</span>
              </div>
              <button
                type="button"
                className="mq-text-response-toggle"
                onClick={() => onToggleOculta(respuesta)}
                disabled={respuestaEnCurso === respuesta.id}
                aria-label={respuesta.oculta ? 'Mostrar en el PDF' : 'Ocultar del PDF'}
                title={respuesta.oculta ? 'Mostrar en el PDF' : 'Ocultar del PDF'}
              >
                {respuesta.oculta ? (
                  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6Z" strokeLinejoin="round" />
                    <circle cx="10" cy="10" r="2.4" />
                    <path d="M3 3l14 14" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6Z" strokeLinejoin="round" />
                    <circle cx="10" cy="10" r="2.4" />
                  </svg>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </article>
  )
}

function QuestionBuilderCard({ pregunta, index, canRemovePregunta, onUpdateField, onUpdateTipo, onUpdateOpcion, onAddOpcion, onRemoveOpcion, onRemovePregunta }) {
  const necesitaOpciones = pregunta.tipo_respuesta !== 'texto_libre'
  const marcaForma = pregunta.tipo_respuesta === 'opcion_multiple' ? 'gform-marker-square' : 'gform-marker-circle'

  return (
    <div className="gform-card">
      <div className="gform-card-header">
        <input
          className="gform-question-input"
          value={pregunta.texto}
          onChange={(event) => onUpdateField(index, 'texto', event.target.value)}
          placeholder="Pregunta"
          required
        />
        <select
          className="gform-type-select"
          value={pregunta.tipo_respuesta}
          onChange={(event) => onUpdateTipo(index, event.target.value)}
        >
          <option value="opcion_unica">Selección única</option>
          <option value="opcion_multiple">Selección múltiple</option>
          <option value="texto_libre">Texto libre</option>
        </select>
        <button
          type="button"
          className="gform-remove-question"
          onClick={() => onRemovePregunta(index)}
          disabled={!canRemovePregunta}
          aria-label="Quitar pregunta"
        >
          ×
        </button>
      </div>

      <label className="gform-visibility-toggle">
        <input
          type="checkbox"
          checked={pregunta.activa}
          onChange={(event) => onUpdateField(index, 'activa', event.target.checked)}
        />
        <span className="gform-toggle-track">
          <span className="gform-toggle-thumb" />
        </span>
        Visible en la encuesta pública
      </label>

      {necesitaOpciones ? (
        <div className="gform-options">
          {pregunta.opciones.map((opcion, opcionIndex) => (
            // eslint-disable-next-line react/no-array-index-key
            <div className="gform-option-row" key={opcionIndex}>
              <span className={`gform-marker ${marcaForma}`} aria-hidden="true" />
              <input
                className="gform-option-input"
                value={opcion}
                onChange={(event) => onUpdateOpcion(index, opcionIndex, event.target.value)}
                placeholder={`Opción ${opcionIndex + 1}`}
              />
              <button
                type="button"
                className="gform-option-remove"
                onClick={() => onRemoveOpcion(index, opcionIndex)}
                disabled={pregunta.opciones.length <= OPCIONES_MINIMAS}
                aria-label="Quitar opción"
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" className="gform-add-option" onClick={() => onAddOpcion(index)}>
            + Agregar opción
          </button>
        </div>
      ) : (
        <div className="gform-freetext-preview">Respuesta de texto libre</div>
      )}
    </div>
  )
}

function FormulariosPage({ token }) {
  const [formularios, setFormularios] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [view, setView] = useState('list')
  const [editorTab, setEditorTab] = useState('preguntas')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM())
  const [detailData, setDetailData] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [respuestaEnCurso, setRespuestaEnCurso] = useState(null)

  function requestConfirm(message, onConfirm) {
    setConfirmDialog({ message, onConfirm })
  }

  function cancelConfirm() {
    setConfirmDialog(null)
  }

  function acceptConfirm() {
    const action = confirmDialog?.onConfirm
    setConfirmDialog(null)
    if (action) {
      action()
    }
  }

  async function loadFormularios() {
    setLoading(true)
    try {
      const data = await apiRequest('/api/formularios/mias', { token })
      setFormularios(data)
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFormularios()
  }, [])

  function openCreate() {
    setFeedback(null)
    setForm(EMPTY_FORM())
    setEditingId(null)
    setDetailData(null)
    setEditorTab('preguntas')
    setView('editor')
  }

  async function openEditor(formulario, tab) {
    setFeedback(null)
    try {
      const data = await apiRequest(`/api/formularios/mias/${formulario.id}`, { token })
      setDetailData(data)
      setForm({
        titulo: data.titulo,
        preguntas: data.preguntas.map((pregunta) => ({
          texto: pregunta.texto,
          tipo_respuesta: pregunta.tipo_respuesta,
          activa: Boolean(pregunta.activa),
          opciones:
            pregunta.tipo_respuesta !== 'texto_libre' && pregunta.opciones?.length
              ? pregunta.opciones.map((opcion) => opcion.texto)
              : ['', ''],
        })),
      })
      setEditingId(formulario.id)
      setEditorTab(tab)
      setView('editor')
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    }
  }

  function closeForm() {
    setView('list')
    setEditingId(null)
    setDetailData(null)
  }

  function updateTitulo(value) {
    setForm((current) => ({ ...current, titulo: value }))
  }

  function updatePreguntaField(index, field, value) {
    setForm((current) => {
      const preguntas = [...current.preguntas]
      preguntas[index] = { ...preguntas[index], [field]: value }
      return { ...current, preguntas }
    })
  }

  function updatePreguntaTipo(index, value) {
    setForm((current) => {
      const preguntas = [...current.preguntas]
      const needsOpciones = value !== 'texto_libre'
      preguntas[index] = {
        ...preguntas[index],
        tipo_respuesta: value,
        opciones: needsOpciones && preguntas[index].opciones.length ? preguntas[index].opciones : ['', ''],
      }
      return { ...current, preguntas }
    })
  }

  function updateOpcion(preguntaIndex, opcionIndex, value) {
    setForm((current) => {
      const preguntas = [...current.preguntas]
      const opciones = [...preguntas[preguntaIndex].opciones]
      opciones[opcionIndex] = value
      preguntas[preguntaIndex] = { ...preguntas[preguntaIndex], opciones }
      return { ...current, preguntas }
    })
  }

  function addOpcionField(preguntaIndex) {
    setForm((current) => {
      const preguntas = [...current.preguntas]
      preguntas[preguntaIndex] = {
        ...preguntas[preguntaIndex],
        opciones: [...preguntas[preguntaIndex].opciones, ''],
      }
      return { ...current, preguntas }
    })
  }

  function removeOpcionField(preguntaIndex, opcionIndex) {
    setForm((current) => {
      const preguntas = [...current.preguntas]
      preguntas[preguntaIndex] = {
        ...preguntas[preguntaIndex],
        opciones: preguntas[preguntaIndex].opciones.filter((_, i) => i !== opcionIndex),
      }
      return { ...current, preguntas }
    })
  }

  function addPreguntaBlock() {
    setForm((current) => ({ ...current, preguntas: [...current.preguntas, EMPTY_PREGUNTA()] }))
  }

  function removePreguntaBlock(index) {
    requestConfirm('¿Desea eliminar esta pregunta? Se quitará del formulario al guardar los cambios.', () => {
      setForm((current) => ({ ...current, preguntas: current.preguntas.filter((_, i) => i !== index) }))
    })
  }

  async function handleFormSubmit(event) {
    event.preventDefault()

    const tituloTrimmed = form.titulo.trim()
    if (!tituloTrimmed) {
      setFeedback({ type: 'error', text: 'El título del formulario es obligatorio' })
      return
    }

    const preguntasLimpias = []
    for (const pregunta of form.preguntas) {
      const textoTrimmed = pregunta.texto.trim()
      if (!textoTrimmed) {
        setFeedback({ type: 'error', text: 'El texto de cada pregunta es obligatorio' })
        return
      }

      const necesitaOpciones = pregunta.tipo_respuesta !== 'texto_libre'
      const opcionesLimpias = necesitaOpciones
        ? pregunta.opciones.map((opcion) => opcion.trim()).filter((opcion) => opcion.length > 0)
        : []

      if (necesitaOpciones && opcionesLimpias.length < OPCIONES_MINIMAS) {
        setFeedback({ type: 'error', text: `Cada pregunta de selección debe tener al menos ${OPCIONES_MINIMAS} opciones` })
        return
      }

      preguntasLimpias.push({
        texto: textoTrimmed,
        tipo_respuesta: pregunta.tipo_respuesta,
        opciones: opcionesLimpias,
        activa: pregunta.activa,
      })
    }

    setFeedback(null)
    setSubmitting(true)

    const body = { titulo: tituloTrimmed, preguntas: preguntasLimpias }

    try {
      if (editingId) {
        await apiRequest(`/api/formularios/mias/${editingId}`, {
          token,
          method: 'PUT',
          body: JSON.stringify(body),
        })

        await loadFormularios()
        closeForm()
        setFeedback({ type: 'success', text: 'El formulario ha sido actualizado' })
      } else {
        await apiRequest('/api/formularios/mias', {
          token,
          method: 'POST',
          body: JSON.stringify(body),
        })

        await loadFormularios()
        closeForm()
        setFeedback({ type: 'success', text: 'El formulario ha sido creado. Está inactivo; actívelo cuando desee publicarlo.' })
      }
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleOcultaRespuesta(respuesta) {
    setRespuestaEnCurso(respuesta.id)
    setFeedback(null)

    try {
      const { oculta } = await apiRequest(
        `/api/formularios/mias/${editingId}/respuestas/${respuesta.id}/visibilidad`,
        { token, method: 'PUT', body: JSON.stringify({ oculta: !respuesta.oculta }) },
      )

      setDetailData((actual) => ({
        ...actual,
        preguntas: actual.preguntas.map((pregunta) => ({
          ...pregunta,
          respuestas_texto: pregunta.respuestas_texto?.map((item) => (item.id === respuesta.id ? { ...item, oculta } : item)),
        })),
      }))
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setRespuestaEnCurso(null)
    }
  }

  function toggleEstado(formulario) {
    const activar = !formulario.activo
    const mensaje = activar
      ? '¿Desea activar este formulario? A partir de ahora, la ciudadanía podrá verlo y responderlo.'
      : '¿Desea desactivar este formulario? A partir de ahora, la ciudadanía ya no podrá verlo ni responderlo.'

    requestConfirm(mensaje, async () => {
      setFeedback(null)

      try {
        await apiRequest(`/api/formularios/mias/${formulario.id}/estado`, {
          token,
          method: 'PUT',
          body: JSON.stringify({ activo: activar }),
        })
        await loadFormularios()
        setFeedback({ type: 'success', text: activar ? 'Formulario activado' : 'Formulario desactivado' })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      }
    })
  }

  function removeFormulario(formulario) {
    requestConfirm(`¿Eliminar el formulario "${formulario.titulo}"? Esta acción no se puede deshacer.`, async () => {
      setFeedback(null)

      try {
        await apiRequest(`/api/formularios/mias/${formulario.id}`, { token, method: 'DELETE' })
        await loadFormularios()
        setFeedback({ type: 'success', text: 'Formulario eliminado' })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      }
    })
  }

  if (view === 'editor') {
    const isEdit = Boolean(editingId)

    return (
      <>
      <section className="admin-panel">
        <header className="admin-panel-header admin-panel-header-row">
          <div>
            <h2>{isEdit ? detailData?.titulo : 'Nuevo formulario'}</h2>
            <p>{isEdit ? detailData?.departamento : 'Se crea automáticamente en su departamento.'}</p>
          </div>
          <button type="button" className="admin-secondary-button" onClick={closeForm}>
            Volver
          </button>
        </header>

        {isEdit && (
          <div className="gform-tabs">
            <button
              type="button"
              className={`gform-tab ${editorTab === 'preguntas' ? 'is-active' : ''}`}
              onClick={() => setEditorTab('preguntas')}
            >
              Preguntas
            </button>
            <button
              type="button"
              className={`gform-tab ${editorTab === 'respuestas' ? 'is-active' : ''}`}
              onClick={() => setEditorTab('respuestas')}
            >
              Respuestas
            </button>
          </div>
        )}

        {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

        {isEdit && editorTab === 'respuestas' ? (
          <div className="mq-list">
            {detailData.preguntas.map((pregunta) => (
              <QuestionResults
                pregunta={pregunta}
                key={pregunta.id}
                onToggleOculta={toggleOcultaRespuesta}
                respuestaEnCurso={respuestaEnCurso}
              />
            ))}
          </div>
        ) : (
          <form className="admin-form" onSubmit={handleFormSubmit}>
            <label>
              Título del formulario
              <input value={form.titulo} onChange={(event) => updateTitulo(event.target.value)} required />
            </label>

            <div className="form-questions-list">
              {form.preguntas.map((pregunta, index) => (
                // eslint-disable-next-line react/no-array-index-key
                <QuestionBuilderCard
                  key={index}
                  pregunta={pregunta}
                  index={index}
                  canRemovePregunta={form.preguntas.length > 1}
                  onUpdateField={updatePreguntaField}
                  onUpdateTipo={updatePreguntaTipo}
                  onUpdateOpcion={updateOpcion}
                  onAddOpcion={addOpcionField}
                  onRemoveOpcion={removeOpcionField}
                  onRemovePregunta={removePreguntaBlock}
                />
              ))}
            </div>

            <button type="button" className="admin-secondary-button" onClick={addPreguntaBlock}>
              + Agregar pregunta
            </button>

            <div className="admin-form-actions">
              <button type="submit" className="admin-primary-button" disabled={submitting}>
                {submitting ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear formulario'}
              </button>
              <button type="button" className="admin-secondary-button" onClick={closeForm} disabled={submitting}>
                Cancelar
              </button>
            </div>
          </form>
        )}
      </section>
      {confirmDialog && (
        <ConfirmDialog message={confirmDialog.message} onConfirm={acceptConfirm} onCancel={cancelConfirm} />
      )}
      </>
    )
  }

  return (
    <>
    <section className="admin-panel">
      <header className="admin-panel-header admin-panel-header-row">
        <div>
          <h2>Mis formularios</h2>
          <p>Cree formularios con una o más preguntas y consulte sus resultados.</p>
        </div>
        <button type="button" className="admin-primary-button" onClick={openCreate}>
          + Nuevo formulario
        </button>
      </header>

      {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

      {loading ? (
        <p>Cargando formularios...</p>
      ) : formularios.length === 0 ? (
        <p className="mq-empty">Todavía no ha creado ningún formulario.</p>
      ) : (
        <div className="admin-table-card">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Título</th>
                <th>Estado</th>
                <th>Preguntas</th>
                <th>Respuestas</th>
                <th>Fecha</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {formularios.map((formulario) => (
                <tr key={formulario.id}>
                  <td>{formulario.titulo}</td>
                  <td>
                    <span className={`profile-badge ${formulario.activo ? 'is-active' : 'is-inactive'}`}>
                      {formulario.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>{formulario.total_preguntas}</td>
                  <td>{formulario.total_respuestas}</td>
                  <td>{formatDateTime(formulario.fecha_creacion)}</td>
                  <td className="admin-table-actions">
                    <button type="button" className="admin-secondary-button" onClick={() => openEditor(formulario, 'preguntas')}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className={formulario.activo ? 'admin-danger-outline-button' : 'admin-secondary-button'}
                      onClick={() => toggleEstado(formulario)}
                    >
                      {formulario.activo ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" className="admin-danger-button" onClick={() => removeFormulario(formulario)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
    {confirmDialog && (
      <ConfirmDialog message={confirmDialog.message} onConfirm={acceptConfirm} onCancel={cancelConfirm} />
    )}
    </>
  )
}

export default FormulariosPage
