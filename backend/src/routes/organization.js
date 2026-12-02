const express = require('express');
const organizacionController = require('../controllers/organizationController');
const { requireAuth, requireRole, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/departamentos/:id/administradores',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('admin', 'superadmin'),
  organizacionController.listAdministradores,
);
router.get(
  '/administradores/:id/formularios',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('admin', 'superadmin'),
  organizacionController.listFormularios,
);
router.get(
  '/formularios/:id/preguntas',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('admin', 'superadmin'),
  organizacionController.listPreguntasDeFormulario,
);
router.get(
  '/preguntas/:id',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('admin', 'superadmin'),
  organizacionController.getPregunta,
);

module.exports = router;
