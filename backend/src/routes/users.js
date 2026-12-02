const express = require('express');
const usuariosController = require('../controllers/usersController');
const { requireAuth, requireRole, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), usuariosController.list);
router.post('/', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), usuariosController.create);
router.put('/:id', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), usuariosController.update);
router.put('/:id/desactivar', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), usuariosController.deactivate);
router.put('/:id/activar', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), usuariosController.activate);

module.exports = router;
