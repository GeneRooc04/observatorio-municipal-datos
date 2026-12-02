import { apiRequest } from './api'

function getDepartments(token) {
  return apiRequest('/api/departamentos', { token })
}

function getDepartmentAdministrators(token, departmentId) {
  return apiRequest(`/api/organizacion/departamentos/${departmentId}/administradores`, { token })
}

function getAdministratorForms(token, administratorId) {
  return apiRequest(`/api/organizacion/administradores/${administratorId}/formularios`, { token })
}

function getFormQuestions(token, formId) {
  return apiRequest(`/api/organizacion/formularios/${formId}/preguntas`, { token })
}

function getQuestion(token, questionId) {
  return apiRequest(`/api/organizacion/preguntas/${questionId}`, { token })
}

export {
  getAdministratorForms,
  getDepartmentAdministrators,
  getDepartments,
  getFormQuestions,
  getQuestion,
}
