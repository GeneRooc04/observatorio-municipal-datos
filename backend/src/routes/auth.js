const express = require('express');
const authController = require('../controllers/authController');
const { limiteLogin, limiteRecuperacion } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/login', limiteLogin, authController.login);
router.post('/forgot-password', limiteRecuperacion, authController.forgotPassword);
router.post('/reset-password', limiteRecuperacion, authController.resetPassword);

module.exports = router;
