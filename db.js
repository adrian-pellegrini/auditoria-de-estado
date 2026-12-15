import pg from 'pg';

const { Pool } = pg;

export const NIVELES_VALIDOS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 99]);
export const TIPOS_ORGANISMO_VALIDOS = Object.freeze([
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
  'externo',
]);
export const CAPAS_VALIDAS = Object.freeze([
  'jerarquia',
  'fondos',
  'fondos_discrecionales',
  'control',
  'influencia_externa',
]);
export const DIMENSIONES_PODER_VALIDAS = Object.freeze([
  'normativa',
  'designacion_remocion',
  'contrapeso_veto',
  'coercion_fiscal',
  'influencia_externa',
]);

/**
 * Crea el único Pool compartido de conexiones PostgreSQL para el módulo.
 */
export function createPool(env = process.env) {
  if (env.DATABASE_URL) {
    const isLocal = /localhost|127\.0\.0\.1/.test(env.DATABASE_URL);
    const useSsl =
      env.PGSSL === 'true' ||
      (!isLocal && env.PGSSL !== 'false') ||
      /sslmode=(require|verify-ca|verify-full)/i.test(env.DATABASE_URL);
    return new Pool({
      connectionString: env.DATABASE_URL,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      max: Number(env.PGPOOL_MAX || (env.VERCEL ? 5 : 10)),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  return new Pool({
    host: env.PGHOST || 'localhost',
    port: Number(env.PGPORT || 5432),
    database: env.PGDATABASE || 'mapa_estado_ar',
    user: env.PGUSER || 'mapa_admin',
    password: env.PGPASSWORD || 'mapa_secret_local',
    max: Number(env.PGPOOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

function mapOrganismoRow(row) {
  return {
    id: Number(row.id),
    nombre: row.nombre,
    sigla: row.sigla,
    nivel_jerarquico: Number(row.nivel_jerarquico),
    tipo: row.tipo,
    nodo_padre_id: row.nodo_padre_id === null ? null : Number(row.nodo_padre_id),
    descripcion: row.descripcion,
    fuente_normativa: row.fuente_normativa ?? null,
    fuente_url: row.fuente_url ?? null,
    fuente_datos: row.fuente_datos ?? null,
    activo: Boolean(row.activo),
    cantidad_hijos: Number(row.cantidad_hijos ?? 0),
    tiene_hijos: Boolean(row.tiene_hijos ?? Number(row.cantidad_hijos ?? 0) > 0),
    creado_en: row.creado_en,
    actualizado_en: row.actualizado_en,
  };
}

function mapRelacionRow(row) {
  return {
    id: Number(row.id),
    origen_id: Number(row.origen_id),
    destino_id: Number(row.destino_id),
    capa: row.capa,
    subtipo: row.subtipo,
    peso_influencia: Number(row.peso_influencia),
    descripcion: row.descripcion,
    fuente_normativa: row.fuente_normativa,
    fuente_url: row.fuente_url ?? null,
    fuente_datos: row.fuente_datos ?? null,
    creado_en: row.creado_en,
  };
}

function mapRelacionPoderRow(row) {
  return {
    id: Number(row.id),
    origen_id: Number(row.origen_id),
    destino_id: Number(row.destino_id),
    dimension: row.dimension,
    subtipo: row.subtipo,
    requiere_ratificacion: Boolean(row.requiere_ratificacion),
    mecanismo_constitucional: row.mecanismo_constitucional ?? null,
    peso_poder: Number(row.peso_poder),
    descripcion: row.descripcion,
    fuente_normativa: row.fuente_normativa,
    fuente_url: row.fuente_url ?? null,
    fuente_datos: row.fuente_datos ?? null,
    creado_en: row.creado_en,
  };
}

/**
 * Repositorio PostgreSQL sin patrones N+1 (todas las lecturas compuestas
 * se resuelven por lotes, vistas agrupadas o consultas WITH RECURSIVE).
 */
export function createPostgresRepository(pool) {
  return {
    async ping() {
      await pool.query('SELECT 1');
      return true;
    },

    async getGrafo({ incluirInactivos = false } = {}) {
      const nodosQuery = incluirInactivos
        ? `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          ORDER BY nivel_jerarquico ASC, id ASC
        `
        : `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE activo = TRUE
          ORDER BY nivel_jerarquico ASC, id ASC
        `;

      const aristasQuery = incluirInactivos
        ? `
          SELECT id, origen_id, destino_id, capa, subtipo, peso_influencia,
                 descripcion, fuente_normativa, fuente_url, fuente_datos, creado_en
          FROM relaciones
          ORDER BY id ASC
        `
        : `
          SELECT r.id, r.origen_id, r.destino_id, r.capa, r.subtipo, r.peso_influencia,
                 r.descripcion, r.fuente_normativa, r.fuente_url, r.fuente_datos, r.creado_en
          FROM relaciones r
          INNER JOIN organismos o_orig ON o_orig.id = r.origen_id AND o_orig.activo = TRUE
          INNER JOIN organismos o_dest ON o_dest.id = r.destino_id AND o_dest.activo = TRUE
          ORDER BY r.id ASC
        `;

      const [nodosRes, aristasRes] = await Promise.all([
        pool.query(nodosQuery),
        pool.query(aristasQuery),
      ]);

      return {
        nodos: nodosRes.rows.map(mapOrganismoRow),
        aristas: aristasRes.rows.map(mapRelacionRow),
      };
    },

    async getSubgrafo(organismoId) {
      const [contenedorRes, breadcrumbRes, hijosRes] = await Promise.all([
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE id = $1
          `,
          [organismoId]
        ),
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id, profundidad
          FROM obtener_ancestros($1)
          `,
          [organismoId]
        ),
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE nodo_padre_id = $1 AND activo = TRUE
          ORDER BY nivel_jerarquico ASC, id ASC
          `,
          [organismoId]
        ),
      ]);

      if (contenedorRes.rows.length === 0) {
        return null;
      }

      const contenedor = mapOrganismoRow(contenedorRes.rows[0]);
      const nodos = hijosRes.rows.map(mapOrganismoRow);
      const breadcrumb = breadcrumbRes.rows.map((r) => ({
        id: Number(r.id),
        nombre: r.nombre,
        sigla: r.sigla,
        nivel_jerarquico: Number(r.nivel_jerarquico),
        tipo: r.tipo,
        nodo_padre_id: r.nodo_padre_id === null ? null : Number(r.nodo_padre_id),
        profundidad: Number(r.profundidad),
      }));

      const childIds = nodos.map((n) => n.id);
      const childIdSet = new Set(childIds);
      const queryIds = Array.from(new Set([organismoId, ...childIds]));

      const aristasRes = await pool.query(
        `
        SELECT
          r.id, r.origen_id, r.destino_id, r.capa, r.subtipo,
          r.peso_influencia, r.descripcion, r.fuente_normativa, r.fuente_url, r.fuente_datos, r.creado_en,
          o1.nombre AS origen_nombre, o1.sigla AS origen_sigla,
          o1.nivel_jerarquico AS origen_nivel, o1.tipo AS origen_tipo,
          o2.nombre AS destino_nombre, o2.sigla AS destino_sigla,
          o2.nivel_jerarquico AS destino_nivel, o2.tipo AS destino_tipo
        FROM relaciones r
        INNER JOIN organismos o1 ON o1.id = r.origen_id AND o1.activo = TRUE
        INNER JOIN organismos o2 ON o2.id = r.destino_id AND o2.activo = TRUE
        WHERE r.origen_id = ANY($1::int[]) OR r.destino_id = ANY($1::int[])
        ORDER BY r.id ASC
        `,
        [queryIds]
      );

      const aristasInternas = [];
      const aristasBorde = [];
      const aristasContenedor = [];

      for (const row of aristasRes.rows) {
        const aristaBase = mapRelacionRow(row);
        const origEnHijos = childIdSet.has(aristaBase.origen_id);
        const destEnHijos = childIdSet.has(aristaBase.destino_id);

        if (origEnHijos && destEnHijos) {
          aristasInternas.push(aristaBase);
        } else if (origEnHijos !== destEnHijos) {
          const direccionBorde = destEnHijos ? 'entrante' : 'saliente';
          const nodoExterno = destEnHijos
            ? {
                id: aristaBase.origen_id,
                nombre: row.origen_nombre,
                sigla: row.origen_sigla,
                nivel_jerarquico: Number(row.origen_nivel),
                tipo: row.origen_tipo,
              }
            : {
                id: aristaBase.destino_id,
                nombre: row.destino_nombre,
                sigla: row.destino_sigla,
                nivel_jerarquico: Number(row.destino_nivel),
                tipo: row.destino_tipo,
              };

          aristasBorde.push({
            ...aristaBase,
            direccion_borde: direccionBorde,
            nodo_externo: nodoExterno,
          });
        }

        if (aristaBase.origen_id === organismoId || aristaBase.destino_id === organismoId) {
          aristasContenedor.push({
            ...aristaBase,
            direccion: aristaBase.destino_id === organismoId ? 'entrante' : 'saliente',
          });
        }
      }

      return {
        contenedor,
        breadcrumb,
        nodos,
        aristas_internas: aristasInternas,
        aristas_borde: aristasBorde,
        aristas_contenedor: aristasContenedor,
      };
    },

    async getLinaje(organismoId) {
      const existeRes = await pool.query('SELECT id FROM organismos WHERE id = $1', [organismoId]);
      if (existeRes.rows.length === 0) {
        return null;
      }

      const [ancestrosRes, descendientesRes] = await Promise.all([
        pool.query('SELECT * FROM obtener_ancestros($1)', [organismoId]),
        pool.query('SELECT * FROM obtener_descendientes($1)', [organismoId]),
      ]);

      return {
        organismo_id: organismoId,
        ancestros: ancestrosRes.rows,
        descendientes: descendientesRes.rows,
      };
    },

    async createOrganismo(payload) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        if (payload.nodo_padre_id !== null) {
          const padreRes = await client.query(
            'SELECT id FROM organismos WHERE id = $1',
            [payload.nodo_padre_id]
          );
          if (padreRes.rows.length === 0) {
            const err = new Error(`El organismo padre con id=${payload.nodo_padre_id} no existe.`);
            err.statusCode = 404;
            throw err;
          }
        }

        const insertRes = await client.query(
          `
          INSERT INTO organismos (
            nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id, descripcion,
            fuente_normativa, fuente_url, fuente_datos, activo
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          RETURNING id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                    descripcion, fuente_normativa, fuente_url, fuente_datos,
                    activo, creado_en, actualizado_en
          `,
          [
            payload.nombre,
            payload.sigla,
            payload.nivel_jerarquico,
            payload.tipo,
            payload.nodo_padre_id,
            payload.descripcion,
            payload.fuente_normativa,
            payload.fuente_url,
            payload.fuente_datos,
            payload.activo,
          ]
        );

        const organismo = mapOrganismoRow({
          ...insertRes.rows[0],
          cantidad_hijos: 0,
          tiene_hijos: false,
        });

        let relacionJerarquia = null;
        if (payload.crear_relacion_jerarquia && payload.nodo_padre_id !== null) {
          const relRes = await client.query(
            `
            INSERT INTO relaciones (
              origen_id, destino_id, capa, subtipo, peso_influencia, descripcion,
              fuente_normativa, fuente_url, fuente_datos
            )
            VALUES ($1, $2, 'jerarquia', 'dependencia_organica', 4, $3, $4, $5, $6)
            ON CONFLICT (origen_id, destino_id, capa, subtipo) DO NOTHING
            RETURNING id, origen_id, destino_id, capa, subtipo, peso_influencia,
                      descripcion, fuente_normativa, fuente_url, fuente_datos, creado_en
            `,
            [
              payload.nodo_padre_id,
              organismo.id,
              `Dependencia jerárquica directa de ${organismo.nombre}.`,
              payload.fuente_normativa || '[VERIFICAR NORMATIVA]',
              payload.fuente_url,
              payload.fuente_datos || 'Carga manual desde Mapa del Estado',
            ]
          );
          if (relRes.rows.length > 0) {
            relacionJerarquia = mapRelacionRow(relRes.rows[0]);
          }
        }

        await client.query('COMMIT');
        return { organismo, relacion_jerarquia: relacionJerarquia };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async createRelacion(payload) {
      const nodosRes = await pool.query(
        'SELECT id FROM organismos WHERE id = ANY($1::int[])',
        [[payload.origen_id, payload.destino_id]]
      );

      const encontrados = new Set(nodosRes.rows.map((r) => Number(r.id)));
      const faltantes = [payload.origen_id, payload.destino_id].filter((id) => !encontrados.has(id));
      if (faltantes.length > 0) {
        const err = new Error(`Organismo(s) inexistente(s): ${faltantes.join(', ')}.`);
        err.statusCode = 404;
        throw err;
      }

      const insertRes = await pool.query(
        `
        INSERT INTO relaciones (
          origen_id, destino_id, capa, subtipo, peso_influencia, descripcion,
          fuente_normativa, fuente_url, fuente_datos
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, origen_id, destino_id, capa, subtipo, peso_influencia,
                  descripcion, fuente_normativa, fuente_url, fuente_datos, creado_en
        `,
        [
          payload.origen_id,
          payload.destino_id,
          payload.capa,
          payload.subtipo,
          payload.peso_influencia,
          payload.descripcion,
          payload.fuente_normativa,
          payload.fuente_url,
          payload.fuente_datos,
        ]
      );

      return mapRelacionRow(insertRes.rows[0]);
    },

    async getPoderGrafo({ incluirInactivos = false } = {}) {
      const nodosQuery = incluirInactivos
        ? `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          ORDER BY nivel_jerarquico ASC, id ASC
        `
        : `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE activo = TRUE
          ORDER BY nivel_jerarquico ASC, id ASC
        `;

      const aristasQuery = incluirInactivos
        ? `
          SELECT id, origen_id, destino_id, dimension, subtipo, requiere_ratificacion,
                 mecanismo_constitucional, peso_poder, descripcion,
                 fuente_normativa, fuente_url, fuente_datos, creado_en
          FROM relaciones_poder
          ORDER BY id ASC
        `
        : `
          SELECT r.id, r.origen_id, r.destino_id, r.dimension, r.subtipo,
                 r.requiere_ratificacion, r.mecanismo_constitucional, r.peso_poder,
                 r.descripcion, r.fuente_normativa, r.fuente_url, r.fuente_datos, r.creado_en
          FROM relaciones_poder r
          INNER JOIN organismos o_orig ON o_orig.id = r.origen_id AND o_orig.activo = TRUE
          INNER JOIN organismos o_dest ON o_dest.id = r.destino_id AND o_dest.activo = TRUE
          ORDER BY r.id ASC
        `;

      const [nodosRes, aristasRes] = await Promise.all([
        pool.query(nodosQuery),
        pool.query(aristasQuery),
      ]);

      return {
        nodos: nodosRes.rows.map(mapOrganismoRow),
        aristas: aristasRes.rows.map(mapRelacionPoderRow),
      };
    },

    async getPoderSubgrafo(organismoId) {
      const [contenedorRes, breadcrumbRes, hijosRes] = await Promise.all([
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE id = $1
          `,
          [organismoId]
        ),
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id, profundidad
          FROM obtener_ancestros($1)
          `,
          [organismoId]
        ),
        pool.query(
          `
          SELECT id, nombre, sigla, nivel_jerarquico, tipo, nodo_padre_id,
                 descripcion, fuente_normativa, fuente_url, fuente_datos,
                 activo, cantidad_hijos, tiene_hijos, creado_en, actualizado_en
          FROM v_organismos_grafo
          WHERE nodo_padre_id = $1 AND activo = TRUE
          ORDER BY nivel_jerarquico ASC, id ASC
          `,
          [organismoId]
        ),
      ]);

      if (contenedorRes.rows.length === 0) {
        return null;
      }

      const contenedor = mapOrganismoRow(contenedorRes.rows[0]);
      const nodos = hijosRes.rows.map(mapOrganismoRow);
      const breadcrumb = breadcrumbRes.rows.map((r) => ({
        id: Number(r.id),
        nombre: r.nombre,
        sigla: r.sigla,
        nivel_jerarquico: Number(r.nivel_jerarquico),
        tipo: r.tipo,
        nodo_padre_id: r.nodo_padre_id === null ? null : Number(r.nodo_padre_id),
        profundidad: Number(r.profundidad),
      }));

      const childIds = nodos.map((n) => n.id);
      const childIdSet = new Set(childIds);
      const queryIds = Array.from(new Set([organismoId, ...childIds]));

      const aristasRes = await pool.query(
        `
        SELECT
          r.id, r.origen_id, r.destino_id, r.dimension, r.subtipo,
          r.requiere_ratificacion, r.mecanismo_constitucional, r.peso_poder,
          r.descripcion, r.fuente_normativa, r.fuente_url, r.fuente_datos, r.creado_en,
          o1.nombre AS origen_nombre, o1.sigla AS origen_sigla,
          o1.nivel_jerarquico AS origen_nivel, o1.tipo AS origen_tipo,
          o2.nombre AS destino_nombre, o2.sigla AS destino_sigla,
          o2.nivel_jerarquico AS destino_nivel, o2.tipo AS destino_tipo
        FROM relaciones_poder r
        INNER JOIN organismos o1 ON o1.id = r.origen_id AND o1.activo = TRUE
        INNER JOIN organismos o2 ON o2.id = r.destino_id AND o2.activo = TRUE
        WHERE r.origen_id = ANY($1::int[]) OR r.destino_id = ANY($1::int[])
        ORDER BY r.id ASC
        `,
        [queryIds]
      );

      const aristasInternas = [];
      const aristasBorde = [];
      const aristasContenedor = [];

      for (const row of aristasRes.rows) {
        const aristaBase = mapRelacionPoderRow(row);
        const origEnHijos = childIdSet.has(aristaBase.origen_id);
        const destEnHijos = childIdSet.has(aristaBase.destino_id);

        if (origEnHijos && destEnHijos) {
          aristasInternas.push(aristaBase);
        } else if (origEnHijos !== destEnHijos) {
          const direccionBorde = destEnHijos ? 'entrante' : 'saliente';
          const nodoExterno = destEnHijos
            ? {
                id: aristaBase.origen_id,
                nombre: row.origen_nombre,
                sigla: row.origen_sigla,
                nivel_jerarquico: Number(row.origen_nivel),
                tipo: row.origen_tipo,
              }
            : {
                id: aristaBase.destino_id,
                nombre: row.destino_nombre,
                sigla: row.destino_sigla,
                nivel_jerarquico: Number(row.destino_nivel),
                tipo: row.destino_tipo,
              };

          aristasBorde.push({
            ...aristaBase,
            direccion_borde: direccionBorde,
            nodo_externo: nodoExterno,
          });
        }

        if (aristaBase.origen_id === organismoId || aristaBase.destino_id === organismoId) {
          aristasContenedor.push({
            ...aristaBase,
            direccion: aristaBase.destino_id === organismoId ? 'entrante' : 'saliente',
          });
        }
      }

      return {
        contenedor,
        breadcrumb,
        nodos,
        aristas_internas: aristasInternas,
        aristas_borde: aristasBorde,
        aristas_contenedor: aristasContenedor,
      };
    },

    async createRelacionPoder(payload) {
      const nodosRes = await pool.query(
        'SELECT id FROM organismos WHERE id = ANY($1::int[])',
        [[payload.origen_id, payload.destino_id]]
      );

      const encontrados = new Set(nodosRes.rows.map((r) => Number(r.id)));
      const faltantes = [payload.origen_id, payload.destino_id].filter((id) => !encontrados.has(id));
      if (faltantes.length > 0) {
        const err = new Error(`Organismo(s) inexistente(s): ${faltantes.join(', ')}.`);
        err.statusCode = 404;
        throw err;
      }

      const insertRes = await pool.query(
        `
        INSERT INTO relaciones_poder (
          origen_id, destino_id, dimension, subtipo, requiere_ratificacion,
          mecanismo_constitucional, peso_poder, descripcion,
          fuente_normativa, fuente_url, fuente_datos
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, origen_id, destino_id, dimension, subtipo, requiere_ratificacion,
                  mecanismo_constitucional, peso_poder, descripcion,
                  fuente_normativa, fuente_url, fuente_datos, creado_en
        `,
        [
          payload.origen_id,
          payload.destino_id,
          payload.dimension,
          payload.subtipo,
          payload.requiere_ratificacion,
          payload.mecanismo_constitucional,
          payload.peso_poder,
          payload.descripcion,
          payload.fuente_normativa,
          payload.fuente_url,
          payload.fuente_datos,
        ]
      );

      return mapRelacionPoderRow(insertRes.rows[0]);
    },
  };
}
