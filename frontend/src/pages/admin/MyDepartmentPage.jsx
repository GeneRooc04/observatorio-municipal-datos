import { useEffect, useState } from 'react'

import {
  getAdministratorForms,
  getDepartmentAdministrators,
  getFormQuestions,
  getQuestion,
} from '../../lib/organizationApi'
import Alert from '../../components/Alert'

const TIPO_LABELS = {
  opcion_unica: 'Selección única',
  opcion_multiple: 'Selección múltiple',
  texto_libre: 'Texto libre',
}

const ROLE_LABELS = {
  admin: 'Administrador',
  superadmin: 'Súper administrador',
}

function formatDateTime(value) {
  if (!value) {
    return ''
  }

  return new Date(value).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })
}

function MiDepartamentoPage({ token, user }) {
  const [level, setLevel] = useState(1)
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)

  const [departamento, setDepartamento] = useState(null)
  const [companeros, setCompaneros] = useState([])

  const [selectedAdmin, setSelectedAdmin] = useState(null)
  const [formularios, setFormularios] = useState([])

  const [selectedFormulario, setSelectedFormulario] = useState(null)
  const [questions, setQuestions] = useState([])

  const [selectedQuestion, setSelectedQuestion] = useState(null)

  const departamentoId = user?.departamento_id

  async function loadForState(state) {
    setFeedback(null)
    setLoading(true)

    try {
      if (state.level === 1) {
        setSelectedAdmin(null)
        setSelectedFormulario(null)
        setSelectedQuestion(null)

        const data = await getDepartmentAdministrators(token, departamentoId)
        setDepartamento(data.departamento)
        setCompaneros(data.administradores)
      } else if (state.level === 2) {
        const data = await getAdministratorForms(token, state.adminId)
        setSelectedAdmin(data.administrador)
        setFormularios(data.formularios)
        setSelectedFormulario(null)
        setSelectedQuestion(null)
      } else if (state.level === 3) {
        const [adminData, formularioData] = await Promise.all([
          getAdministratorForms(token, state.adminId),
          getFormQuestions(token, state.formularioId),
        ])
        setSelectedAdmin(adminData.administrador)
        setSelectedFormulario(formularioData.formulario)
        setQuestions(formularioData.preguntas)
        setSelectedQuestion(null)
      } else {
        const [adminData, formularioData, questionData] = await Promise.all([
          getAdministratorForms(token, state.adminId),
          getFormQuestions(token, state.formularioId),
          getQuestion(token, state.questionId),
        ])
        setSelectedAdmin(adminData.administrador)
        setSelectedFormulario(formularioData.formulario)
        setQuestions(formularioData.preguntas)
        setSelectedQuestion(questionData)
      }

      setLevel(state.level)
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!departamentoId) {
      setLoading(false)
      return undefined
    }

    window.history.replaceState({ level: 1 }, '')
    loadForState({ level: 1 })

    function onPopState(event) {
      loadForState(event.state || { level: 1 })
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [departamentoId])

  function navigateTo(state) {
    window.history.pushState(state, '')
    loadForState(state)
  }

  function goToLevel1() {
    navigateTo({ level: 1 })
  }

  function goToAdmin(adminId) {
    navigateTo({ level: 2, adminId })
  }

  function goToFormulario(adminId, formularioId) {
    navigateTo({ level: 3, adminId, formularioId })
  }

  function goToQuestion(adminId, formularioId, questionId) {
    navigateTo({ level: 4, adminId, formularioId, questionId })
  }

  function goBack() {
    window.history.back()
  }

  const breadcrumb = (
    <nav className="org-breadcrumb" aria-label="Ruta de navegación">
      {level > 1 && (
        <button type="button" className="org-back-button" onClick={goBack} aria-label="Volver">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4l-6 6 6 6" />
          </svg>
          Volver
        </button>
      )}
      <button
        type="button"
        className={`org-breadcrumb-item ${level === 1 ? 'is-current' : ''}`}
        onClick={goToLevel1}
      >
        {departamento?.nombre || 'Mi departamento'}
      </button>

      {selectedAdmin && (
        <>
          <span className="org-breadcrumb-sep">/</span>
          <button
            type="button"
            className={`org-breadcrumb-item ${level === 2 ? 'is-current' : ''}`}
            onClick={() => goToAdmin(selectedAdmin.id)}
          >
            {selectedAdmin.nombre}
          </button>
        </>
      )}

      {selectedFormulario && (
        <>
          <span className="org-breadcrumb-sep">/</span>
          <button
            type="button"
            className={`org-breadcrumb-item ${level === 3 ? 'is-current' : ''}`}
            onClick={() => goToFormulario(selectedAdmin.id, selectedFormulario.id)}
          >
            {selectedFormulario.titulo}
          </button>
        </>
      )}

      {selectedQuestion && (
        <>
          <span className="org-breadcrumb-sep">/</span>
          <span className="org-breadcrumb-item is-current">{selectedQuestion.texto}</span>
        </>
      )}
    </nav>
  )

  if (!departamentoId) {
    return (
      <section className="admin-panel">
        <header className="admin-panel-header">
          <h2>Mi departamento</h2>
        </header>
        <Alert type="error">Su cuenta no tiene un departamento asignado. Actualice su perfil primero.</Alert>
      </section>
    )
  }

  return (
    <section className="admin-panel">
      <header className="admin-panel-header">
        <h2>Mi departamento</h2>
        <p>Consulte a sus compañeros de departamento y los formularios que han creado.</p>
      </header>

      {breadcrumb}

      {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

      {loading ? (
        <p>Cargando...</p>
      ) : level === 1 ? (
        <div className="admin-table-card">
          {companeros.length === 0 ? (
            <p className="mq-empty">No hay otros administradores en su departamento.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                </tr>
              </thead>
              <tbody>
                {companeros.map((admin) => (
                  <tr key={admin.id} className="admin-table-row-clickable" onClick={() => goToAdmin(admin.id)}>
                    <td>{admin.nombre}</td>
                    <td>{admin.correo}</td>
                    <td>{ROLE_LABELS[admin.rol] || admin.rol}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : level === 2 ? (
        <div className="admin-table-card">
          {formularios.length === 0 ? (
            <p className="mq-empty">Este administrador todavía no creó formularios.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Preguntas</th>
                  <th>Respuestas</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {formularios.map((formulario) => (
                  <tr
                    key={formulario.id}
                    className="admin-table-row-clickable"
                    onClick={() => goToFormulario(selectedAdmin.id, formulario.id)}
                  >
                    <td>{formulario.titulo}</td>
                    <td>{formulario.total_preguntas}</td>
                    <td>{formulario.total_respuestas}</td>
                    <td>{formatDateTime(formulario.fecha_creacion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : level === 3 ? (
        <div className="admin-table-card">
          {questions.length === 0 ? (
            <p className="mq-empty">Este formulario todavía no tiene preguntas.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Pregunta</th>
                  <th>Tipo</th>
                  <th>Visible</th>
                  <th>Respuestas</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((question) => (
                  <tr
                    key={question.id}
                    className="admin-table-row-clickable"
                    onClick={() => goToQuestion(selectedAdmin.id, selectedFormulario.id, question.id)}
                  >
                    <td>{question.texto}</td>
                    <td>{TIPO_LABELS[question.tipo_respuesta] || question.tipo_respuesta}</td>
                    <td>{question.activa ? 'Sí' : 'No'}</td>
                    <td>{question.total_respuestas}</td>
                    <td>{formatDateTime(question.fecha_creacion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        selectedQuestion && (
          <article className="mq-question-card">
            <div className="mq-question-header">
              <div>
                <p className="mq-question-text">{selectedQuestion.texto}</p>
                <div className="mq-question-meta">
                  <span className="mq-type-badge">
                    {TIPO_LABELS[selectedQuestion.tipo_respuesta] || selectedQuestion.tipo_respuesta}
                  </span>
                  <span className="mq-total">
                    {selectedQuestion.total_respuestas} respuesta{selectedQuestion.total_respuestas === 1 ? '' : 's'}
                  </span>
                  <span className="mq-total">{formatDateTime(selectedQuestion.fecha_creacion)}</span>
                </div>
              </div>
            </div>

            {selectedQuestion.tipo_respuesta !== 'texto_libre' ? (
              selectedQuestion.opciones.length === 0 ? (
                <p className="mq-empty">Esta pregunta no tiene opciones.</p>
              ) : (
                <div className="mq-bars">
                  {selectedQuestion.opciones.map((opcion) => (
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
            ) : selectedQuestion.respuestas_texto.length === 0 ? (
              <p className="mq-empty">Todavía no hay respuestas.</p>
            ) : (
              <div className="mq-text-responses">
                {selectedQuestion.respuestas_texto.map((respuesta) => (
                  <div className="mq-text-response-item" key={respuesta.id}>
                    {respuesta.respuesta}
                  </div>
                ))}
              </div>
            )}
          </article>
        )
      )}
    </section>
  )
}

export default MiDepartamentoPage
