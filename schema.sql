-- ============================================================================
-- MAPA MULTICAPA DEL ESTADO ARGENTINO — ESQUEMA POSTGRESQL (FASE 3 AUDITADO)
-- Motor: PostgreSQL 16+
-- Modelo: Dígrafo multicapa (organismos = nodos, relaciones = aristas dirigidas)
--         con jerarquía recursiva tipo "mamushka" (niveles 0..6 + 99 externos)
--         y consultas WITH RECURSIVE protegidas contra ciclos.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. TABLA DE NODOS: organismos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organismos (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  sigla VARCHAR(32),
  nivel_jerarquico INT NOT NULL CHECK (nivel_jerarquico IN (0, 1, 2, 3, 4, 5, 6, 99)),
  tipo VARCHAR(32) NOT NULL CHECK (
    tipo IN (
      'centralizado',
      'descentralizado',
      'desconcentrado',
      'autarquico',
      'fondo_fiduciario',
      'organo_control',
      'fuente_recursos',
      'jurisdiccion_provincial',
      'organismo_provincial',
      'municipio',
      'externo'
    )
  ),
  nodo_padre_id INT REFERENCES organismos(id) ON DELETE RESTRICT,
  descripcion TEXT,
  fuente_normativa TEXT,
  fuente_url TEXT CHECK (fuente_url IS NULL OR fuente_url ~* '^https?://'),
  fuente_datos TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_organismos_no_autopadre
    CHECK (nodo_padre_id IS NULL OR nodo_padre_id <> id),
  CONSTRAINT chk_organismos_raiz_sin_padre
    CHECK (nivel_jerarquico <> 0 OR nodo_padre_id IS NULL),
  CONSTRAINT chk_organismos_externo_sin_padre
    CHECK (tipo <> 'externo' OR (nivel_jerarquico = 99 AND nodo_padre_id IS NULL)),
  CONSTRAINT chk_organismos_nivel_externo_tipo
    CHECK (nivel_jerarquico <> 99 OR tipo = 'externo')
);

COMMENT ON TABLE organismos IS
  'Nodos del dígrafo institucional del Estado Argentino, fuentes de recursos y organismos externos.';
COMMENT ON COLUMN organismos.nivel_jerarquico IS
  '0 = Estado Nacional, 1 = Poderes / Ministerio Público, 2 = Presidencia / JGM / Ministerios / Control de 1er nivel, 3 = Secretarías / Entes / Fuentes, 4 = Subsecretarías / Direcciones / UAI, 5 = Fondos / Programas, 6 = Unidades Ejecutoras, 99 = Organismo Externo.';

-- ----------------------------------------------------------------------------
-- 2. TABLA DE ARISTAS DIRIGIDAS: relaciones
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS relaciones (
  id SERIAL PRIMARY KEY,
  origen_id INT NOT NULL REFERENCES organismos(id) ON DELETE CASCADE,
  destino_id INT NOT NULL REFERENCES organismos(id) ON DELETE CASCADE,
  capa VARCHAR(32) NOT NULL CHECK (
    capa IN ('jerarquia', 'fondos', 'fondos_discrecionales', 'control', 'influencia_externa')
  ),
  subtipo TEXT NOT NULL CHECK (length(trim(subtipo)) > 0),
  peso_influencia INT NOT NULL DEFAULT 3 CHECK (peso_influencia BETWEEN 1 AND 5),
  descripcion TEXT,
  fuente_normativa TEXT NOT NULL CHECK (length(trim(fuente_normativa)) > 0),
  fuente_url TEXT CHECK (fuente_url IS NULL OR fuente_url ~* '^https?://'),
  fuente_datos TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_relaciones_no_bucle_directo
    CHECK (origen_id <> destino_id),
  CONSTRAINT uq_relaciones_arista
    UNIQUE (origen_id, destino_id, capa, subtipo)
);

COMMENT ON TABLE relaciones IS
  'Aristas dirigidas multicapa (jerarquía, fondos, control, influencia externa).';

-- ----------------------------------------------------------------------------
-- 2B. TABLA HERMANA DE PODER REAL: relaciones_poder (comparte nodos organismos)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS relaciones_poder (
  id SERIAL PRIMARY KEY,
  origen_id INT NOT NULL REFERENCES organismos(id) ON DELETE CASCADE,
  destino_id INT NOT NULL REFERENCES organismos(id) ON DELETE CASCADE,
  dimension VARCHAR(32) NOT NULL CHECK (
    dimension IN (
      'normativa',
      'designacion_remocion',
      'contrapeso_veto',
      'coercion_fiscal',
      'influencia_externa'
    )
  ),
  subtipo TEXT NOT NULL CHECK (length(trim(subtipo)) > 0),
  requiere_ratificacion BOOLEAN NOT NULL DEFAULT FALSE,
  mecanismo_constitucional TEXT,
  peso_poder INT NOT NULL DEFAULT 3 CHECK (peso_poder BETWEEN 1 AND 5),
  descripcion TEXT,
  fuente_normativa TEXT NOT NULL CHECK (length(trim(fuente_normativa)) > 0),
  fuente_url TEXT CHECK (fuente_url IS NULL OR fuente_url ~* '^https?://'),
  fuente_datos TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_relaciones_poder_no_bucle_directo
    CHECK (origen_id <> destino_id),
  CONSTRAINT uq_relaciones_poder_arista
    UNIQUE (origen_id, destino_id, dimension, subtipo)
);

COMMENT ON TABLE relaciones_poder IS
  'Aristas dirigidas del Mapa del Poder Real del Estado (supremacía normativa, designaciones, contrapesos, palanca fiscal e influencia externa) sobre la misma tabla canónica organismos.';

-- ----------------------------------------------------------------------------
-- 3. ÍNDICES DE RENDIMIENTO PARA GRAFOS Y DRILL-DOWN
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_organismos_padre
  ON organismos (nodo_padre_id);

CREATE INDEX IF NOT EXISTS idx_organismos_nivel
  ON organismos (nivel_jerarquico);

CREATE INDEX IF NOT EXISTS idx_organismos_tipo
  ON organismos (tipo);

CREATE INDEX IF NOT EXISTS idx_organismos_activo
  ON organismos (activo)
  WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS idx_organismos_sigla
  ON organismos (sigla);

CREATE INDEX IF NOT EXISTS idx_relaciones_origen
  ON relaciones (origen_id);

CREATE INDEX IF NOT EXISTS idx_relaciones_destino
  ON relaciones (destino_id);

CREATE INDEX IF NOT EXISTS idx_relaciones_capa
  ON relaciones (capa);

CREATE INDEX IF NOT EXISTS idx_relaciones_capa_origen_destino
  ON relaciones (capa, origen_id, destino_id);

CREATE INDEX IF NOT EXISTS idx_relaciones_destino_capa
  ON relaciones (destino_id, capa);

CREATE INDEX IF NOT EXISTS idx_relaciones_poder_origen
  ON relaciones_poder (origen_id);

CREATE INDEX IF NOT EXISTS idx_relaciones_poder_destino
  ON relaciones_poder (destino_id);

CREATE INDEX IF NOT EXISTS idx_relaciones_poder_dimension
  ON relaciones_poder (dimension);

CREATE INDEX IF NOT EXISTS idx_relaciones_poder_dim_orig_dest
  ON relaciones_poder (dimension, origen_id, destino_id);

-- ----------------------------------------------------------------------------
-- 4. INTEGRIDAD ANTI-CICLOS EN ÁRBOL JERÁRQUICO Y TIMESTAMP AUTOMÁTICO
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_actualizar_timestamp_organismos()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.actualizado_en := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_organismos_actualizado_en ON organismos;
CREATE TRIGGER trg_organismos_actualizado_en
BEFORE UPDATE ON organismos
FOR EACH ROW
EXECUTE FUNCTION fn_actualizar_timestamp_organismos();

CREATE OR REPLACE FUNCTION fn_evitar_ciclo_jerarquico()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_hay_ciclo BOOLEAN;
BEGIN
  IF NEW.nodo_padre_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.nodo_padre_id IS NOT DISTINCT FROM OLD.nodo_padre_id THEN
    RETURN NEW;
  END IF;

  WITH RECURSIVE cadena_ancestros AS (
    SELECT o.id, o.nodo_padre_id, ARRAY[o.id] AS visitados
    FROM organismos o
    WHERE o.id = NEW.nodo_padre_id

    UNION ALL

    SELECT padre.id, padre.nodo_padre_id, ca.visitados || padre.id
    FROM organismos padre
    INNER JOIN cadena_ancestros ca ON padre.id = ca.nodo_padre_id
    WHERE NOT (padre.id = ANY(ca.visitados))
  )
  SELECT EXISTS (
    SELECT 1 FROM cadena_ancestros WHERE id = NEW.id
  )
  INTO v_hay_ciclo;

  IF v_hay_ciclo THEN
    RAISE EXCEPTION 'Ciclo jerárquico detectado: el organismo % no puede descender de %',
      NEW.id, NEW.nodo_padre_id
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_organismos_sin_ciclo ON organismos;
CREATE TRIGGER trg_organismos_sin_ciclo
BEFORE INSERT OR UPDATE OF nodo_padre_id ON organismos
FOR EACH ROW
EXECUTE FUNCTION fn_evitar_ciclo_jerarquico();

-- ----------------------------------------------------------------------------
-- 5. VISTA CONSOLIDADA DE NODOS CON CONTEO DE HIJOS (EVITA N+1)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_organismos_grafo AS
SELECT
  o.id,
  o.nombre,
  o.sigla,
  o.nivel_jerarquico,
  o.tipo,
  o.nodo_padre_id,
  o.descripcion,
  o.fuente_normativa,
  o.fuente_url,
  o.fuente_datos,
  o.activo,
  o.creado_en,
  o.actualizado_en,
  COALESCE(h.cantidad_hijos, 0)::INT AS cantidad_hijos,
  (COALESCE(h.cantidad_hijos, 0) > 0) AS tiene_hijos
FROM organismos o
LEFT JOIN (
  SELECT nodo_padre_id, COUNT(*)::INT AS cantidad_hijos
  FROM organismos
  WHERE nodo_padre_id IS NOT NULL AND activo = TRUE
  GROUP BY nodo_padre_id
) h ON h.nodo_padre_id = o.id;

-- ----------------------------------------------------------------------------
-- 6. FUNCIONES SQL CON WITH RECURSIVE: ANCESTROS Y DESCENDIENTES
-- ----------------------------------------------------------------------------

-- 6.1 Cadena completa de ancestros de cualquier organismo (del nodo hacia la raíz)
CREATE OR REPLACE FUNCTION obtener_ancestros(p_organismo_id INT)
RETURNS TABLE (
  id INT,
  nombre TEXT,
  sigla VARCHAR(32),
  nivel_jerarquico INT,
  tipo VARCHAR(32),
  nodo_padre_id INT,
  profundidad INT,
  camino_ids INT[]
)
LANGUAGE sql
STABLE
AS $$
  WITH RECURSIVE ancestros AS (
    SELECT
      o.id,
      o.nombre,
      o.sigla,
      o.nivel_jerarquico,
      o.tipo,
      o.nodo_padre_id,
      0 AS profundidad,
      ARRAY[o.id] AS camino_ids
    FROM organismos o
    WHERE o.id = p_organismo_id

    UNION ALL

    SELECT
      p.id,
      p.nombre,
      p.sigla,
      p.nivel_jerarquico,
      p.tipo,
      p.nodo_padre_id,
      a.profundidad + 1 AS profundidad,
      a.camino_ids || p.id AS camino_ids
    FROM organismos p
    INNER JOIN ancestros a ON p.id = a.nodo_padre_id
    WHERE NOT (p.id = ANY(a.camino_ids))
  )
  SELECT
    id,
    nombre,
    sigla,
    nivel_jerarquico,
    tipo,
    nodo_padre_id,
    profundidad,
    camino_ids
  FROM ancestros
  ORDER BY profundidad DESC;
$$;

-- 6.2 Árbol completo de descendientes de cualquier organismo (desde la raíz hacia las hojas)
CREATE OR REPLACE FUNCTION obtener_descendientes(p_organismo_id INT)
RETURNS TABLE (
  id INT,
  nombre TEXT,
  sigla VARCHAR(32),
  nivel_jerarquico INT,
  tipo VARCHAR(32),
  nodo_padre_id INT,
  profundidad INT,
  camino_ids INT[],
  ruta_siglas TEXT
)
LANGUAGE sql
STABLE
AS $$
  WITH RECURSIVE descendientes AS (
    SELECT
      o.id,
      o.nombre,
      o.sigla,
      o.nivel_jerarquico,
      o.tipo,
      o.nodo_padre_id,
      0 AS profundidad,
      ARRAY[o.id] AS camino_ids,
      COALESCE(o.sigla, o.nombre) AS ruta_siglas
    FROM organismos o
    WHERE o.id = p_organismo_id

    UNION ALL

    SELECT
      h.id,
      h.nombre,
      h.sigla,
      h.nivel_jerarquico,
      h.tipo,
      h.nodo_padre_id,
      d.profundidad + 1 AS profundidad,
      d.camino_ids || h.id AS camino_ids,
      d.ruta_siglas || ' > ' || COALESCE(h.sigla, h.nombre) AS ruta_siglas
    FROM organismos h
    INNER JOIN descendientes d ON h.nodo_padre_id = d.id
    WHERE NOT (h.id = ANY(d.camino_ids))
  )
  SELECT
    id,
    nombre,
    sigla,
    nivel_jerarquico,
    tipo,
    nodo_padre_id,
    profundidad,
    camino_ids,
    ruta_siglas
  FROM descendientes
  ORDER BY profundidad ASC, id ASC;
$$;

COMMIT;

-- ============================================================================
-- CONSULTAS WITH RECURSIVE DE REFERENCIA (USO DIRECTO EN psql / CONSULTAS AD-HOC)
-- ============================================================================
--
-- A) Cadena completa de ancestros del organismo con id = 7 (FFFIR):
--
-- WITH RECURSIVE ancestros AS (
--   SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
--          0 AS profundidad, ARRAY[id] AS camino_ids
--   FROM organismos
--   WHERE id = 7
--   UNION ALL
--   SELECT p.id, p.nombre, p.sigla, p.nivel_jerarquico, p.tipo, p.nodo_padre_id,
--          a.profundidad + 1, a.camino_ids || p.id
--   FROM organismos p
--   INNER JOIN ancestros a ON p.id = a.nodo_padre_id
--   WHERE NOT (p.id = ANY(a.camino_ids))
-- )
-- SELECT * FROM ancestros ORDER BY profundidad DESC;
--
-- B) Subárbol completo de descendientes del organismo con id = 4 (MECON):
--
-- WITH RECURSIVE descendientes AS (
--   SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
--          0 AS profundidad, ARRAY[id] AS camino_ids,
--          COALESCE(sigla, nombre) AS ruta_siglas
--   FROM organismos
--   WHERE id = 4
--   UNION ALL
--   SELECT h.id, h.nombre, h.sigla, h.nivel_jerarquico, h.tipo, h.nodo_padre_id,
--          d.profundidad + 1, d.camino_ids || h.id,
--          d.ruta_siglas || ' > ' || COALESCE(h.sigla, h.nombre)
--   FROM organismos h
--   INNER JOIN descendientes d ON h.nodo_padre_id = d.id
--   WHERE NOT (h.id = ANY(d.camino_ids))
-- )
-- SELECT * FROM descendientes ORDER BY profundidad ASC, id ASC;
