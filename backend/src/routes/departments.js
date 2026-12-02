const express = require('express');
const departamentosController = require('../controllers/departmentsController');
const { requireAuth, requireRole, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, blockPendingPasswordChange, departamentosController.list);
router.post('/', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), departamentosController.create);
router.put('/:id', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), departamentosController.update);
router.delete('/:id', requireAuth, blockPendingPasswordChange, requireRole('superadmin'), departamentosController.remove);

module.exports = router;
