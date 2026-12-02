const express = require('express');
const formulariosController = require('../controllers/formsController');
const { requireAuth, requireRole, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get('/mias', requireAuth, blockPendingPasswordChange, formulariosController.listMine);
router.post('/mias', requireAuth, blockPendingPasswordChange, formulariosController.createMine);
router.get('/mias/:id', requireAuth, blockPendingPasswordChange, formulariosController.getMineOne);
router.put('/mias/:id', requireAuth, blockPendingPasswordChange, formulariosController.updateMine);
router.put('/mias/:id/estado', requireAuth, blockPendingPasswordChange, formulariosController.updateEstadoMine);
router.put(
  '/admin/:id/estado',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('superadmin'),
  formulariosController.updateEstadoAdmin,
);
router.put(
  '/admin/preguntas/:id/estado',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('superadmin'),
  formulariosController.updateEstadoPreguntaAdmin,
);
router.put(
  '/mias/:id/respuestas/:respuestaId/visibilidad',
  requireAuth,
  blockPendingPasswordChange,
  formulariosController.updateVisibilidadRespuestaMine,
);
router.put(
  '/admin/:id/respuestas/:respuestaId/visibilidad',
  requireAuth,
  blockPendingPasswordChange,
  requireRole('superadmin'),
  formulariosController.updateVisibilidadRespuestaAdmin,
);
router.delete('/mias/:id', requireAuth, blockPendingPasswordChange, formulariosController.removeMine);

module.exports = router;
