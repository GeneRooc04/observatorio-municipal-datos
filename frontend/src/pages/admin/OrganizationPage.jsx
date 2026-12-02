import { useEffect, useState } from 'react'

import { apiRequest } from '../../lib/api'
import {
  getAdministratorForms,
  getDepartmentAdministrators,
  getDepartments,
  getFormQuestions,
  getQuestion,
} from '../../lib/organizationApi'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'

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

function OrganizacionPage({ token }) {
  const [level, setLevel] = useState(1)
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)

  const [departments, setDepartments] = useState([])
  const [deptView, setDeptView] = useState('list')
  const [deptForm, setDeptForm] = useState({ nombre: '' })
  const [editingDeptId, setEditingDeptId] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [selectedDept, setSelectedDept] = useState(null)
  const [admins, setAdmins] = useState([])

  const [selectedAdmin, setSelectedAdmin] = useState(null)
  const [formularios, setFormularios] = useState([])

  const [selectedFormulario, setSelectedFormulario] = useState(null)
  const [questions, setQuestions] = useState([])

  const [selectedQuestion, setSelectedQuestion] = useState(null)

  const [confirmDialog, setConfirmDialog] = useState(null)
  const [actionInProgress, setActionInProgress] = useState(null)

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

  async function loadDepartments() {
    const data = await getDepartments(token)
    setDepartments(data)
  }

  async function loadForState(state) {
    setFeedback(null)
    setLoading(true)

    try {
      if (state.level === 1) {
        setSelectedDept(null)
        setSelectedAdmin(null)
        setSelectedFormulario(null)
        setSelectedQuestion(null)
        await loadDepartments()
      } else if (state.level === 2) {
        const data = await getDepartmentAdministrators(token, state.deptId)
        setSelectedDept(data.departamento)
        setAdmins(data.administradores)
        setSelectedAdmin(null)
        setSelectedFormulario(null)
        setSelectedQuestion(null)
      } else if (state.level === 3) {
        const [deptData, adminData] = await Promise.all([
          getDepartmentAdministrators(token, state.deptId),
          getAdministratorForms(token, state.adminId),
        ])
        setSelectedDept(deptData.departamento)
        setSelectedAdmin(adminData.administrador)
        setFormularios(adminData.formularios)
        setSelectedFormulario(null)
        setSelectedQuestion(null)
      } else if (state.level === 4) {
        const [deptData, adminData, formularioData] = await Promise.all([
          getDepartmentAdministrators(token, state.deptId),
          getAdministratorForms(token, state.adminId),
          getFormQuestions(token, state.formularioId),
        ])
        setSelectedDept(deptData.departamento)
        setSelectedAdmin(adminData.administrador)
        setSelectedFormulario(formularioData.formulario)
        setQuestions(formularioData.preguntas)
        setSelectedQuestion(null)
      } else {
        const [deptData, adminData, formularioData, questionData] = await Promise.all([
          getDepartmentAdministrators(token, state.deptId),
          getAdministratorForms(token, state.adminId),
          getFormQuestions(token, state.formularioId),
          getQuestion(token, state.questionId),
        ])
        setSelectedDept(deptData.departamento)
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
    // La URL se mantiene fija en "/admin/organizacion"; el nivel viaja en el
    // estado del historial del navegador, no en texto visible en la barra de direcciones.
    window.history.replaceState({ level: 1 }, '')
    loadForState({ level: 1 })

    function onPopState(event) {
      loadForState(event.state || { level: 1 })
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function navigateTo(state) {
    window.history.pushState(state, '')
    loadForState(state)
  }

  function goToDept(deptId) {
    navigateTo({ level: 2, deptId })
  }

  function goToAdmin(deptId, adminId) {
    navigateTo({ level: 3, deptId, adminId })
  }

  function goToFormulario(deptId, adminId, formularioId) {
    navigateTo({ level: 4, deptId, adminId, formularioId })
  }

  function goToQuestion(deptId, adminId, formularioId, questionId) {
    navigateTo({ level: 5, deptId, adminId, formularioId, questionId })
  }

  function goBack() {
    window.history.back()
  }

  function openCreateDept() {
    setFeedback(null)
    setDeptForm({ nombre: '' })
    setEditingDeptId(null)
    setDeptView('create')
  }

  function openEditDept(event, dept) {
    event.stopPropagation()
    setFeedback(null)
    setDeptForm({ nombre: dept.nombre })
    setEditingDeptId(dept.id)
    setDeptView('edit')
  }

  function closeDeptForm() {
    setDeptView('list')
    setEditingDeptId(null)
  }

  async function handleDeptSubmit(event) {
    event.preventDefault()

    const nombreTrimmed = deptForm.nombre.trim()
    if (!nombreTrimmed) {
      setFeedback({ type: 'error', text: 'El nombre del departamento es obligatorio' })
      return
    }

    setFeedback(null)
    setSubmitting(true)

    try {
      if (deptView === 'edit') {
        await apiRequest(`/api/departamentos/${editingDeptId}`, {
          token,
          method: 'PUT',
          body: JSON.stringify({ nombre: nombreTrimmed }),
        })
        setFeedback({ type: 'success', text: 'Departamento actualizado' })
      } else {
        await apiRequest('/api/departamentos', {
          token,
          method: 'POST',
          body: JSON.stringify({ nombre: nombreTrimmed }),
        })
        setFeedback({ type: 'success', text: 'Departamento creado' })
      }

      await loadDepartments()
      closeDeptForm()
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  function removeDept(event, dept) {
    event.stopPropagation()

    requestConfirm(`¿Eliminar el departamento "${dept.nombre}"?`, async () => {
      setFeedback(null)

      try {
        await apiRequest(`/api/departamentos/${dept.id}`, { token, method: 'DELETE' })
        await loadDepartments()
        setFeedback({ type: 'success', text: 'Departamento eliminado' })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      }
    })
  }

  function toggleFormularioEstado(event, formulario) {
    event.stopPropagation()
    const activar = !formulario.activo
    const mensaje = activar
      ? '¿Desea activar este formulario para que la ciudadanía pueda responderlo?'
      : '¿Desea desactivar este formulario para que deje de estar disponible al público?'

    requestConfirm(mensaje, async () => {
      setActionInProgress(`formulario-${formulario.id}`)
      setFeedback(null)

      try {
        const { activo } = await apiRequest(`/api/formularios/admin/${formulario.id}/estado`, {
          token,
          method: 'PUT',
          body: JSON.stringify({ activo: activar }),
        })
        setFormularios((actuales) => actuales.map((item) => (item.id === formulario.id ? { ...item, activo } : item)))
        setFeedback({ type: 'success', text: activo ? 'Formulario activado' : 'Formulario desactivado' })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      } finally {
        setActionInProgress(null)
      }
    })
  }

  function togglePreguntaEstado(event, pregunta) {
    event.stopPropagation()
    const activar = !pregunta.activa

    requestConfirm(
      activar ? '¿Desea activar esta pregunta?' : '¿Desea desactivar esta pregunta para el público?',
      async () => {
        setActionInProgress(`pregunta-${pregunta.id}`)
        setFeedback(null)

        try {
          const { activa } = await apiRequest(`/api/formularios/admin/preguntas/${pregunta.id}/estado`, {
            token,
            method: 'PUT',
            body: JSON.stringify({ activa: activar }),
          })
          setQuestions((actuales) => actuales.map((item) => (item.id === pregunta.id ? { ...item, activa } : item)))
          setFeedback({ type: 'success', text: activa ? 'Pregunta activada' : 'Pregunta desactivada' })
        } catch (error) {
          setFeedback({ type: 'error', text: error.message })
        } finally {
          setActionInProgress(null)
        }
      },
    )
  }

  function toggleOcultaRespuesta(respuesta) {
    if (!selectedFormulario) {
      return
    }

    const oculta = !respuesta.oculta
    setActionInProgress(`respuesta-${respuesta.id}`)
    setFeedback(null)

    apiRequest(`/api/formularios/admin/${selectedFormulario.id}/respuestas/${respuesta.id}/visibilidad`, {
      token,
      method: 'PUT',
      body: JSON.stringify({ oculta }),
    })
      .then(({ oculta: estadoOculta }) => {
        setSelectedQuestion((actual) => ({
          ...actual,
          respuestas_texto: actual.respuestas_texto?.map((item) => (
            item.id === respuesta.id ? { ...item, oculta: estadoOculta } : item
          )),
        }))
        setFeedback({ type: estadoOculta ? 'error' : 'success', text: estadoOculta ? 'Respuesta oculta' : 'Respuesta visible' })
      })
      .catch((error) => setFeedback({ type: 'error', text: error.message }))
      .finally(() => setActionInProgress(null))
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
      {selectedDept && (
        <button
          type="button"
          className={`org-breadcrumb-item ${level === 2 ? 'is-current' : ''}`}
          onClick={() => goToDept(selectedDept.id)}
        >
          {selectedDept.nombre}
        </button>
      )}

      {selectedAdmin && (
        <>
          <span className="org-breadcrumb-sep">/</span>
          <button
            type="button"
            className={`org-breadcrumb-item ${level === 3 ? 'is-current' : ''}`}
            onClick={() => goToAdmin(selectedDept.id, selectedAdmin.id)}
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
            className={`org-breadcrumb-item ${level === 4 ? 'is-current' : ''}`}
            onClick={() => goToFormulario(selectedDept.id, selectedAdmin.id, selectedFormulario.id)}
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

  if (deptView === 'create' || deptView === 'edit') {
    return (
      <section className="admin-panel">
        <header className="admin-panel-header">
          <h2>{deptView === 'edit' ? 'Editar departamento' : 'Nuevo departamento'}</h2>
        </header>

        <form className="admin-form" onSubmit={handleDeptSubmit}>
          <label>
            Nombre del departamento
            <input
              value={deptForm.nombre}
              onChange={(event) => setDeptForm({ nombre: event.target.value })}
              required
            />
          </label>

          {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

          <div className="admin-form-actions">
            <button type="submit" className="admin-primary-button" disabled={submitting}>
              {submitting ? 'Guardando...' : deptView === 'edit' ? 'Guardar cambios' : 'Crear departamento'}
            </button>
            <button type="button" className="admin-secondary-button" onClick={closeDeptForm} disabled={submitting}>
              Cancelar
            </button>
          </div>
        </form>
      </section>
    )
  }

  return (
    <>
    <section className="admin-panel">
      <header className="admin-panel-header admin-panel-header-row">
        <div>
          <h2>Organización</h2>
          <p>Explore departamentos, administradores y sus formularios con los resultados.</p>
        </div>
        {level === 1 && (
          <button type="button" className="admin-primary-button" onClick={openCreateDept}>
            + Nuevo
          </button>
        )}
      </header>

      {level > 1 && breadcrumb}

      {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

      {loading ? (
        <p>Cargando...</p>
      ) : level === 1 ? (
        <>
          <div className="admin-table-card">
            {departments.length === 0 ? (
              <p className="mq-empty">Todavía no hay departamentos.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((dept) => (
                    <tr key={dept.id} className="admin-table-row-clickable" onClick={() => goToDept(dept.id)}>
                      <td>{dept.nombre}</td>
                      <td className="admin-table-actions">
                        <button
                          type="button"
                          className="admin-secondary-button"
                          onClick={(event) => openEditDept(event, dept)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="admin-danger-button"
                          onClick={(event) => removeDept(event, dept)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : level === 2 ? (
        <div className="admin-table-card">
          {admins.length === 0 ? (
            <p className="mq-empty">Este departamento no tiene administradores.</p>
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
                {admins.map((admin) => (
                  <tr
                    key={admin.id}
                    className="admin-table-row-clickable"
                    onClick={() => goToAdmin(selectedDept.id, admin.id)}
                  >
                    <td>{admin.nombre}</td>
                    <td>{admin.correo}</td>
                    <td>{ROLE_LABELS[admin.rol] || admin.rol}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : level === 3 ? (
        <div className="admin-table-card">
          {formularios.length === 0 ? (
            <p className="mq-empty">Este administrador todavía no creó formularios.</p>
          ) : (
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
                  <tr
                    key={formulario.id}
                    className="admin-table-row-clickable"
                    onClick={() => goToFormulario(selectedDept.id, selectedAdmin.id, formulario.id)}
                  >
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
                      <label className="org-status-toggle" onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={Boolean(formulario.activo)}
                          onChange={(event) => toggleFormularioEstado(event, formulario)}
                          disabled={actionInProgress === `formulario-${formulario.id}`}
                          aria-label={formulario.activo ? 'Desactivar formulario' : 'Activar formulario'}
                        />
                        <span>{formulario.activo ? 'Activo' : 'Inactivo'}</span>
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : level === 4 ? (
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
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((question) => (
                  <tr
                    key={question.id}
                    className="admin-table-row-clickable"
                    onClick={() => goToQuestion(selectedDept.id, selectedAdmin.id, selectedFormulario.id, question.id)}
                  >
                    <td>{question.texto}</td>
                    <td>{TIPO_LABELS[question.tipo_respuesta] || question.tipo_respuesta}</td>
                    <td>{question.activa ? 'Sí' : 'No'}</td>
                    <td>{question.total_respuestas}</td>
                    <td>{formatDateTime(question.fecha_creacion)}</td>
                    <td className="admin-table-actions">
                      <label className="org-status-toggle" onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={Boolean(question.activa)}
                          onChange={(event) => togglePreguntaEstado(event, question)}
                          disabled={actionInProgress === `pregunta-${question.id}`}
                          aria-label={question.activa ? 'Desactivar pregunta' : 'Activar pregunta'}
                        />
                        <span>{question.activa ? 'Activa' : 'Inactiva'}</span>
                      </label>
                    </td>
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
                  <span className={`mq-type-badge ${selectedQuestion.activa ? '' : 'mq-type-badge-muted'}`}>
                    {selectedQuestion.activa ? 'Activa' : 'Inactiva'}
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
                  <div className={`mq-text-response-item ${respuesta.oculta ? 'is-hidden' : ''}`} key={respuesta.id}>
                    <span>{respuesta.respuesta}</span>
                    <button
                      type="button"
                      className="mq-text-response-toggle"
                      onClick={() => toggleOcultaRespuesta(respuesta)}
                      disabled={actionInProgress === `respuesta-${respuesta.id}`}
                      aria-label={respuesta.oculta ? 'Mostrar respuesta' : 'Ocultar respuesta'}
                      title={respuesta.oculta ? 'Mostrar respuesta' : 'Ocultar respuesta'}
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
      )}
    </section>
    {confirmDialog && (
      <ConfirmDialog message={confirmDialog.message} onConfirm={acceptConfirm} onCancel={cancelConfirm} />
    )}
    </>
  )
}

export default OrganizacionPage
