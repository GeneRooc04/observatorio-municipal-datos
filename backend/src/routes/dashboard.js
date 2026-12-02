const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { requireAuth, blockPendingPasswordChange } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, blockPendingPasswordChange, dashboardController.getDashboard);

module.exports = router;
