import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseSqlValuesBlock(sql, tableName) {
  const startRegex = new RegExp(
    `INSERT\\s+INTO\\s+${tableName}\\s*\\([^)]+\\)\\s*VALUES([\\s\\S]*?)ON\\s+CONFLICT`,
    'i'
  );
  const match = sql.match(startRegex);
  if (!match) {
    throw new Error(`No se encontró bloque INSERT INTO ${tableName} en seed.sql`);
  }

  const raw = match[1];
  let cleaned = '';
  let inStr = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && raw[i + 1] === "'" && inStr) {
      cleaned += "''";
      i++;
      continue;
    }
    if (ch === "'") {
      inStr = !inStr;
      cleaned += ch;
      continue;
    }
    if (!inStr && ch === '-' && raw[i + 1] === '-') {
      while (i < raw.length && raw[i] !== '\n') i++;
      cleaned += '\n';
      continue;
    }
    cleaned += ch;
  }

  const rows = [];
  let depth = 0;
  let current = [];
  let token = '';
  let readingStr = false;

  const pushToken = () => {
    const trimmed = token.trim();
    if (trimmed.length === 0) return;
    if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
      current.push(trimmed.slice(1, -1).replaceAll("''", "'"));
    } else if (/^NULL$/i.test(trimmed)) {
      current.push(null);
    } else if (/^TRUE$/i.test(trimmed)) {
      current.push(true);
    } else if (/^FALSE$/i.test(trimmed)) {
      current.push(false);
    } else if (/^-?\d+$/.test(trimmed)) {
      current.push(Number.parseInt(trimmed, 10));
    } else {
      current.push(trimmed);
    }
    token = '';
  };

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (readingStr) {
      token += ch;
      if (ch === "'" && cleaned[i + 1] === "'") {
        token += cleaned[i + 1];
        i++;
      } else if (ch === "'") {
        readingStr = false;
      }
      continue;
    }
    if (ch === "'") {
      readingStr = true;
      token += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      if (depth === 1) {
        current = [];
        token = '';
        continue;
      }
    }
    if (ch === ')') {
      if (depth === 1) {
        pushToken();
        rows.push(current);
        depth = 0;
        continue;
      }
      depth--;
    }
    if (depth === 1 && ch === ',') {
      pushToken();
      continue;
    }
    if (depth >= 1) {
      token += ch;
    }
  }

  return rows;
}

export function loadSeedFromSql(
  seedPaths = [path.join(__dirname, 'seed.sql'), path.join(__dirname, 'seed_federal.sql')],
  powerSeedPath = path.join(__dirname, 'seed_poder.sql')
) {
  const paths = Array.isArray(seedPaths) ? seedPaths : [seedPaths];
  const nodos = [];
  const aristas = [];
  const aristasPoder = [];
  const now = new Date().toISOString();

  for (const filePath of paths) {
    if (!fs.existsSync(filePath)) continue;
    const seedSql = fs.readFileSync(filePath, 'utf8');
    const orgRows = parseSqlValuesBlock(seedSql, 'organismos');
    const relRows = parseSqlValuesBlock(seedSql, 'relaciones');

    for (const r of orgRows) {
      nodos.push({
        id: r[0],
        nombre: r[1],
        sigla: r[2],
        nivel_jerarquico: r[3],
        tipo: r[4],
        nodo_padre_id: r[5],
        descripcion: r[6],
        fuente_normativa: r[7],
        fuente_url: r[8],
        fuente_datos: r[9],
        activo: r[10],
        creado_en: now,
        actualizado_en: now,
      });
    }

    for (const r of relRows) {
      aristas.push({
        id: r[0],
        origen_id: r[1],
        destino_id: r[2],
        capa: r[3],
        subtipo: r[4],
        peso_influencia: r[5],
        descripcion: r[6],
        fuente_normativa: r[7],
        fuente_url: r[8],
        fuente_datos: r[9],
        creado_en: now,
      });
    }
  }

  if (powerSeedPath && fs.existsSync(powerSeedPath)) {
    const powerSql = fs.readFileSync(powerSeedPath, 'utf8');
    const powerRows = parseSqlValuesBlock(powerSql, 'relaciones_poder');
    for (const r of powerRows) {
      aristasPoder.push({
        id: r[0],
        origen_id: r[1],
        destino_id: r[2],
        dimension: r[3],
        subtipo: r[4],
        requiere_ratificacion: Boolean(r[5]),
        mecanismo_constitucional: r[6],
        peso_poder: r[7],
        descripcion: r[8],
        fuente_normativa: r[9],
        fuente_url: r[10],
        fuente_datos: r[11],
        creado_en: now,
      });
    }
  }

  return { nodos, aristas, aristasPoder };
}

/**
 * Repositorio sandbox en memoria inicializado directamente desde `seed.sql` + `seed_federal.sql` + `seed_poder.sql`
 * para previsualización local cuando PostgreSQL/Docker no está disponible.
 */
export function createMemoryRepositoryFromSeed(
  seedPaths = [path.join(__dirname, 'seed.sql'), path.join(__dirname, 'seed_federal.sql')],
  powerSeedPath = path.join(__dirname, 'seed_poder.sql')
) {
  const { nodos, aristas, aristasPoder } = loadSeedFromSql(seedPaths, powerSeedPath);
  let nextNodoId = Math.max(0, ...nodos.map((n) => n.id)) + 1;
  let nextAristaId = Math.max(0, ...aristas.map((r) => r.id)) + 1;
  let nextPoderId = Math.max(0, ...aristasPoder.map((r) => r.id)) + 1;

  const enrichNode = (n) => {
    const cantidadHijos = nodos.filter((h) => h.activo && h.nodo_padre_id === n.id).length;
    return { ...n, cantidad_hijos: cantidadHijos, tiene_hijos: cantidadHijos > 0 };
  };

  return {
    mode: 'memory-seed',

    async ping() {
      return true;
    },

    async getGrafo({ incluirInactivos = false } = {}) {
      const filtrados = incluirInactivos ? nodos : nodos.filter((n) => n.activo);
      const activeSet = new Set(filtrados.map((n) => n.id));
      return {
        nodos: filtrados.map(enrichNode),
        aristas: aristas.filter((r) => activeSet.has(r.origen_id) && activeSet.has(r.destino_id)),
      };
    },

    async getSubgrafo(organismoId) {
      const contenedor = nodos.find((n) => n.id === organismoId);
      if (!contenedor) return null;

      const breadcrumb = [];
      let cursor = contenedor;
      const seen = new Set();
      let depth = 0;
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        breadcrumb.push({
          id: cursor.id,
          nombre: cursor.nombre,
          sigla: cursor.sigla,
          nivel_jerarquico: cursor.nivel_jerarquico,
          tipo: cursor.tipo,
          nodo_padre_id: cursor.nodo_padre_id,
          profundidad: depth++,
        });
        cursor = nodos.find((n) => n.id === cursor.nodo_padre_id);
      }
      breadcrumb.reverse();

      const hijos = nodos.filter((n) => n.activo && n.nodo_padre_id === organismoId).map(enrichNode);
      const childSet = new Set(hijos.map((h) => h.id));
      const byId = new Map(nodos.map((n) => [n.id, n]));

      const aristasInternas = [];
      const aristasBorde = [];
      const aristasContenedor = [];

      for (const r of aristas) {
        const origEnHijos = childSet.has(r.origen_id);
        const destEnHijos = childSet.has(r.destino_id);
        if (origEnHijos && destEnHijos) {
          aristasInternas.push(r);
        } else if (origEnHijos !== destEnHijos) {
          const ext = byId.get(destEnHijos ? r.origen_id : r.destino_id);
          aristasBorde.push({
            ...r,
            direccion_borde: destEnHijos ? 'entrante' : 'saliente',
            nodo_externo: {
              id: ext.id,
              nombre: ext.nombre,
              sigla: ext.sigla,
              nivel_jerarquico: ext.nivel_jerarquico,
              tipo: ext.tipo,
            },
          });
        }
        if (r.origen_id === organismoId || r.destino_id === organismoId) {
          aristasContenedor.push({
            ...r,
            direccion: r.destino_id === organismoId ? 'entrante' : 'saliente',
          });
        }
      }

      return {
        contenedor: enrichNode(contenedor),
        breadcrumb,
        nodos: hijos,
        aristas_internas: aristasInternas,
        aristas_borde: aristasBorde,
        aristas_contenedor: aristasContenedor,
      };
    },

    async getLinaje(organismoId) {
      const target = nodos.find((n) => n.id === organismoId);
      if (!target) return null;

      const ancestros = [];
      let cursor = target;
      const seenA = new Set();
      let depthA = 0;
      while (cursor && !seenA.has(cursor.id)) {
        seenA.add(cursor.id);
        ancestros.push({ ...cursor, profundidad: depthA++ });
        cursor = nodos.find((n) => n.id === cursor.nodo_padre_id);
      }
      ancestros.reverse();

      const descendientes = [];
      const queue = [{ node: target, profundidad: 0 }];
      const seenD = new Set([target.id]);
      while (queue.length > 0) {
        const { node, profundidad } = queue.shift();
        descendientes.push({ ...node, profundidad });
        for (const h of nodos.filter((x) => x.nodo_padre_id === node.id)) {
          if (!seenD.has(h.id)) {
            seenD.add(h.id);
            queue.push({ node: h, profundidad: profundidad + 1 });
          }
        }
      }

      return { organismo_id: organismoId, ancestros, descendientes };
    },

    async createOrganismo(payload) {
      if (payload.nodo_padre_id !== null && !nodos.some((n) => n.id === payload.nodo_padre_id)) {
        const err = new Error(`El organismo padre con id=${payload.nodo_padre_id} no existe.`);
        err.statusCode = 404;
        throw err;
      }
      const now = new Date().toISOString();
      const nuevo = {
        id: nextNodoId++,
        nombre: payload.nombre,
        sigla: payload.sigla,
        nivel_jerarquico: payload.nivel_jerarquico,
        tipo: payload.tipo,
        nodo_padre_id: payload.nodo_padre_id,
        descripcion: payload.descripcion,
        fuente_normativa: payload.fuente_normativa ?? null,
        fuente_url: payload.fuente_url ?? null,
        fuente_datos: payload.fuente_datos ?? null,
        activo: payload.activo,
        creado_en: now,
        actualizado_en: now,
      };
      nodos.push(nuevo);

      let relacionJerarquia = null;
      if (payload.crear_relacion_jerarquia && payload.nodo_padre_id !== null) {
        relacionJerarquia = {
          id: nextAristaId++,
          origen_id: payload.nodo_padre_id,
          destino_id: nuevo.id,
          capa: 'jerarquia',
          subtipo: 'dependencia_organica',
          peso_influencia: 4,
          descripcion: `Dependencia jerárquica directa de ${nuevo.nombre}.`,
          fuente_normativa: payload.fuente_normativa || '[VERIFICAR NORMATIVA]',
          fuente_url: payload.fuente_url ?? null,
          fuente_datos: payload.fuente_datos || 'Carga manual desde Mapa del Estado',
          creado_en: now,
        };
        aristas.push(relacionJerarquia);
      }

      return { organismo: enrichNode(nuevo), relacion_jerarquia: relacionJerarquia };
    },

    async createRelacion(payload) {
      const existsOrig = nodos.some((n) => n.id === payload.origen_id);
      const existsDest = nodos.some((n) => n.id === payload.destino_id);
      if (!existsOrig || !existsDest) {
        const err = new Error('Organismo inexistente.');
        err.statusCode = 404;
        throw err;
      }
      const dup = aristas.some(
        (r) =>
          r.origen_id === payload.origen_id &&
          r.destino_id === payload.destino_id &&
          r.capa === payload.capa &&
          r.subtipo === payload.subtipo
      );
      if (dup) {
        const err = new Error('La relación ya existe.');
        err.code = '23505';
        throw err;
      }
      const nueva = {
        id: nextAristaId++,
        ...payload,
        creado_en: new Date().toISOString(),
      };
      aristas.push(nueva);
      return nueva;
    },

    async getPoderGrafo({ incluirInactivos = false } = {}) {
      const filtrados = incluirInactivos ? nodos : nodos.filter((n) => n.activo);
      const activeSet = new Set(filtrados.map((n) => n.id));
      return {
        nodos: filtrados.map(enrichNode),
        aristas: aristasPoder.filter(
          (r) => activeSet.has(r.origen_id) && activeSet.has(r.destino_id)
        ),
      };
    },

    async getPoderSubgrafo(organismoId) {
      const contenedor = nodos.find((n) => n.id === organismoId);
      if (!contenedor) return null;

      const breadcrumb = [];
      let cursor = contenedor;
      const seen = new Set();
      let depth = 0;
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        breadcrumb.push({
          id: cursor.id,
          nombre: cursor.nombre,
          sigla: cursor.sigla,
          nivel_jerarquico: cursor.nivel_jerarquico,
          tipo: cursor.tipo,
          nodo_padre_id: cursor.nodo_padre_id,
          profundidad: depth++,
        });
        cursor = nodos.find((n) => n.id === cursor.nodo_padre_id);
      }
      breadcrumb.reverse();

      const hijos = nodos.filter((n) => n.activo && n.nodo_padre_id === organismoId).map(enrichNode);
      const childSet = new Set(hijos.map((h) => h.id));
      const byId = new Map(nodos.map((n) => [n.id, n]));

      const aristasInternas = [];
      const aristasBorde = [];
      const aristasContenedor = [];

      for (const r of aristasPoder) {
        const origEnHijos = childSet.has(r.origen_id);
        const destEnHijos = childSet.has(r.destino_id);
        if (origEnHijos && destEnHijos) {
          aristasInternas.push(r);
        } else if (origEnHijos !== destEnHijos) {
          const ext = byId.get(destEnHijos ? r.origen_id : r.destino_id);
          if (!ext) continue;
          aristasBorde.push({
            ...r,
            direccion_borde: destEnHijos ? 'entrante' : 'saliente',
            nodo_externo: {
              id: ext.id,
              nombre: ext.nombre,
              sigla: ext.sigla,
              nivel_jerarquico: ext.nivel_jerarquico,
              tipo: ext.tipo,
            },
          });
        }
        if (r.origen_id === organismoId || r.destino_id === organismoId) {
          aristasContenedor.push({
            ...r,
            direccion: r.destino_id === organismoId ? 'entrante' : 'saliente',
          });
        }
      }

      return {
        contenedor: enrichNode(contenedor),
        breadcrumb,
        nodos: hijos,
        aristas_internas: aristasInternas,
        aristas_borde: aristasBorde,
        aristas_contenedor: aristasContenedor,
      };
    },

    async createRelacionPoder(payload) {
      const existsOrig = nodos.some((n) => n.id === payload.origen_id);
      const existsDest = nodos.some((n) => n.id === payload.destino_id);
      if (!existsOrig || !existsDest) {
        const err = new Error('Organismo inexistente.');
        err.statusCode = 404;
        throw err;
      }
      const dup = aristasPoder.some(
        (r) =>
          r.origen_id === payload.origen_id &&
          r.destino_id === payload.destino_id &&
          r.dimension === payload.dimension &&
          r.subtipo === payload.subtipo
      );
      if (dup) {
        const err = new Error('La relación de poder ya existe.');
        err.code = '23505';
        throw err;
      }
      const nueva = {
        id: nextPoderId++,
        ...payload,
        creado_en: new Date().toISOString(),
      };
      aristasPoder.push(nueva);
      return nueva;
    },
  };
}
