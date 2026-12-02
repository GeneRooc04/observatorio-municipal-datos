import { useEffect, useState } from 'react'

import { apiRequest } from '../../lib/api'
import Alert from '../../components/Alert'
import SelectMenu from '../../components/SelectMenu'
import ConfirmDialog from '../../components/ConfirmDialog'

const ROLE_LABELS = {
  admin: 'Administrador',
  superadmin: 'Súper administrador',
}

const CEDULA_PATTERN = /^[0-9]{9}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const EMPTY_FORM = { cedula: '', nombre: '', correo: '', rol: 'admin', departamento_id: '' }

function AdministratorsPage({ token }) {
  const [admins, setAdmins] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [view, setView] = useState('list')
  const [editingId, setEditingId] = useState(null)
  const [editingProtected, setEditingProtected] = useState(false)
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState(null)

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

  async function loadAdmins() {
    setLoading(true)
    try {
      const data = await apiRequest('/api/usuarios', { token })
      setAdmins(data)
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdmins()
  }, [])

  function openCreate() {
    setFeedback(null)
    setForm(EMPTY_FORM)
    setEditingId(null)
    setEditingProtected(false)
    setView('create')

    apiRequest('/api/departamentos', { token })
      .then(setDepartments)
      .catch((error) => setFeedback({ type: 'error', text: error.message }))
  }

  function openEdit(admin) {
    setFeedback(null)
    setForm({
      cedula: admin.cedula,
      nombre: admin.nombre,
      correo: admin.correo,
      rol: admin.rol,
      departamento_id: admin.departamento_id || '',
    })
    setEditingId(admin.id)
    setEditingProtected(Boolean(admin.protegido))
    setView('edit')

    apiRequest('/api/departamentos', { token })
      .then(setDepartments)
      .catch((error) => setFeedback({ type: 'error', text: error.message }))
  }

  function closeForm() {
    setView('list')
    setEditingId(null)
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleFormSubmit(event) {
    event.preventDefault()

    if (!CEDULA_PATTERN.test(String(form.cedula).trim())) {
      setFeedback({ type: 'error', text: 'La cédula debe tener 9 dígitos' })
      return
    }

    if (!EMAIL_PATTERN.test(String(form.correo).trim())) {
      setFeedback({ type: 'error', text: 'El correo electrónico no tiene un formato válido' })
      return
    }

    if (!form.departamento_id) {
      setFeedback({ type: 'error', text: 'El departamento es obligatorio' })
      return
    }

    setFeedback(null)
    setSubmitting(true)

    try {
      if (view === 'edit') {
        await apiRequest(`/api/usuarios/${editingId}`, {
          token,
          method: 'PUT',
          body: JSON.stringify(form),
        })

        await loadAdmins()
        closeForm()
        setFeedback({ type: 'success', text: 'La información del usuario ha sido actualizada correctamente.' })
      } else {
        await apiRequest('/api/usuarios', {
          token,
          method: 'POST',
          body: JSON.stringify(form),
        })

        await loadAdmins()
        closeForm()
        setFeedback({ type: 'success', text: 'El usuario ha sido registrado' })
      }
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  function deactivateAdmin(admin) {
    requestConfirm('¿Está seguro de que desea desactivar a este usuario? Esta acción bloqueará su acceso.', async () => {
      setFeedback(null)

      try {
        await apiRequest(`/api/usuarios/${admin.id}/desactivar`, { token, method: 'PUT' })
        await loadAdmins()
        setFeedback({
          type: 'success',
          text: 'El usuario ha sido desactivado correctamente. Su historial permanecerá registrado en el sistema.',
        })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      }
    })
  }

  function activateAdmin(admin) {
    requestConfirm(`¿Desea activar a ${admin.nombre}? Podrá volver a iniciar sesión en el sistema.`, async () => {
      setFeedback(null)

      try {
        await apiRequest(`/api/usuarios/${admin.id}/activar`, { token, method: 'PUT' })
        await loadAdmins()
        setFeedback({ type: 'success', text: 'El usuario ha sido activado correctamente.' })
      } catch (error) {
        setFeedback({ type: 'error', text: error.message })
      }
    })
  }

  if (view === 'create' || view === 'edit') {
    const isEdit = view === 'edit'

    return (
      <section className="admin-panel">
        <header className="admin-panel-header">
          <h2>{isEdit ? 'Editar usuario' : 'Registrar usuario'}</h2>
          <p>
            {isEdit
              ? editingProtected
                ? 'Súper administrador principal del sistema: su cédula, correo y rol son fijos.'
                : 'Actualice los datos personales y administrativos del usuario. La contraseña no se edita desde aquí.'
              : 'Cree una cuenta y asígnele un rol. El sistema genera una contraseña temporal y se la envía por correo.'}
          </p>
        </header>

        <form className="admin-form admin-grid-form" onSubmit={handleFormSubmit}>
          <label>
            Cédula
            <input
              value={form.cedula}
              onChange={(event) => updateField('cedula', event.target.value)}
              inputMode="numeric"
              disabled={isEdit && editingProtected}
              required
            />
          </label>
          <label>
            Nombre completo
            <input
              value={form.nombre}
              onChange={(event) => updateField('nombre', event.target.value)}
              pattern="\S+(\s+\S+){2,}"
              title="Ingrese nombre, primer apellido y segundo apellido"
              required
            />
          </label>
          <label>
            Correo
            <input
              type="email"
              value={form.correo}
              onChange={(event) => updateField('correo', event.target.value)}
              disabled={isEdit && editingProtected}
              required
            />
          </label>
          <label>
            Rol
            <select
              value={form.rol}
              onChange={(event) => updateField('rol', event.target.value)}
              disabled={isEdit && editingProtected}
              required
            >
              <option value="admin">Administrador</option>
              <option value="superadmin">Súper administrador</option>
            </select>
          </label>
          <div className="admin-form-field">
            <span id="admin-departamento-label">Departamento</span>
            <SelectMenu
              labelId="admin-departamento-label"
              value={form.departamento_id}
              onChange={(value) => updateField('departamento_id', value)}
              options={departments.map((department) => ({ value: department.id, label: department.nombre }))}
              placeholder="Seleccione un departamento"
              required
            />
          </div>

          {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

          <div className="admin-form-actions">
            <button type="submit" className="admin-primary-button" disabled={submitting}>
              {submitting ? (isEdit ? 'Guardando...' : 'Registrando...') : (isEdit ? 'Guardar cambios' : 'Registrar usuario')}
            </button>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={closeForm}
              disabled={submitting}
            >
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
          <h2>Administradores</h2>
          <p>Listado, registro y desactivación de cuentas.</p>
        </div>
        <button type="button" className="admin-primary-button" onClick={openCreate}>
          Registrar administrador
        </button>
      </header>

      {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}

      <div className="admin-table-card">
        {loading ? (
          <p>Cargando administradores...</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Cédula</th>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Departamento</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => {
                const isActive = admin.activo === undefined || admin.activo === 1 || admin.activo === true

                return (
                  <tr key={admin.id}>
                    <td>{admin.cedula}</td>
                    <td>{admin.nombre}</td>
                    <td>{admin.correo}</td>
                    <td>{ROLE_LABELS[admin.rol] || admin.rol}</td>
                    <td>{admin.departamento || 'Sin departamento'}</td>
                    <td>
                      <span className={`profile-badge ${isActive ? 'is-active' : 'is-inactive'}`}>
                        {isActive ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="admin-table-actions">
                      <button type="button" className="admin-secondary-button" onClick={() => openEdit(admin)}>
                        Editar
                      </button>
                      {admin.protegido ? null : isActive ? (
                        <button type="button" className="admin-danger-button" onClick={() => deactivateAdmin(admin)}>
                          Desactivar
                        </button>
                      ) : (
                        <button type="button" className="admin-secondary-button" onClick={() => activateAdmin(admin)}>
                          Activar
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
    {confirmDialog && (
      <ConfirmDialog message={confirmDialog.message} onConfirm={acceptConfirm} onCancel={cancelConfirm} />
    )}
    </>
  )
}

export default AdministratorsPage
