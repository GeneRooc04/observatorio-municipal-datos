CREATE DATABASE IF NOT EXISTS observatorio_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE observatorio_db;

CREATE TABLE roles (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(50) NOT NULL UNIQUE   -- 'superadmin', 'admin'
);

INSERT INTO roles (nombre) VALUES
  ('superadmin'),
  ('admin');

CREATE TABLE departamentos (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  cedula            VARCHAR(20) NOT NULL UNIQUE,
  nombre            VARCHAR(150) NOT NULL,
  correo            VARCHAR(150) NOT NULL UNIQUE,
  contrasena_hash   VARCHAR(255) NOT NULL,
  rol_id            INT NOT NULL,
  departamento_id   INT NULL,
  activo            BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_creacion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acceso     DATETIME NULL,
  debe_cambiar_contrasena BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_usuarios_rol FOREIGN KEY (rol_id) REFERENCES roles(id),
  CONSTRAINT fk_usuarios_departamento FOREIGN KEY (departamento_id) REFERENCES departamentos(id)
);

CREATE TABLE formularios (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  departamento_id   INT NOT NULL,
  titulo            VARCHAR(200) NOT NULL,
  activo            BOOLEAN NOT NULL DEFAULT FALSE,
  creado_por        INT NOT NULL,
  fecha_creacion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_formularios_departamento FOREIGN KEY (departamento_id) REFERENCES departamentos(id),
  CONSTRAINT fk_formularios_usuario FOREIGN KEY (creado_por) REFERENCES usuarios(id)
);

CREATE TABLE preguntas (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  formulario_id     INT NOT NULL,
  texto             VARCHAR(500) NOT NULL,
  tipo_respuesta    ENUM('texto_libre', 'opcion_unica', 'opcion_multiple') NOT NULL DEFAULT 'texto_libre',
  activa            BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_creacion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_preguntas_formulario FOREIGN KEY (formulario_id) REFERENCES formularios(id) ON DELETE CASCADE
);

CREATE TABLE opciones_respuesta (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  pregunta_id   INT NOT NULL,
  texto         VARCHAR(200) NOT NULL,
  CONSTRAINT fk_opciones_pregunta FOREIGN KEY (pregunta_id) REFERENCES preguntas(id) ON DELETE CASCADE
);

CREATE TABLE respuestas_ciudadanas (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  pregunta_id   INT NOT NULL,
  respuesta     VARCHAR(1000) NOT NULL,
  oculta        BOOLEAN NOT NULL DEFAULT FALSE,
  fecha         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_respuestas_pregunta FOREIGN KEY (pregunta_id) REFERENCES preguntas(id) ON DELETE CASCADE
);

CREATE TABLE codigos_recuperacion (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id        INT NOT NULL,
  codigo_hash       VARCHAR(255) NOT NULL,
  expira_en         DATETIME NOT NULL,
  usado             BOOLEAN NOT NULL DEFAULT FALSE,
  intentos          INT NOT NULL DEFAULT 0,
  fecha_creacion    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_codigos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE INDEX idx_formularios_departamento ON formularios(departamento_id);
CREATE INDEX idx_formularios_creado_por ON formularios(creado_por);
CREATE INDEX idx_formularios_activo ON formularios(activo);
CREATE INDEX idx_preguntas_formulario ON preguntas(formulario_id);
CREATE INDEX idx_preguntas_activa ON preguntas(activa);
CREATE INDEX idx_respuestas_pregunta ON respuestas_ciudadanas(pregunta_id);
CREATE INDEX idx_codigos_usuario ON codigos_recuperacion(usuario_id);
