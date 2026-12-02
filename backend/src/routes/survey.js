const express = require('express');
const encuestaController = require('../controllers/surveyController');
const { limiteRespuestas } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/aleatoria', encuestaController.aleatoria);
router.post('/respuesta', limiteRespuestas, encuestaController.respuesta);
router.get('/formularios', encuestaController.listarFormularios);
router.get('/formularios/:id', encuestaController.obtenerFormulario);
router.post('/formularios/:id/respuestas', limiteRespuestas, encuestaController.responderFormulario);
router.get('/formularios/:id/resultados', encuestaController.resultadosFormulario);

module.exports = router;
