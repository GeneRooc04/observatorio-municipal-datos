const pool = require('../config/db');
const { attachResponseSummary } = require('./formsController');

const RESPUESTA_TEXTO_MAX_LENGTH = 1000;
const MAX_OPCIONES_SELECCIONADAS = 50;

function esIdValido(id) {
  return Number.isInteger(id) && id > 0;
}

async function aleatoria(req, res, next) {
  try {
    const excludeId = Number(req.query.exclude_id);
    const hasExcludedQuestion = Number.isInteger(excludeId) && excludeId > 0;
    const exclusionClause = hasExcludedQuestion ? 'AND p.id <> ?' : '';
    const queryParams = hasExcludedQuestion ? [excludeId] : [];

    const [preguntas] = await pool.execute(
      `SELECT p.id, p.formulario_id, d.nombre AS departamento, p.texto, p.tipo_respuesta
       FROM preguntas p
       INNER JOIN formularios f ON f.id = p.formulario_id
       INNER JOIN departamentos d ON d.id = f.departamento_id
       WHERE p.activa = 1
         AND (
           p.tipo_respuesta = 'texto_libre'
           OR EXISTS (
             SELECT 1
             FROM opciones_respuesta o
             WHERE o.pregunta_id = p.id
           )
         )
      ${exclusionClause}
      ORDER BY RAND()
      LIMIT 1`,
          queryParams,
    );

    const pregunta = preguntas[0];

    if (!pregunta) {
      const message = hasExcludedQuestion
        ? 'No hay otra pregunta activa disponible'
        : 'No hay preguntas activas disponibles';
      return res.status(404).json({ message });
    }

    if (pregunta.tipo_respuesta === 'texto_libre') {
      return res.json({ pregunta: { ...pregunta, opciones: [] } });
    }

    const [opciones] = await pool.execute(
      `SELECT id, texto
       FROM opciones_respuesta
       WHERE pregunta_id = ?
       ORDER BY id ASC`,
      [pregunta.id],
    );

    return res.json({
      pregunta: {
        ...pregunta,
        opciones,
      },
    });
  } catch (error) {
    return next(error);
  }
}

// Condición SQL de una pregunta que se puede mostrar al público: activa y, si es de
// selección, con al menos una opción cargada.
const PREGUNTA_VISIBLE_SQL = `p.activa = 1
  AND (
    p.tipo_respuesta = 'texto_libre'
    OR EXISTS (SELECT 1 FROM opciones_respuesta o WHERE o.pregunta_id = p.id)
  )`;

// Valida la respuesta a una pregunta y devuelve los valores a guardar en
// respuestas_ciudadanas (uno por fila), o un mensaje de error.
async function prepararRespuesta(pregunta, { opcion_id, opcion_ids, respuesta_texto }) {
  if (pregunta.tipo_respuesta === 'texto_libre') {
    const textoTrimmed = String(respuesta_texto || '').trim();

    if (!textoTrimmed) {
      return { error: 'La respuesta no puede estar vacía' };
    }

    if (textoTrimmed.length > RESPUESTA_TEXTO_MAX_LENGTH) {
      return { error: `La respuesta no puede superar los ${RESPUESTA_TEXTO_MAX_LENGTH} caracteres` };
    }

    return { valores: [textoTrimmed] };
  }

  if (pregunta.tipo_respuesta === 'opcion_multiple') {
    const idsSeleccionados = Array.isArray(opcion_ids) ? [...new Set(opcion_ids.map(Number))] : [];

    if (idsSeleccionados.length === 0) {
      return { error: 'Debe seleccionar al menos una opción' };
    }

    if (idsSeleccionados.length > MAX_OPCIONES_SELECCIONADAS || !idsSeleccionados.every(esIdValido)) {
      return { error: 'Alguna opción no pertenece a la pregunta activa' };
    }

    const [opciones] = await pool.execute(
      `SELECT id FROM opciones_respuesta WHERE pregunta_id = ? AND id IN (${idsSeleccionados.map(() => '?').join(',')})`,
      [pregunta.id, ...idsSeleccionados],
    );

    if (opciones.length !== idsSeleccionados.length) {
      return { error: 'Alguna opción no pertenece a la pregunta activa' };
    }

    return { valores: idsSeleccionados.map(String) };
  }

  if (!opcion_id) {
    return { error: 'opcion_id es obligatorio' };
  }

  if (!esIdValido(Number(opcion_id))) {
    return { error: 'La opción no pertenece a la pregunta activa' };
  }

  const [opciones] = await pool.execute(
    `SELECT id FROM opciones_respuesta WHERE id = ? AND pregunta_id = ? LIMIT 1`,
    [opcion_id, pregunta.id],
  );

  if (!opciones.length) {
    return { error: 'La opción no pertenece a la pregunta activa' };
  }

  return { valores: [String(Number(opcion_id))] };
}

// Guarda varias filas [pregunta_id, respuesta] en una sola transacción.
async function guardarRespuestas(filas) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    for (const [preguntaId, valor] of filas) {
      await connection.execute(
        'INSERT INTO respuestas_ciudadanas (pregunta_id, respuesta) VALUES (?, ?)',
        [preguntaId, valor],
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function respuesta(req, res, next) {
  try {
    const { pregunta_id } = req.body;

    if (!pregunta_id) {
      return res.status(400).json({ message: 'pregunta_id es obligatorio' });
    }

    const [preguntas] = await pool.execute(
      `SELECT p.id, p.tipo_respuesta
       FROM preguntas p
       WHERE p.id = ? AND p.activa = 1
       LIMIT 1`,
      [pregunta_id],
    );

    const pregunta = preguntas[0];

    if (!pregunta) {
      return res.status(400).json({ message: 'La pregunta no está disponible' });
    }

    const { error, valores } = await prepararRespuesta(pregunta, req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    await guardarRespuestas(valores.map((valor) => [pregunta.id, valor]));

    return res.status(201).json({ message: 'Respuesta registrada' });
  } catch (error) {
    return next(error);
  }
}

// --- Formularios públicos (/formularios) ---
// Solo se muestran formularios activos y, de ellos, solo las preguntas visibles.

async function listarFormularios(req, res, next) {
  try {
    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, d.nombre AS departamento, COUNT(p.id) AS total_preguntas
       FROM formularios f
       INNER JOIN departamentos d ON d.id = f.departamento_id
       INNER JOIN preguntas p ON p.formulario_id = f.id AND ${PREGUNTA_VISIBLE_SQL}
       WHERE f.activo = 1
       GROUP BY f.id, f.titulo, d.nombre, f.fecha_creacion
       ORDER BY f.fecha_creacion DESC`,
    );

    return res.json({
      formularios: formularios.map((formulario) => ({
        ...formulario,
        total_preguntas: Number(formulario.total_preguntas),
      })),
    });
  } catch (error) {
    return next(error);
  }
}

async function getFormularioActivo(id) {
  const [formularios] = await pool.execute(
    `SELECT f.id, f.titulo, d.nombre AS departamento
     FROM formularios f
     INNER JOIN departamentos d ON d.id = f.departamento_id
     WHERE f.id = ? AND f.activo = 1
     LIMIT 1`,
    [id],
  );

  return formularios[0] || null;
}

async function getPreguntasVisibles(formularioId) {
  const [preguntas] = await pool.execute(
    `SELECT p.id, p.texto, p.tipo_respuesta
     FROM preguntas p
     WHERE p.formulario_id = ? AND ${PREGUNTA_VISIBLE_SQL}
     ORDER BY p.id ASC`,
    [formularioId],
  );

  return preguntas;
}

async function obtenerFormulario(req, res, next) {
  try {
    const formulario = await getFormularioActivo(req.params.id);
    const preguntas = formulario ? await getPreguntasVisibles(formulario.id) : [];

    if (!formulario || preguntas.length === 0) {
      return res.status(404).json({ message: 'El formulario no está disponible' });
    }

    const preguntasConOpciones = await Promise.all(
      preguntas.map(async (pregunta) => {
        if (pregunta.tipo_respuesta === 'texto_libre') {
          return { ...pregunta, opciones: [] };
        }

        const [opciones] = await pool.execute(
          'SELECT id, texto FROM opciones_respuesta WHERE pregunta_id = ? ORDER BY id ASC',
          [pregunta.id],
        );

        return { ...pregunta, opciones };
      }),
    );

    return res.json({ formulario: { ...formulario, preguntas: preguntasConOpciones } });
  } catch (error) {
    return next(error);
  }
}

// Recibe todas las respuestas del formulario juntas: se guardan todas o ninguna.
async function responderFormulario(req, res, next) {
  try {
    const formulario = await getFormularioActivo(req.params.id);
    const preguntas = formulario ? await getPreguntasVisibles(formulario.id) : [];

    if (!formulario || preguntas.length === 0) {
      return res.status(404).json({ message: 'El formulario no está disponible' });
    }

    const respuestas = Array.isArray(req.body?.respuestas) ? req.body.respuestas : [];
    const respuestasPorPregunta = new Map(respuestas.map((item) => [Number(item?.pregunta_id), item]));

    const filas = [];
    for (const [index, pregunta] of preguntas.entries()) {
      const item = respuestasPorPregunta.get(Number(pregunta.id));

      if (!item) {
        return res.status(400).json({ message: `Falta responder la pregunta ${index + 1}` });
      }

      const { error, valores } = await prepararRespuesta(pregunta, item);
      if (error) {
        return res.status(400).json({ message: `Pregunta ${index + 1}: ${error}` });
      }

      filas.push(...valores.map((valor) => [pregunta.id, valor]));
    }

    await guardarRespuestas(filas);

    return res.status(201).json({ message: 'Respuestas registradas' });
  } catch (error) {
    return next(error);
  }
}

// Resultados públicos de un formulario activo: totales por opción y todos los
// textos libres. Es público a pedido de la municipalidad (se descarga en PDF).
async function resultadosFormulario(req, res, next) {
  try {
    const formulario = await getFormularioActivo(req.params.id);
    const preguntas = formulario ? await getPreguntasVisibles(formulario.id) : [];

    if (!formulario || preguntas.length === 0) {
      return res.status(404).json({ message: 'El formulario no está disponible' });
    }

    const preguntasConResultados = await Promise.all(
      preguntas.map((pregunta) => attachResponseSummary(pregunta, { incluirOcultas: false })),
    );

    return res.json({
      formulario: {
        ...formulario,
        preguntas: preguntasConResultados.map((pregunta) => ({
          id: pregunta.id,
          texto: pregunta.texto,
          tipo_respuesta: pregunta.tipo_respuesta,
          total_respuestas: pregunta.total_respuestas,
          opciones: pregunta.opciones || [],
          respuestas_texto: (pregunta.respuestas_texto || []).map(({ respuesta }) => ({ respuesta })),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  aleatoria,
  respuesta,
  listarFormularios,
  obtenerFormulario,
  responderFormulario,
  resultadosFormulario,
};
