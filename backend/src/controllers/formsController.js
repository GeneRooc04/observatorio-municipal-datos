const pool = require('../config/db');

const TIPOS_RESPUESTA = ['opcion_unica', 'opcion_multiple', 'texto_libre'];
const TIPOS_CON_OPCIONES = ['opcion_unica', 'opcion_multiple'];
const OPCIONES_MINIMAS = 2;
// Largos máximos de las columnas en la base de datos.
const TITULO_MAX = 200;
const PREGUNTA_MAX = 500;
const OPCION_MAX = 200;

function validarTitulo(tituloTrimmed) {
  if (!tituloTrimmed) return 'El título del formulario es obligatorio';
  if (tituloTrimmed.length > TITULO_MAX) return `El título no puede superar los ${TITULO_MAX} caracteres`;
  return null;
}

function validarPreguntas(preguntas) {
  if (!Array.isArray(preguntas) || preguntas.length === 0) {
    return 'El formulario debe tener al menos una pregunta';
  }

  for (const pregunta of preguntas) {
    const textoTrimmed = String(pregunta?.texto || '').trim();
    if (!textoTrimmed) {
      return 'El texto de cada pregunta es obligatorio';
    }

    if (textoTrimmed.length > PREGUNTA_MAX) {
      return `El texto de cada pregunta no puede superar los ${PREGUNTA_MAX} caracteres`;
    }

    if (TIPOS_CON_OPCIONES.includes(pregunta?.tipo_respuesta)
      && limpiarOpciones(pregunta.opciones).some((opcion) => opcion.length > OPCION_MAX)) {
      return `Cada opción no puede superar los ${OPCION_MAX} caracteres`;
    }

    if (!TIPOS_RESPUESTA.includes(pregunta?.tipo_respuesta)) {
      return 'El tipo de respuesta de una pregunta no es válido';
    }

    if (TIPOS_CON_OPCIONES.includes(pregunta.tipo_respuesta)) {
      const opcionesLimpias = (Array.isArray(pregunta.opciones) ? pregunta.opciones : [])
        .map((opcion) => String(opcion).trim())
        .filter((opcion) => opcion.length > 0);

      if (opcionesLimpias.length < OPCIONES_MINIMAS) {
        return `Cada pregunta de selección debe tener al menos ${OPCIONES_MINIMAS} opciones`;
      }
    }
  }

  return null;
}

async function insertarPreguntas(connection, formularioId, preguntas) {
  for (const pregunta of preguntas) {
    const textoTrimmed = String(pregunta.texto).trim();
    const activa = pregunta.activa === undefined ? true : Boolean(pregunta.activa);

    const [result] = await connection.execute(
      `INSERT INTO preguntas (formulario_id, texto, tipo_respuesta, activa)
       VALUES (?, ?, ?, ?)`,
      [formularioId, textoTrimmed, pregunta.tipo_respuesta, activa],
    );

    if (TIPOS_CON_OPCIONES.includes(pregunta.tipo_respuesta)) {
      const opcionesLimpias = pregunta.opciones
        .map((opcion) => String(opcion).trim())
        .filter((opcion) => opcion.length > 0);

      const values = opcionesLimpias.map((opcionTexto) => [result.insertId, opcionTexto]);
      await connection.query('INSERT INTO opciones_respuesta (pregunta_id, texto) VALUES ?', [values]);
    }
  }
}

function limpiarOpciones(opciones) {
  return (Array.isArray(opciones) ? opciones : [])
    .map((opcion) => String(opcion).trim())
    .filter((opcion) => opcion.length > 0);
}

// Preguntas guardadas de un formulario con el texto de sus opciones, en orden.
async function getEstructuraPreguntas(formularioId) {
  const [preguntas] = await pool.execute(
    'SELECT id, texto, tipo_respuesta FROM preguntas WHERE formulario_id = ? ORDER BY id ASC',
    [formularioId],
  );

  return Promise.all(preguntas.map(async (pregunta) => {
    const [opciones] = await pool.execute(
      'SELECT texto FROM opciones_respuesta WHERE pregunta_id = ? ORDER BY id ASC',
      [pregunta.id],
    );
    return { ...pregunta, opciones: opciones.map((opcion) => opcion.texto) };
  }));
}

// true si las preguntas enviadas tienen el mismo texto, tipo y opciones que las guardadas.
function mismaEstructura(existentes, enviadas) {
  if (existentes.length !== enviadas.length) return false;

  return existentes.every((existente, index) => {
    const enviada = enviadas[index];
    const opcionesEnviadas = TIPOS_CON_OPCIONES.includes(enviada.tipo_respuesta) ? limpiarOpciones(enviada.opciones) : [];

    return existente.texto === String(enviada.texto).trim()
      && existente.tipo_respuesta === enviada.tipo_respuesta
      && existente.opciones.length === opcionesEnviadas.length
      && existente.opciones.every((texto, i) => texto === opcionesEnviadas[i]);
  });
}

async function getPreguntaBasica(id) {
  const [rows] = await pool.execute(
    `SELECT p.id, p.formulario_id, f.departamento_id, d.nombre AS departamento, p.texto, p.tipo_respuesta,
            p.activa, p.fecha_creacion
     FROM preguntas p
     INNER JOIN formularios f ON f.id = p.formulario_id
     INNER JOIN departamentos d ON d.id = f.departamento_id
     WHERE p.id = ?
     LIMIT 1`,
    [id],
  );

  return rows[0] || null;
}

// incluirOcultas = false se usa en el PDF público: las respuestas de texto
// libre marcadas como ocultas no salen ni se cuentan.
async function attachResponseSummary(pregunta, { incluirOcultas = true } = {}) {
  if (pregunta.tipo_respuesta === 'texto_libre') {
    const [respuestas] = await pool.execute(
      `SELECT id, respuesta, oculta, fecha
       FROM respuestas_ciudadanas
       WHERE pregunta_id = ? ${incluirOcultas ? '' : 'AND oculta = 0'}
       ORDER BY fecha DESC`,
      [pregunta.id],
    );

    return {
      ...pregunta,
      total_respuestas: respuestas.length,
      respuestas_texto: respuestas.map((item) => ({ ...item, oculta: Boolean(item.oculta) })),
    };
  }

  const [opciones] = await pool.execute(
    `SELECT o.id, o.texto, COUNT(r.id) AS total_respuestas
     FROM opciones_respuesta o
     LEFT JOIN respuestas_ciudadanas r
       ON r.pregunta_id = o.pregunta_id AND r.respuesta = CAST(o.id AS CHAR)
     WHERE o.pregunta_id = ?
     GROUP BY o.id, o.texto
     ORDER BY o.id ASC`,
    [pregunta.id],
  );

  const total = opciones.reduce((sum, opcion) => sum + Number(opcion.total_respuestas), 0);

  return {
    ...pregunta,
    total_respuestas: total,
    opciones: opciones.map((opcion) => ({
      ...opcion,
      total_respuestas: Number(opcion.total_respuestas),
      porcentaje: total ? Math.round((Number(opcion.total_respuestas) / total) * 100) : 0,
    })),
  };
}

async function listMine(req, res, next) {
  try {
    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, f.activo, f.fecha_creacion, f.departamento_id, d.nombre AS departamento,
              COUNT(DISTINCT p.id) AS total_preguntas,
              COUNT(rc.id) AS total_respuestas
       FROM formularios f
       INNER JOIN departamentos d ON d.id = f.departamento_id
       LEFT JOIN preguntas p ON p.formulario_id = f.id
       LEFT JOIN respuestas_ciudadanas rc ON rc.pregunta_id = p.id
       WHERE f.creado_por = ?
       GROUP BY f.id, f.titulo, f.activo, f.fecha_creacion, f.departamento_id, d.nombre
       ORDER BY f.fecha_creacion DESC`,
      [req.user.id],
    );

    return res.json(
      formularios.map((formulario) => ({
        ...formulario,
        activo: Boolean(formulario.activo),
        total_preguntas: Number(formulario.total_preguntas),
        total_respuestas: Number(formulario.total_respuestas),
      })),
    );
  } catch (error) {
    return next(error);
  }
}

async function createMine(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const { titulo, preguntas } = req.body;
    const tituloTrimmed = String(titulo || '').trim();

    const errorTitulo = validarTitulo(tituloTrimmed);
    if (errorTitulo) {
      return res.status(400).json({ message: errorTitulo });
    }

    const errorPreguntas = validarPreguntas(preguntas);
    if (errorPreguntas) {
      return res.status(400).json({ message: errorPreguntas });
    }

    const departamentoId = req.user.departamento_id;
    if (!departamentoId) {
      return res.status(400).json({
        message: 'Su cuenta no tiene un departamento asignado. Actualice su perfil antes de crear formularios.',
      });
    }

    await connection.beginTransaction();

    const [result] = await connection.execute(
      `INSERT INTO formularios (departamento_id, titulo, creado_por)
       VALUES (?, ?, ?)`,
      [departamentoId, tituloTrimmed, req.user.id],
    );

    const formularioId = result.insertId;
    await insertarPreguntas(connection, formularioId, preguntas);

    await connection.commit();

    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, f.activo, f.fecha_creacion, f.departamento_id, d.nombre AS departamento
       FROM formularios f
       INNER JOIN departamentos d ON d.id = f.departamento_id
       WHERE f.id = ?
       LIMIT 1`,
      [formularioId],
    );

    const [preguntasCreadas] = await pool.execute(
      `SELECT id, texto, tipo_respuesta, activa, fecha_creacion
       FROM preguntas WHERE formulario_id = ? ORDER BY id ASC`,
      [formularioId],
    );

    const preguntasConResumen = await Promise.all(preguntasCreadas.map((pregunta) => attachResponseSummary(pregunta)));

    return res.status(201).json({
      ...formularios[0],
      activo: Boolean(formularios[0].activo),
      preguntas: preguntasConResumen,
    });
  } catch (error) {
    await connection.rollback();

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ message: 'El departamento asignado a su cuenta no es válido' });
    }

    return next(error);
  } finally {
    connection.release();
  }
}

async function getMineOne(req, res, next) {
  try {
    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, f.activo, f.fecha_creacion, f.departamento_id, f.creado_por, d.nombre AS departamento
       FROM formularios f
       INNER JOIN departamentos d ON d.id = f.departamento_id
       WHERE f.id = ?
       LIMIT 1`,
      [req.params.id],
    );

    const formulario = formularios[0];
    if (!formulario) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    if (Number(formulario.creado_por) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Solo puede ver sus propios formularios' });
    }

    const [preguntas] = await pool.execute(
      `SELECT id, texto, tipo_respuesta, activa, fecha_creacion
       FROM preguntas WHERE formulario_id = ? ORDER BY id ASC`,
      [formulario.id],
    );

    const preguntasConResumen = await Promise.all(preguntas.map((pregunta) => attachResponseSummary(pregunta)));

    return res.json({ ...formulario, activo: Boolean(formulario.activo), preguntas: preguntasConResumen });
  } catch (error) {
    return next(error);
  }
}

async function updateMine(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const [formularios] = await pool.execute(
      'SELECT id, creado_por FROM formularios WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    const formulario = formularios[0];
    if (!formulario) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    if (Number(formulario.creado_por) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Solo puede editar sus propios formularios' });
    }

    const { titulo, preguntas } = req.body;
    const tituloTrimmed = String(titulo || '').trim();

    const errorTitulo = validarTitulo(tituloTrimmed);
    if (errorTitulo) {
      return res.status(400).json({ message: errorTitulo });
    }

    const errorPreguntas = validarPreguntas(preguntas);
    if (errorPreguntas) {
      return res.status(400).json({ message: errorPreguntas });
    }

    const [[{ total_respuestas: totalRespuestas }]] = await pool.execute(
      `SELECT COUNT(*) AS total_respuestas
       FROM respuestas_ciudadanas rc
       INNER JOIN preguntas p ON p.id = rc.pregunta_id
       WHERE p.formulario_id = ?`,
      [req.params.id],
    );

    // Reemplazar las preguntas borra en cascada sus respuestas. Si el formulario ya
    // tiene respuestas, solo se permite cambiar el título y la visibilidad de cada pregunta.
    const existentes = totalRespuestas > 0 ? await getEstructuraPreguntas(req.params.id) : null;
    if (existentes && !mismaEstructura(existentes, preguntas)) {
      return res.status(409).json({
        message: 'Este formulario ya tiene respuestas: no se pueden cambiar sus preguntas ni opciones sin perderlas. '
          + 'Puede cambiar el título o mostrar u ocultar preguntas, o crear un formulario nuevo.',
      });
    }

    await connection.beginTransaction();

    await connection.execute(
      'UPDATE formularios SET titulo = ? WHERE id = ?',
      [tituloTrimmed, req.params.id],
    );

    if (existentes) {
      for (const [index, existente] of existentes.entries()) {
        const activa = preguntas[index].activa === undefined ? true : Boolean(preguntas[index].activa);
        await connection.execute('UPDATE preguntas SET activa = ? WHERE id = ?', [activa, existente.id]);
      }
    } else {
      await connection.execute('DELETE FROM preguntas WHERE formulario_id = ?', [req.params.id]);
      await insertarPreguntas(connection, req.params.id, preguntas);
    }

    await connection.commit();

    const [preguntasActualizadas] = await pool.execute(
      `SELECT id, texto, tipo_respuesta, activa, fecha_creacion
       FROM preguntas WHERE formulario_id = ? ORDER BY id ASC`,
      [req.params.id],
    );

    const preguntasConResumen = await Promise.all(
      preguntasActualizadas.map((pregunta) => attachResponseSummary(pregunta)),
    );

    return res.json({ id: Number(req.params.id), titulo: tituloTrimmed, preguntas: preguntasConResumen });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

// Cambia solo el estado: no toca las preguntas, así no se pierden sus respuestas.
async function updateEstadoMine(req, res, next) {
  try {
    const { activo } = req.body;

    if (typeof activo !== 'boolean') {
      return res.status(400).json({ message: 'El estado debe ser activo o inactivo' });
    }

    const [formularios] = await pool.execute(
      'SELECT id, creado_por FROM formularios WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    const formulario = formularios[0];
    if (!formulario) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    if (Number(formulario.creado_por) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Solo puede cambiar el estado de sus propios formularios' });
    }

    await pool.execute('UPDATE formularios SET activo = ? WHERE id = ?', [activo, req.params.id]);

    return res.json({ id: Number(req.params.id), activo });
  } catch (error) {
    return next(error);
  }
}

async function updateEstadoAdmin(req, res, next) {
  try {
    const { activo } = req.body;

    if (typeof activo !== 'boolean') {
      return res.status(400).json({ message: 'El estado debe ser activo o inactivo' });
    }

    const [formularios] = await pool.execute(
      'SELECT id FROM formularios WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    if (!formularios[0]) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    await pool.execute('UPDATE formularios SET activo = ? WHERE id = ?', [activo, req.params.id]);

    return res.json({ id: Number(req.params.id), activo });
  } catch (error) {
    return next(error);
  }
}

async function updateEstadoPreguntaAdmin(req, res, next) {
  try {
    const { activa } = req.body;

    if (typeof activa !== 'boolean') {
      return res.status(400).json({ message: 'El estado debe ser activa o inactiva' });
    }

    const [preguntas] = await pool.execute(
      'SELECT id FROM preguntas WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    if (!preguntas[0]) {
      return res.status(404).json({ message: 'Pregunta no encontrada' });
    }

    await pool.execute('UPDATE preguntas SET activa = ? WHERE id = ?', [activa, req.params.id]);

    return res.json({ id: Number(req.params.id), activa });
  } catch (error) {
    return next(error);
  }
}

// Oculta o vuelve a mostrar una respuesta de texto libre en el PDF público.
async function updateVisibilidadRespuestaMine(req, res, next) {
  try {
    const { oculta } = req.body;

    if (typeof oculta !== 'boolean') {
      return res.status(400).json({ message: 'Indique si la respuesta queda oculta o visible' });
    }

    const [rows] = await pool.execute(
      `SELECT rc.id, p.tipo_respuesta, f.creado_por
       FROM respuestas_ciudadanas rc
       INNER JOIN preguntas p ON p.id = rc.pregunta_id
       INNER JOIN formularios f ON f.id = p.formulario_id
       WHERE rc.id = ? AND f.id = ?
       LIMIT 1`,
      [req.params.respuestaId, req.params.id],
    );

    const respuesta = rows[0];
    if (!respuesta) {
      return res.status(404).json({ message: 'Respuesta no encontrada' });
    }

    if (Number(respuesta.creado_por) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Solo puede moderar respuestas de sus propios formularios' });
    }

    if (respuesta.tipo_respuesta !== 'texto_libre') {
      return res.status(400).json({ message: 'Solo se pueden ocultar respuestas de texto libre' });
    }

    await pool.execute('UPDATE respuestas_ciudadanas SET oculta = ? WHERE id = ?', [oculta, respuesta.id]);

    return res.json({ id: Number(respuesta.id), oculta });
  } catch (error) {
    return next(error);
  }
}

async function updateVisibilidadRespuestaAdmin(req, res, next) {
  try {
    const { oculta } = req.body;

    if (typeof oculta !== 'boolean') {
      return res.status(400).json({ message: 'Indique si la respuesta queda oculta o visible' });
    }

    const [rows] = await pool.execute(
      `SELECT rc.id, p.tipo_respuesta
       FROM respuestas_ciudadanas rc
       INNER JOIN preguntas p ON p.id = rc.pregunta_id
       WHERE rc.id = ? AND p.formulario_id = ?
       LIMIT 1`,
      [req.params.respuestaId, req.params.id],
    );

    const respuesta = rows[0];
    if (!respuesta) {
      return res.status(404).json({ message: 'Respuesta no encontrada' });
    }

    if (respuesta.tipo_respuesta !== 'texto_libre') {
      return res.status(400).json({ message: 'Solo se pueden ocultar respuestas de texto libre' });
    }

    await pool.execute('UPDATE respuestas_ciudadanas SET oculta = ? WHERE id = ?', [oculta, respuesta.id]);

    return res.json({ id: Number(respuesta.id), oculta });
  } catch (error) {
    return next(error);
  }
}

async function removeMine(req, res, next) {
  try {
    const [formularios] = await pool.execute(
      'SELECT id, creado_por FROM formularios WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    const formulario = formularios[0];
    if (!formulario) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    if (Number(formulario.creado_por) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Solo puede eliminar sus propios formularios' });
    }

    await pool.execute('DELETE FROM formularios WHERE id = ?', [req.params.id]);

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listMine,
  createMine,
  getMineOne,
  updateMine,
  updateEstadoMine,
  updateEstadoAdmin,
  updateEstadoPreguntaAdmin,
  updateVisibilidadRespuestaMine,
  updateVisibilidadRespuestaAdmin,
  removeMine,
  getPreguntaBasica,
  attachResponseSummary,
};
