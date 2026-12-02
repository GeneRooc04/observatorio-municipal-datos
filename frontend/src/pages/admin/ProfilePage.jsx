import { Fragment, useEffect, useState } from 'react'

import { apiRequest } from '../../lib/api'
import Alert from '../../components/Alert'
import SelectMenu from '../../components/SelectMenu'
import ChangePasswordModal from './ChangePasswordModal'

const ROLE_LABELS = {
  superadmin: 'Súper administrador',
  admin: 'Administrador',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function roleLabel(rol) {
  return ROLE_LABELS[rol] || rol || 'Sin rol'
}

function formatDate(value) {
  if (!value) {
    return 'No disponible'
  }

  return new Date(value).toLocaleDateString('es-CR')
}

function formatDateTime(value) {
  if (!value) {
    return 'Sin registros'
  }

  return new Date(value).toLocaleString('es-CR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function ProfilePage({ token, user, onRefreshUser, onLogout }) {
  const [perfil, setPerfil] = useState(user)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ nombre: '', correo: '', departamento_id: '' })
  const [departments, setDepartments] = useState([])

  const [changingPassword, setChangingPassword] = useState(false)

  useEffect(() => {
    apiRequest('/api/perfil', { token })
      .then((data) => {
        setPerfil(data)
        onRefreshUser(data)
      })
      .catch((err) => setError(err.message))
  }, [])

  function clearFeedback() {
    setMessage('')
    setError('')
  }

  function openEdit() {
    clearFeedback()
    setChangingPassword(false)
    setEditForm({
      nombre: perfil?.nombre || '',
      correo: perfil?.correo || '',
      departamento_id: perfil?.departamento_id || '',
    })
    setEditing(true)

    apiRequest('/api/departamentos', { token })
      .then(setDepartments)
      .catch((err) => setError(err.message))
  }

  async function handleEditSubmit(event) {
    event.preventDefault()
    clearFeedback()

    if (!EMAIL_PATTERN.test(String(editForm.correo).trim())) {
      setError('El correo electrónico no tiene un formato válido')
      return
    }

    if (!editForm.departamento_id) {
      setError('El departamento es obligatorio')
      return
    }

    try {
      const data = await apiRequest('/api/perfil', {
        token,
        method: 'PUT',
        body: JSON.stringify(editForm),
      })

      setPerfil(data)
      onRefreshUser(data)
      setEditing(false)
      setMessage('Su información ha sido actualizada correctamente.')
    } catch (err) {
      setError(err.message)
    }
  }

  function openPasswordForm() {
    clearFeedback()
    setEditing(false)
    setChangingPassword(true)
  }

  function updateEditField(field, value) {
    setEditForm((current) => ({ ...current, [field]: value }))
  }

  const isActive = perfil?.activo === undefined || perfil?.activo === 1 || perfil?.activo === true

  return (
    <section className="profile-page">
      <div className="profile-card">
        <header className="profile-card-header">
          <div className="profile-avatar" aria-hidden="true">
            <svg viewBox="0 0 20 20" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="10" cy="7" r="3.2" />
              <path d="M3.5 17c1.2-3.2 4-4.8 6.5-4.8s5.3 1.6 6.5 4.8" />
            </svg>
          </div>
          <div>
            <h2>{perfil?.nombre || 'Perfil'}</h2>
            <p className="profile-subtitle">{roleLabel(perfil?.rol)}</p>
          </div>
        </header>

        <div className="profile-classification-bar" />

        <div className="profile-main">
            <form id="profile-edit-form" className="profile-section" onSubmit={handleEditSubmit}>
              <h3 className="profile-section-title">Información personal</h3>
              <div className="profile-grid">
                <div className="profile-field profile-field-wide">
                  <span className="profile-label">Nombre</span>
                  {editing ? (
                    <input
                      type="text"
                      className="profile-edit-input"
                      value={editForm.nombre}
                      onChange={(event) => updateEditField('nombre', event.target.value)}
                      pattern="\S+(\s+\S+){2,}"
                      title="Ingrese nombre, primer apellido y segundo apellido"
                      required
                    />
                  ) : (
                    <strong className="profile-value">{perfil?.nombre}</strong>
                  )}
                </div>
                <div className="profile-field">
                  <span className="profile-label">Cédula</span>
                  <strong className="profile-value">{perfil?.cedula}</strong>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Correo</span>
                  {editing ? (
                    <input
                      type="email"
                      className="profile-edit-input"
                      value={editForm.correo}
                      onChange={(event) => updateEditField('correo', event.target.value)}
                      required
                    />
                  ) : (
                    <strong className="profile-value">{perfil?.correo}</strong>
                  )}
                </div>
              </div>
            </form>

            <div className="profile-section">
              <h3 className="profile-section-title">Información de la cuenta</h3>
              <div className="profile-grid">
                <div className="profile-field">
                  <span className="profile-label">Rol</span>
                  <strong className="profile-value">{roleLabel(perfil?.rol)}</strong>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Estado</span>
                  <span className={`profile-badge ${isActive ? 'is-active' : 'is-inactive'}`}>
                    {isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Fecha de creación</span>
                  <strong className="profile-value">{formatDate(perfil?.fecha_creacion)}</strong>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Último acceso</span>
                  <strong className="profile-value">{formatDateTime(perfil?.ultimo_acceso)}</strong>
                </div>
              </div>
            </div>

            <div className="profile-section">
              <h3 className="profile-section-title">Información laboral</h3>
              <div className="profile-grid">
                <div className="profile-field profile-field-wide">
                  <span className="profile-label" id="profile-departamento-label">Departamento</span>
                  {editing && perfil?.rol === 'superadmin' ? (
                    <SelectMenu
                      className="is-profile"
                      labelId="profile-departamento-label"
                      value={editForm.departamento_id}
                      onChange={(value) => updateEditField('departamento_id', value)}
                      options={departments.map((department) => ({ value: department.id, label: department.nombre }))}
                      placeholder="Seleccione un departamento"
                      required
                    />
                  ) : (
                    <strong className="profile-value">{perfil?.departamento || 'Sin departamento'}</strong>
                  )}
                </div>
              </div>
            </div>

          {message && <Alert type="success">{message}</Alert>}
          {error && <Alert type="error">{error}</Alert>}
        </div>

        <div className="profile-section">
          <h3 className="profile-section-title">Acciones</h3>
          <div className="profile-actions">
            {editing ? (
              <Fragment key="editing">
                <button type="submit" form="profile-edit-form" className="admin-primary-button">
                  Guardar cambios
                </button>
                <button type="button" className="admin-secondary-button" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              </Fragment>
            ) : (
              <Fragment key="idle">
                <button type="button" className="admin-secondary-button" onClick={openEdit}>
                  Editar perfil
                </button>
                <button type="button" className="admin-secondary-button" onClick={openPasswordForm}>
                  Cambiar contraseña
                </button>
                <button type="button" className="admin-danger-button" onClick={onLogout}>
                  Cerrar sesión
                </button>
              </Fragment>
            )}
          </div>
        </div>
      </div>

      {changingPassword && (
        <ChangePasswordModal
          token={token}
          onClose={() => setChangingPassword(false)}
          onPasswordChanged={(payload) => onRefreshUser({ ...perfil, token: payload.token })}
        />
      )}
    </section>
  )
}

export default ProfilePage
