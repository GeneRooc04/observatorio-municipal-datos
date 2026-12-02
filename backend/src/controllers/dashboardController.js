const pool = require('../config/db');

const VALID_PERIODS = ['7d', '30d', 'year'];

function resolvePeriod(period) {
  return VALID_PERIODS.includes(period) ? period : '30d';
}

function getPeriodStart(period) {
  const now = new Date();

  if (period === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  if (period === 'year') {
    return new Date(now.getFullYear(), 0, 1);
  }

  const start = new Date(now);
  start.setDate(start.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return start;
}

function getWeekAgo() {
  const start = new Date();
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  return start;
}

function fillDailySeries(rows, periodStart) {
  const totalsByDay = new Map(
    rows.map((row) => [
      row.day instanceof Date ? row.day.toISOString().slice(0, 10) : String(row.day),
      Number(row.total),
    ]),
  );

  const series = [];
  const cursor = new Date(periodStart);
  cursor.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  while (cursor <= today) {
    const key = cursor.toISOString().slice(0, 10);
    series.push({ day: key, total: totalsByDay.get(key) || 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  return series;
}

async function getSuperadminDashboard(period) {
  const periodStart = getPeriodStart(period);
  const weekAgo = getWeekAgo();

  const [[{ departamentos }]] = await pool.execute('SELECT COUNT(*) AS departamentos FROM departamentos');
  const [[{ formularios }]] = await pool.execute('SELECT COUNT(*) AS formularios FROM formularios');
  const [[{ respuestas }]] = await pool.execute(
    'SELECT COUNT(*) AS respuestas FROM respuestas_ciudadanas WHERE fecha >= ?',
    [periodStart],
  );
  const [[{ respuestas_semana }]] = await pool.execute(
    'SELECT COUNT(*) AS respuestas_semana FROM respuestas_ciudadanas WHERE fecha >= ?',
    [weekAgo],
  );
  const [[{ administradores }]] = await pool.execute(
    `SELECT COUNT(*) AS administradores
     FROM usuarios u
     INNER JOIN roles r ON r.id = u.rol_id
     WHERE r.nombre IN ('admin', 'superadmin')`,
  );

  const [barList] = await pool.execute(
    `SELECT d.nombre AS label, COUNT(rc.id) AS total
     FROM departamentos d
     LEFT JOIN formularios f ON f.departamento_id = d.id
     LEFT JOIN preguntas p ON p.formulario_id = f.id
     LEFT JOIN respuestas_ciudadanas rc ON rc.pregunta_id = p.id AND rc.fecha >= ?
     GROUP BY d.id, d.nombre
     ORDER BY total DESC, d.nombre ASC
     LIMIT 5`,
    [periodStart],
  );

  const [dailyRows] = await pool.execute(
    `SELECT DATE(fecha) AS day, COUNT(*) AS total
     FROM respuestas_ciudadanas
     WHERE fecha >= ?
     GROUP BY DATE(fecha)
     ORDER BY day ASC`,
    [periodStart],
  );

  return {
    period,
    stats: [
      { label: 'Departamentos', value: departamentos },
      { label: 'Formularios', value: formularios },
      { label: 'Respuestas', value: respuestas, badge: `${respuestas_semana} esta semana` },
      { label: 'Administradores', value: administradores },
    ],
    barListTitle: 'Respuestas por departamento',
    barList: barList.map((row) => ({ label: row.label, total: Number(row.total) })),
    dailyResponses: fillDailySeries(dailyRows, periodStart),
  };
}

async function getAdminDashboard(user, period) {
  const periodStart = getPeriodStart(period);
  const weekAgo = getWeekAgo();

  if (!user.departamento_id) {
    return {
      period,
      stats: [
        { label: 'Mis formularios', value: 0 },
        { label: 'Preguntas activas', value: 0 },
        { label: 'Respuestas recibidas', value: 0 },
        { label: 'Compañeros en mi departamento', value: 0 },
      ],
      barListTitle: 'Mis preguntas con más respuestas',
      barList: [],
      dailyResponses: fillDailySeries([], periodStart),
      departamento: null,
    };
  }

  const [[{ mis_formularios }]] = await pool.execute(
    'SELECT COUNT(*) AS mis_formularios FROM formularios WHERE creado_por = ?',
    [user.id],
  );
  const [[{ total_preguntas }]] = await pool.execute(
    `SELECT COUNT(*) AS total_preguntas
     FROM preguntas p
     INNER JOIN formularios f ON f.id = p.formulario_id
     WHERE f.creado_por = ?`,
    [user.id],
  );
  const [[{ preguntas_activas }]] = await pool.execute(
    `SELECT COUNT(*) AS preguntas_activas
     FROM preguntas p
     INNER JOIN formularios f ON f.id = p.formulario_id
     WHERE f.creado_por = ? AND p.activa = TRUE`,
    [user.id],
  );
  const [[{ respuestas_recibidas }]] = await pool.execute(
    `SELECT COUNT(rc.id) AS respuestas_recibidas
     FROM respuestas_ciudadanas rc
     INNER JOIN preguntas p ON p.id = rc.pregunta_id
     INNER JOIN formularios f ON f.id = p.formulario_id
     WHERE f.creado_por = ? AND rc.fecha >= ?`,
    [user.id, periodStart],
  );
  const [[{ respuestas_semana }]] = await pool.execute(
    `SELECT COUNT(rc.id) AS respuestas_semana
     FROM respuestas_ciudadanas rc
     INNER JOIN preguntas p ON p.id = rc.pregunta_id
     INNER JOIN formularios f ON f.id = p.formulario_id
     WHERE f.creado_por = ? AND rc.fecha >= ?`,
    [user.id, weekAgo],
  );

  const [departamentos] = await pool.execute(
    'SELECT nombre FROM departamentos WHERE id = ? LIMIT 1',
    [user.departamento_id],
  );

  const [[{ companeros }]] = await pool.execute(
    `SELECT COUNT(*) AS companeros
     FROM usuarios u
     INNER JOIN roles r ON r.id = u.rol_id
     WHERE r.nombre IN ('admin', 'superadmin') AND u.departamento_id = ?`,
    [user.departamento_id],
  );

  const [barListRows] = await pool.execute(
    `SELECT p.texto AS label, COUNT(rc.id) AS total
     FROM preguntas p
     INNER JOIN formularios f ON f.id = p.formulario_id
     LEFT JOIN respuestas_ciudadanas rc ON rc.pregunta_id = p.id AND rc.fecha >= ?
     WHERE f.creado_por = ?
     GROUP BY p.id, p.texto
     ORDER BY total DESC, p.fecha_creacion DESC
     LIMIT 5`,
    [periodStart, user.id],
  );

  const [dailyRows] = await pool.execute(
    `SELECT DATE(rc.fecha) AS day, COUNT(*) AS total
     FROM respuestas_ciudadanas rc
     INNER JOIN preguntas p ON p.id = rc.pregunta_id
     INNER JOIN formularios f ON f.id = p.formulario_id
     WHERE f.creado_por = ? AND rc.fecha >= ?
     GROUP BY DATE(rc.fecha)
     ORDER BY day ASC`,
    [user.id, periodStart],
  );

  return {
    period,
    stats: [
      { label: 'Mis formularios', value: mis_formularios, subtitle: `${total_preguntas} preguntas en total` },
      { label: 'Preguntas activas', value: preguntas_activas },
      { label: 'Respuestas recibidas', value: respuestas_recibidas, badge: `${respuestas_semana} esta semana` },
      { label: 'Compañeros en mi departamento', value: companeros },
    ],
    barListTitle: 'Mis preguntas con más respuestas',
    barList: barListRows.map((row) => ({ label: row.label, total: Number(row.total) })),
    dailyResponses: fillDailySeries(dailyRows, periodStart),
    departamento: departamentos[0] || null,
  };
}

async function getDashboard(req, res, next) {
  try {
    const period = resolvePeriod(req.query.period);
    const data = req.user.rol === 'superadmin'
      ? await getSuperadminDashboard(period)
      : await getAdminDashboard(req.user, period);

    return res.json(data);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboard };
