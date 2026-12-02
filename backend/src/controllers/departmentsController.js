const pool = require('../config/db');

const NOMBRE_MAX = 100;

function cleanDepartmentName(nombre) {
  return String(nombre || '').trim().replace(/\s+/g, ' ');
}

async function list(req, res, next) {
  try {
    const [rows] = await pool.execute(
      'SELECT id, nombre FROM departamentos ORDER BY nombre ASC',
    );

    return res.json(rows);
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  const cleanName = cleanDepartmentName(req.body.nombre);

  try {
    if (!cleanName) {
      return res.status(400).json({ message: 'El nombre del departamento es obligatorio' });
    }

    if (cleanName.length > NOMBRE_MAX) {
      return res.status(400).json({ message: `El nombre del departamento no puede superar los ${NOMBRE_MAX} caracteres` });
    }

    const [result] = await pool.execute(
      'INSERT INTO departamentos (nombre) VALUES (?)',
      [cleanName],
    );

    return res.status(201).json({ id: result.insertId, nombre: cleanName });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'El departamento ya existe' });
    }

    return next(error);
  }
}

async function update(req, res, next) {
  const cleanName = cleanDepartmentName(req.body.nombre);

  try {
    if (!cleanName) {
      return res.status(400).json({ message: 'El nombre del departamento es obligatorio' });
    }

    if (cleanName.length > NOMBRE_MAX) {
      return res.status(400).json({ message: `El nombre del departamento no puede superar los ${NOMBRE_MAX} caracteres` });
    }

    const [result] = await pool.execute(
      'UPDATE departamentos SET nombre = ? WHERE id = ?',
      [cleanName, req.params.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Departamento no encontrado' });
    }

    return res.json({ id: Number(req.params.id), nombre: cleanName });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'El departamento ya existe' });
    }

    return next(error);
  }
}

const LINKED_DATA_MESSAGE = 'No se puede eliminar el departamento porque tiene datos vinculados.';

async function remove(req, res, next) {
  try {
    // Solo se elimina un departamento sin usuarios ni formularios. La base de datos
    // también lo impide con sus llaves foráneas (ver el catch de abajo).
    const [[vinculos]] = await pool.execute(
      `SELECT EXISTS(SELECT 1 FROM usuarios WHERE departamento_id = ?)
           OR EXISTS(SELECT 1 FROM formularios WHERE departamento_id = ?) AS tiene`,
      [req.params.id, req.params.id],
    );

    if (vinculos.tiene) {
      return res.status(409).json({ message: LINKED_DATA_MESSAGE });
    }

    const [result] = await pool.execute('DELETE FROM departamentos WHERE id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Departamento no encontrado' });
    }

    return res.status(204).send();
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({ message: LINKED_DATA_MESSAGE });
    }

    return next(error);
  }
}

module.exports = { list, create, update, remove };
