const pool = require('../config/db');
const { getPreguntaBasica, attachResponseSummary } = require('./formsController');

function assertOwnDepartment(req, departamentoId) {
  return req.user.rol === 'superadmin' || Number(req.user.departamento_id) === Number(departamentoId);
}

async function listAdministradores(req, res, next) {
  try {
    if (!assertOwnDepartment(req, req.params.id)) {
      return res.status(403).json({ message: 'No autorizado para consultar otro departamento' });
    }

    const [departamentos] = await pool.execute(
      'SELECT id, nombre FROM departamentos WHERE id = ? LIMIT 1',
      [req.params.id],
    );

    const departamento = departamentos[0];
    if (!departamento) {
      return res.status(404).json({ message: 'Departamento no encontrado' });
    }

    const excludeSelfId = req.user.rol === 'admin' ? req.user.id : 0;

    const [administradores] = await pool.execute(
      `SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE r.nombre IN ('admin', 'superadmin') AND u.departamento_id = ? AND u.id != ?
       ORDER BY u.nombre ASC`,
      [req.params.id, excludeSelfId],
    );

    return res.json({ departamento, administradores });
  } catch (error) {
    return next(error);
  }
}

async function listFormularios(req, res, next) {
  try {
    const [usuarios] = await pool.execute(
      `SELECT u.id, u.nombre, u.departamento_id, r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.params.id],
    );

    const administrador = usuarios[0];
    if (!administrador || !['admin', 'superadmin'].includes(administrador.rol)) {
      return res.status(404).json({ message: 'Administrador no encontrado' });
    }

    if (!assertOwnDepartment(req, administrador.departamento_id)) {
      return res.status(403).json({ message: 'No autorizado para consultar otro departamento' });
    }

    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, f.activo, f.fecha_creacion,
              COUNT(DISTINCT p.id) AS total_preguntas,
              COUNT(rc.id) AS total_respuestas
       FROM formularios f
       LEFT JOIN preguntas p ON p.formulario_id = f.id
       LEFT JOIN respuestas_ciudadanas rc ON rc.pregunta_id = p.id
       WHERE f.creado_por = ?
      GROUP BY f.id, f.titulo, f.activo, f.fecha_creacion
       ORDER BY f.fecha_creacion DESC`,
      [req.params.id],
    );

    return res.json({
      administrador: { id: administrador.id, nombre: administrador.nombre },
      formularios: formularios.map((formulario) => ({
        ...formulario,
        activo: Boolean(formulario.activo),
        total_preguntas: Number(formulario.total_preguntas),
        total_respuestas: Number(formulario.total_respuestas),
      })),
    });
  } catch (error) {
    return next(error);
  }
}

async function listPreguntasDeFormulario(req, res, next) {
  try {
    const [formularios] = await pool.execute(
      `SELECT f.id, f.titulo, f.activo, f.departamento_id
       FROM formularios f
       WHERE f.id = ?
       LIMIT 1`,
      [req.params.id],
    );

    const formulario = formularios[0];
    if (!formulario) {
      return res.status(404).json({ message: 'Formulario no encontrado' });
    }

    if (!assertOwnDepartment(req, formulario.departamento_id)) {
      return res.status(403).json({ message: 'No autorizado para consultar otro departamento' });
    }

    const [preguntas] = await pool.execute(
      `SELECT p.id, p.texto, p.tipo_respuesta, p.activa, p.fecha_creacion,
              COUNT(r.id) AS total_respuestas
       FROM preguntas p
       LEFT JOIN respuestas_ciudadanas r ON r.pregunta_id = p.id
       WHERE p.formulario_id = ?
       GROUP BY p.id
       ORDER BY p.fecha_creacion ASC`,
      [req.params.id],
    );

    return res.json({
      formulario: { id: formulario.id, titulo: formulario.titulo, activo: Boolean(formulario.activo) },
      preguntas,
    });
  } catch (error) {
    return next(error);
  }
}

async function getPregunta(req, res, next) {
  try {
    const pregunta = await getPreguntaBasica(req.params.id);

    if (!pregunta) {
      return res.status(404).json({ message: 'Pregunta no encontrada' });
    }

    if (!assertOwnDepartment(req, pregunta.departamento_id)) {
      return res.status(403).json({ message: 'No autorizado para consultar otro departamento' });
    }

    const withSummary = await attachResponseSummary(pregunta);
    return res.json(withSummary);
  } catch (error) {
    return next(error);
  }
}

module.exports = { listAdministradores, listFormularios, listPreguntasDeFormulario, getPregunta };
