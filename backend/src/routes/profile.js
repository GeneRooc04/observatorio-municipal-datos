const express = require('express');
const perfilController = require('../controllers/profileController');
const { requireAuth, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, perfilController.getPerfil);
router.put('/', requireAuth, blockPendingPasswordChange, perfilController.updatePerfil);
router.put('/password', requireAuth, perfilController.updatePassword);

module.exports = router;
