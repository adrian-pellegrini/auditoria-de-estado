import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CAPAS_VALIDAS,
  DIMENSIONES_PODER_VALIDAS,
  NIVELES_VALIDOS,
  TIPOS_ORGANISMO_VALIDOS,
} from '../db.js';
import { ejecutarMotorForense, REGLAS_FORENSES } from '../auditEngine.js';
import { ejecutarAnalisisPoder, REGLAS_PODER } from '../powerEngine.js';
import { createMemoryRepositoryFromSeed } from '../memoryRepository.js';
import { createApp } from '../server.js';
import {
  selectMacroNodes,
  resolveAlertNavigationTarget,
  buildGraphLevelData,
  escapeHtml,
  sanitizeHttpUrl,
  renderSourceLinkHtml,
  resolveDefaultApiBase,
} from '../public/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODULE_DIR = path.resolve(__dirname, '..');

/**
 * Parser SQL estricto de los bloques INSERT INTO organismos / relaciones de seed.sql.
 * Permite validar el dataset REAL contra todos los CHECK, FK, UNIQUE y anti-ciclos
 * de schema.sql, y ejecutar el motor forense sobre los datos reales sin desfasajes.
 */
function parseSqlValuesBlock(sql, tableName) {
  const startRegex = new RegExp(
    `INSERT\\s+INTO\\s+${tableName}\\s*\\([^)]+\\)\\s*VALUES([\\s\\S]*?)ON\\s+CONFLICT`,
    'i'
  );
  const match = sql.match(startRegex);
  assert.ok(match, `No se encontró bloque INSERT INTO ${tableName} en seed.sql`);

  // Remover comentarios de línea SQL (-- ...) fuera de strings simples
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

function loadSeedDataset() {
  const files = ['seed.sql', 'seed_federal.sql'];
  const nodos = [];
  const aristas = [];

  for (const file of files) {
    const seedSql = fs.readFileSync(path.join(MODULE_DIR, file), 'utf8');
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
      });
    }
  }

  return { nodos, aristas };
}

function createMemoryRepository(initialData = loadSeedDataset()) {
  const nodos = initialData.nodos.map((n) => ({ ...n }));
  const aristas = initialData.aristas.map((r) => ({ ...r }));
  let nextNodoId = Math.max(0, ...nodos.map((n) => n.id)) + 1;
  let nextAristaId = Math.max(0, ...aristas.map((r) => r.id)) + 1;

  const enrichNode = (n) => {
    const cantidadHijos = nodos.filter((h) => h.activo && h.nodo_padre_id === n.id).length;
    return { ...n, cantidad_hijos: cantidadHijos, tiene_hijos: cantidadHijos > 0 };
  };

  return {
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
      return { organismo_id: organismoId, ancestros: [target], descendientes: [target] };
    },

    async createOrganismo(payload) {
      if (payload.nodo_padre_id !== null && !nodos.some((n) => n.id === payload.nodo_padre_id)) {
        const err = new Error(`El organismo padre con id=${payload.nodo_padre_id} no existe.`);
        err.statusCode = 404;
        throw err;
      }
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
      };
      nodos.push(nuevo);
      let rel = null;
      if (payload.crear_relacion_jerarquia && payload.nodo_padre_id !== null) {
        rel = {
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
        };
        aristas.push(rel);
      }
      return { organismo: enrichNode(nuevo), relacion_jerarquia: rel };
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
        const err = new Error('Duplicada');
        err.code = '23505';
        throw err;
      }
      const nueva = { id: nextAristaId++, ...payload };
      aristas.push(nueva);
      return nueva;
    },
  };
}

// ============================================================================
// 1. AUDITORÍA ESTRICTA DE schema.sql Y seed.sql (CHECK, FK, UNIQUE, ANTI-CICLO)
// ============================================================================

test('seed.sql cumple 100% de restricciones CHECK, FK, UNIQUE y anti-ciclo de schema.sql', () => {
  const { nodos, aristas } = loadSeedDataset();
  assert.equal(nodos.length, 330, `Debe contener Nación + 38 Fondos Fiduciarios + 24 Jurisdicciones + 60 Ciudades (actual: ${nodos.length})`);
  assert.equal(aristas.length, 869, `Debe contener todas las relaciones nacionales, fiduciarias, discrecionales y federales (actual: ${aristas.length})`);
  assert.equal(
    aristas.filter((r) => r.capa === 'fondos_discrecionales').length,
    30,
    'Deben existir las 30 relaciones de la capa fondos_discrecionales'
  );
  assert.equal(
    nodos.filter((n) => n.tipo === 'fondo_fiduciario').length,
    38,
    'Deben existir los 38 fondos fiduciarios nacionales (universo de 29 presupuestarios + FGS y sectoriales)'
  );
  assert.equal(
    nodos.filter((n) => n.tipo === 'jurisdiccion_provincial' && n.nivel_jerarquico === 2).length,
    24,
    'Deben existir exactamente las 23 Provincias + CABA'
  );
  assert.equal(
    nodos.filter((n) => n.tipo === 'municipio').length,
    60,
    'Deben existir exactamente los 60 municipios/ciudades más grandes de Argentina'
  );

  const orgIds = new Set();
  const orgById = new Map();

  for (const n of nodos) {
    assert.ok(Number.isInteger(n.id) && n.id > 0, `ID inválido: ${n.id}`);
    assert.ok(!orgIds.has(n.id), `ID de organismo duplicado: ${n.id}`);
    orgIds.add(n.id);
    orgById.set(n.id, n);

    assert.ok(typeof n.nombre === 'string' && n.nombre.trim().length > 0, `Nombre vacío en #${n.id}`);
    assert.ok(
      NIVELES_VALIDOS.includes(n.nivel_jerarquico),
      `Nivel jerárquico inválido (${n.nivel_jerarquico}) en ${n.sigla}`
    );
    assert.ok(
      TIPOS_ORGANISMO_VALIDOS.includes(n.tipo),
      `Tipo inválido (${n.tipo}) en ${n.sigla}`
    );

    // CHECKs estructurales exactos de schema.sql
    assert.ok(n.nodo_padre_id === null || n.nodo_padre_id !== n.id, `Autopadre en #${n.id}`);
    if (n.nivel_jerarquico === 0) {
      assert.equal(n.nodo_padre_id, null, `Nivel 0 debe tener padre NULL (#${n.id})`);
    }
    if (n.tipo === 'externo') {
      assert.equal(n.nivel_jerarquico, 99, `Externo debe ser nivel 99 (#${n.id})`);
      assert.equal(n.nodo_padre_id, null, `Externo debe tener padre NULL (#${n.id})`);
    }
    if (n.nivel_jerarquico === 99) {
      assert.equal(n.tipo, 'externo', `Nivel 99 debe ser tipo externo (#${n.id})`);
    }
  }

  // FK de nodo_padre_id (sin huérfanos) y simulación del trigger fn_evitar_ciclo_jerarquico
  for (const n of nodos) {
    if (n.nodo_padre_id !== null) {
      assert.ok(orgIds.has(n.nodo_padre_id), `Nodo huérfano #${n.id} (${n.sigla}): padre #${n.nodo_padre_id} no existe`);
    }
    const visited = new Set([n.id]);
    let cursor = n.nodo_padre_id;
    while (cursor !== null) {
      assert.ok(!visited.has(cursor), `Ciclo jerárquico detectado en nodo_padre_id desde #${n.id}`);
      visited.add(cursor);
      cursor = orgById.get(cursor).nodo_padre_id;
    }
  }

  // Validación estricta de todas las aristas de relaciones
  const relIds = new Set();
  const uniqueEdges = new Set();

  for (const r of aristas) {
    assert.ok(Number.isInteger(r.id) && r.id > 0, `ID de relación inválido: ${r.id}`);
    assert.ok(!relIds.has(r.id), `ID de relación duplicado: ${r.id}`);
    relIds.add(r.id);

    assert.ok(orgIds.has(r.origen_id), `FK origen_id roto en arista #${r.id}: ${r.origen_id}`);
    assert.ok(orgIds.has(r.destino_id), `FK destino_id roto en arista #${r.id}: ${r.destino_id}`);
    assert.notEqual(r.origen_id, r.destino_id, `Auto-bucle prohibido en arista #${r.id}`);
    assert.ok(CAPAS_VALIDAS.includes(r.capa), `Capa inválida (${r.capa}) en arista #${r.id}`);
    assert.ok(typeof r.subtipo === 'string' && r.subtipo.trim().length > 0, `Subtipo vacío en #${r.id}`);
    assert.ok(
      Number.isInteger(r.peso_influencia) && r.peso_influencia >= 1 && r.peso_influencia <= 5,
      `peso_influencia fuera de 1..5 en arista #${r.id}`
    );

    const uniqueKey = `${r.origen_id}|${r.destino_id}|${r.capa}|${r.subtipo}`;
    assert.ok(!uniqueEdges.has(uniqueKey), `Relación duplicada (${uniqueKey}) en arista #${r.id}`);
    uniqueEdges.add(uniqueKey);

    // Tolerancia cero a fuentes vacías o genéricas (Agente 6)
    assert.ok(
      typeof r.fuente_normativa === 'string' && r.fuente_normativa.trim().length > 0,
      `fuente_normativa vacía o NULL en arista #${r.id}`
    );
    assert.ok(
      !/^normativa vigente$/i.test(r.fuente_normativa.trim()),
      `fuente_normativa genérica prohibida en arista #${r.id}`
    );
    assert.ok(
      typeof r.fuente_datos === 'string' && r.fuente_datos.trim().length > 0,
      `fuente_datos vacía en arista #${r.id}`
    );
    if (r.fuente_url !== null) {
      assert.match(r.fuente_url, /^https?:\/\//i, `fuente_url inválida en arista #${r.id}: ${r.fuente_url}`);
    }
  }

  for (const n of nodos) {
    assert.ok(
      typeof n.fuente_normativa === 'string' && n.fuente_normativa.trim().length > 0,
      `fuente_normativa vacía en organismo #${n.id}`
    );
    assert.ok(
      typeof n.fuente_datos === 'string' && n.fuente_datos.trim().length > 0,
      `fuente_datos vacía en organismo #${n.id}`
    );
    if (n.fuente_url !== null) {
      assert.match(n.fuente_url, /^https?:\/\//i, `fuente_url inválida en organismo #${n.id}: ${n.fuente_url}`);
    }
  }
});

test('schema.sql, seed.sql y docker-compose.yml contienen cobertura completa del Estado Argentino', () => {
  const schemaSql = fs.readFileSync(path.join(MODULE_DIR, 'schema.sql'), 'utf8');
  const dockerCompose = fs.readFileSync(path.join(MODULE_DIR, 'docker-compose.yml'), 'utf8');
  const { nodos } = loadSeedDataset();
  const siglas = new Set(nodos.map((n) => n.sigla));

  assert.match(schemaSql, /nivel_jerarquico IN \(0, 1, 2, 3, 4, 5, 6, 99\)/i);
  assert.match(schemaSql, /'desconcentrado'/i);
  assert.match(schemaSql, /'fuente_recursos'/i);
  assert.match(schemaSql, /WITH RECURSIVE ancestros/i);
  assert.match(schemaSql, /WITH RECURSIVE descendientes/i);
  assert.match(schemaSql, /fn_evitar_ciclo_jerarquico/i);
  assert.match(dockerCompose, /01-schema\.sql/);
  assert.match(dockerCompose, /02-seed\.sql/);

  const esperadas = [
    'ENA', 'PEN', 'PLN', 'PJN', 'MPN',
    'PRES', 'JGM', 'MECON', 'MCH', 'MSG', 'MDEF', 'MJUS', 'MSAL', 'MRECIC', 'MDTE',
    'SIGEN', 'AGN', 'OA', 'UAI-MECON',
    'BCRA', 'ARCA', 'DGI', 'DGA', 'ANSES', 'PAMI', 'CNV', 'UIF', 'ENRE', 'ENARGAS', 'IGJ', 'BNA', 'BICE',
    'INDEC', 'SSN', 'SENASA', 'INTA', 'INTI', 'ANAC', 'CNRT', 'ORSNA', 'DNV', 'ANMAT', 'SSS', 'CONICET', 'ENACOM', 'SIDE', 'PFA', 'GNA', 'PNA', 'PSA', 'EA', 'ARA', 'FAA', 'PTN', 'ONC',
    'FFFIR', 'FGS', 'FODER', 'PROCREAR',
    'FFSIT', 'FF-PPP-RUTAS', 'FF-AEROP', 'FFGAS', 'FF-GLP', 'FFTEF', 'FODIS',
    'FFIH', 'FFVS', 'FISU', 'FOGAR', 'FONPEC', 'FONDEP', 'FONDCE', 'FAMP', 'FONCAP', 'FFRE', 'FETA',
    'FFDP', 'FF-REF-HIP', 'FF-INV-EST', 'FONDAGRO', 'PRODAF', 'PROICSA', 'FRAO',
    'FFSU', 'FOMECA', 'FONDOTEC', 'FOBOSQUE', 'FNMF', 'FONE', 'FF-PROGRESAR', 'FF-TRATA', 'FF-CUS',
    'TESORO', 'APORTES-SS', 'TASAS-REG', 'REC-TRIB',
    'BIS', 'FMI', 'BID', 'BM', 'GAFI', 'IOSCO', 'CAF', 'OMC', 'OMS-OPS', 'OACI', 'OCDE',
    'PROVINCIAS', 'CABA', 'PBA', 'CBA', 'SF', 'MZA', 'ARBA', 'AGIP', 'AGCBA', 'HTC-PBA', 'BAPRO', 'IOMA',
    'MATANZA', 'ROSARIO', 'CBA-CAP', 'LA-PLATA', 'MDQ', 'SMT', 'SAL-CAP', 'BARILOC', 'USHUAIA',
  ];
  for (const s of esperadas) {
    assert.ok(siglas.has(s), `Falta organismo clave en seed.sql: ${s}`);
  }
});

// ============================================================================
// 2. TESTS DEL MOTOR FORENSE SOBRE EL DATASET EXPANDIDO REAL DE seed.sql
// ============================================================================

test('Regla 1 detecta capturas piloto (UAI-MECON→MECON, SIGEN→PEN) y capturas expandidas (OA→PEN multi-salto, UAIs, CMN→PJN)', () => {
  const { nodos, aristas } = loadSeedDataset();
  const reporte = ejecutarMotorForense(nodos, aristas);
  const capturas = reporte.alertas.filter((a) => a.tipo_regla === REGLAS_FORENSES.BUCLE_CAPTURA_AUDITORIA);

  assert.ok(capturas.length >= 8, `Esperadas >= 8 capturas, encontradas ${capturas.length}`);

  // Piloto original preservado
  const uai = capturas.find((a) => a.detalle.auditor_id === 8 && a.detalle.auditado_id === 4);
  assert.ok(uai, 'Debe detectar captura UAI-MECON (8) -> MECON (4)');
  assert.equal(uai.severidad, 'critica');
  assert.equal(uai.detalle.doble_captura, true);
  assert.ok(uai.aristas_involucradas.includes(20));
  assert.ok(uai.aristas_involucradas.includes(8));
  assert.ok(uai.aristas_involucradas.includes(13));

  const sigen = capturas.find((a) => a.detalle.auditor_id === 9 && a.detalle.auditado_id === 2);
  assert.ok(sigen, 'Debe detectar captura SIGEN (9) -> PEN (2)');
  assert.equal(sigen.severidad, 'critica');
  assert.equal(sigen.detalle.doble_captura, true);

  // Captura multi-salto en el mapa expandido: OA (44) audita al PEN (2) mientras PEN -> MJUS (21) -> OA (44)
  const oa = capturas.find((a) => a.detalle.auditor_id === 44 && a.detalle.auditado_id === 2);
  assert.ok(oa, 'Debe detectar captura multi-salto OA (44) -> PEN (2) vía MJUS (21)');
  assert.deepEqual(oa.detalle.camino_captura, [2, 21, 44]);
  assert.equal(oa.detalle.doble_captura, true);

  // Captura en Poder Judicial: CMN (29) -> PJN (14)
  const cmn = capturas.find((a) => a.detalle.auditor_id === 29 && a.detalle.auditado_id === 14);
  assert.ok(cmn, 'Debe detectar captura CMN (29) -> PJN (14)');

  // AGN nunca debe aparecer capturada por PEN / MECON / BCRA
  assert.ok(!capturas.some((a) => a.detalle.auditor_id === 10), 'AGN es externa e independiente del PEN');
});

test('Regla 1 detecta captura indirecta multi-salto mezclando jerarquía y fondos', () => {
  const nodos = [
    { id: 1, nombre: 'Ministerio', sigla: 'MIN', nivel_jerarquico: 2, tipo: 'centralizado', nodo_padre_id: null, activo: true },
    { id: 2, nombre: 'Secretaría', sigla: 'SEC', nivel_jerarquico: 3, tipo: 'centralizado', nodo_padre_id: 1, activo: true },
    { id: 3, nombre: 'Auditor Externo Cooptado', sigla: 'AUD', nivel_jerarquico: 99, tipo: 'externo', nodo_padre_id: null, activo: true },
  ];
  const aristas = [
    { id: 101, origen_id: 1, destino_id: 2, capa: 'jerarquia', subtipo: 'dependencia_organica', peso_influencia: 5 },
    { id: 102, origen_id: 2, destino_id: 3, capa: 'fondos', subtipo: 'financiera', peso_influencia: 4 },
    { id: 103, origen_id: 3, destino_id: 1, capa: 'control', subtipo: 'auditoria_externa', peso_influencia: 4 },
  ];

  const reporte = ejecutarMotorForense(nodos, aristas);
  const capturas = reporte.alertas.filter((a) => a.tipo_regla === REGLAS_FORENSES.BUCLE_CAPTURA_AUDITORIA);

  assert.equal(capturas.length, 1);
  assert.equal(capturas[0].severidad, 'alta');
  assert.deepEqual(capturas[0].detalle.camino_captura, [1, 2, 3]);
  assert.deepEqual(new Set(capturas[0].aristas_involucradas), new Set([101, 102, 103]));
});

test('Regla 2 detecta opacidad en FFFIR, FODER, PROCREAR, SUB-PRES y BICE, y NO marca FGS ni transferencias con igual control', () => {
  const { nodos, aristas } = loadSeedDataset();
  const reporte = ejecutarMotorForense(nodos, aristas);
  const opacidades = reporte.alertas.filter(
    (a) => a.tipo_regla === REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS
  );

  const pares = new Set(opacidades.map((a) => `${a.detalle.origen_id}->${a.detalle.destino_id}`));
  // Piloto original + fondos fiduciarios expandidos sin control externo
  assert.ok(pares.has('5->7'), 'Debe marcar SEC-HAC -> FFFIR');
  assert.ok(pares.has('5->6'), 'Debe marcar SEC-HAC -> SUB-PRES');
  assert.ok(pares.has('4->8'), 'Debe marcar MECON -> UAI-MECON');
  assert.ok(pares.has('34->58'), 'Debe marcar SEC-ENE -> FODER');
  assert.ok(pares.has('33->59'), 'Debe marcar SEC-FIN -> PROCREAR');
  assert.ok(pares.has('4->40'), 'Debe marcar MECON -> BICE');

  // NO deben marcarse transferencias con cobertura de control externo equivalente o entre ramas distintas
  assert.ok(!pares.has('43->57'), 'ANSES -> FGS ambos auditados por AGN (grado 1 == 1)');
  assert.ok(!pares.has('4->5'), 'MECON -> SEC-HAC ambos auditados por AGN (grado 1 == 1)');
  assert.ok(!pares.has('4->11'), 'BCRA no es descendiente jerárquico de MECON');

  const alertaFffir = opacidades.find((a) => a.detalle.destino_id === 7);
  assert.equal(alertaFffir.severidad, 'critica');
  assert.equal(alertaFffir.detalle.grado_control_externo_origen, 1);
  assert.equal(alertaFffir.detalle.grado_control_externo_destino, 0);
});

test('Regla 2 marca severidad media cuando el control externo disminuye parcialmente (2 -> 1)', () => {
  const nodos = [
    { id: 1, nombre: 'Estado', sigla: 'ENA', nivel_jerarquico: 0, tipo: 'centralizado', nodo_padre_id: null, activo: true },
    { id: 2, nombre: 'Ministerio', sigla: 'MIN', nivel_jerarquico: 2, tipo: 'centralizado', nodo_padre_id: 1, activo: true },
    { id: 3, nombre: 'Dirección', sigla: 'DIR', nivel_jerarquico: 3, tipo: 'centralizado', nodo_padre_id: 2, activo: true },
    { id: 4, nombre: 'Auditor Congreso', sigla: 'AGN', nivel_jerarquico: 2, tipo: 'organo_control', nodo_padre_id: 1, activo: true },
    { id: 5, nombre: 'Defensoría', sigla: 'DEF', nivel_jerarquico: 2, tipo: 'organo_control', nodo_padre_id: 1, activo: true },
  ];
  const aristas = [
    { id: 1, origen_id: 2, destino_id: 3, capa: 'jerarquia', subtipo: 'dependencia_organica', peso_influencia: 5 },
    { id: 2, origen_id: 2, destino_id: 3, capa: 'fondos', subtipo: 'presupuesto_tesoro', peso_influencia: 4 },
    { id: 3, origen_id: 4, destino_id: 2, capa: 'control', subtipo: 'auditoria_externa', peso_influencia: 5 },
    { id: 4, origen_id: 5, destino_id: 2, capa: 'control', subtipo: 'auditoria_externa', peso_influencia: 4 },
    { id: 5, origen_id: 4, destino_id: 3, capa: 'control', subtipo: 'auditoria_externa', peso_influencia: 4 },
  ];

  const reporte = ejecutarMotorForense(nodos, aristas);
  const opacidad = reporte.alertas.find(
    (a) => a.tipo_regla === REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS
  );
  assert.ok(opacidad);
  assert.equal(opacidad.severidad, 'media');
  assert.equal(opacidad.detalle.grado_control_externo_origen, 2);
  assert.equal(opacidad.detalle.grado_control_externo_destino, 1);
});

test('Regla 3 detecta puntos ciegos reales, excluye fuentes de recursos y no da falsos positivos en entes auditados por AGN', () => {
  const { nodos, aristas } = loadSeedDataset();
  const nodoIds = new Set(nodos.map((n) => n.id));
  const aristaIds = new Set(aristas.map((r) => r.id));

  const reporte = ejecutarMotorForense(nodos, aristas);
  const ciegos = reporte.alertas.filter((a) => a.tipo_regla === REGLAS_FORENSES.PUNTO_CIEGO_CONTROL);
  const porNodo = new Map(ciegos.map((a) => [a.detalle.nodo_id, a]));

  // Puntos ciegos críticos (0 control total)
  assert.equal(porNodo.get(7)?.severidad, 'critica', 'FFFIR debe ser punto ciego crítico');
  assert.equal(porNodo.get(58)?.severidad, 'critica', 'FODER debe ser punto ciego crítico');
  assert.equal(porNodo.get(59)?.severidad, 'critica', 'PROCREAR debe ser punto ciego crítico');
  assert.equal(porNodo.get(40)?.severidad, 'critica', 'BICE debe ser punto ciego crítico');
  assert.equal(porNodo.get(46)?.severidad, 'critica', 'IGJ debe ser punto ciego crítico');

  // Puntos ciegos altos (solo control interno de su propia rama)
  assert.equal(porNodo.get(6)?.severidad, 'alta', 'SUB-PRES solo tiene control interno UAI-MECON');
  assert.equal(porNodo.get(8)?.severidad, 'alta', 'UAI-MECON solo tiene supervisión SIGEN');
  assert.equal(porNodo.get(44)?.severidad, 'alta', 'OA solo tiene control interno SIGEN');

  // Entes cubiertos por AGN NO deben ser puntos ciegos
  for (const cubierto of [4, 5, 9, 11, 35, 36, 37, 38, 39, 43, 45, 47, 57]) {
    assert.ok(!porNodo.has(cubierto), `El organismo #${cubierto} tiene control externo de AGN y no debe ser punto ciego`);
  }

  // Verificar que TODAS las alertas devuelven IDs reales de nodos y aristas y respaldo documental
  for (const alerta of reporte.alertas) {
    assert.ok(alerta.nodos_involucrados.length > 0);
    assert.ok(alerta.aristas_involucradas.length > 0);
    assert.ok(Array.isArray(alerta.fuentes_normativas) && alerta.fuentes_normativas.length > 0);
    for (const f of alerta.fuentes_normativas) {
      assert.ok(typeof f.fuente_normativa === 'string' && f.fuente_normativa.length > 0);
    }
    for (const nid of alerta.nodos_involucrados) {
      assert.ok(nodoIds.has(nid), `Alerta ${alerta.id} refiere nodo inexistente #${nid}`);
    }
    for (const eid of alerta.aristas_involucradas) {
      assert.ok(aristaIds.has(eid), `Alerta ${alerta.id} refiere arista inexistente #${eid}`);
    }
  }
});

// ============================================================================
// 3. TESTS DE INTEGRACIÓN HTTP DE LA API EXPRESS
// ============================================================================

test('API Express cumple el contrato completo de endpoints, CORS, nuevos niveles/tipos y entrega de frontend', async () => {
  const repository = createMemoryRepository();
  const app = createApp({ repository });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Healthcheck + CORS
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('access-control-allow-origin'), '*');
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);

    // 2. GET /api/grafo
    const grafoRes = await fetch(`${baseUrl}/api/grafo`);
    assert.equal(grafoRes.status, 200);
    const grafo = await grafoRes.json();
    assert.equal(grafo.nodos.length, 330);
    assert.equal(grafo.aristas.length, 869);
    const mecon = grafo.nodos.find((n) => n.id === 4);
    assert.equal(mecon.tiene_hijos, true);
    assert.equal(mecon.cantidad_hijos, 17);

    // 3. GET /api/organismos/:id/subgrafo (MECON id=4)
    const subRes = await fetch(`${baseUrl}/api/organismos/4/subgrafo`);
    assert.equal(subRes.status, 200);
    const sub = await subRes.json();
    assert.equal(sub.contenedor.id, 4);
    assert.deepEqual(
      sub.breadcrumb.map((b) => b.sigla),
      ['ENA', 'PEN', 'MECON']
    );
    assert.ok(sub.aristas_internas.some((r) => r.origen_id === 8 && r.destino_id === 5));
    const agnBorde = sub.aristas_borde.find((r) => r.origen_id === 10 && r.destino_id === 5);
    assert.ok(agnBorde);
    assert.equal(agnBorde.direccion_borde, 'entrante');
    assert.equal(agnBorde.nodo_externo.sigla, 'AGN');

    // 400 y 404 en subgrafo
    assert.equal((await fetch(`${baseUrl}/api/organismos/abc/subgrafo`)).status, 400);
    assert.equal((await fetch(`${baseUrl}/api/organismos/9999/subgrafo`)).status, 404);

    // 4. POST /api/organismos (validaciones de niveles 0..6, 99 y tipos nuevos)
    const badOrgRes = await fetch(`${baseUrl}/api/organismos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Test', nivel_jerarquico: 99, tipo: 'centralizado' }),
    });
    assert.equal(badOrgRes.status, 400, 'Nivel 99 debe exigir tipo=externo');

    const newOrgRes = await fetch(`${baseUrl}/api/organismos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Unidad Ejecutora de Obra Vial',
        sigla: 'UEOV',
        nivel_jerarquico: 6,
        tipo: 'desconcentrado',
        nodo_padre_id: 7,
        descripcion: 'Unidad operativa de nivel 6 bajo FFFIR',
        crear_relacion_jerarquia: true,
      }),
    });
    assert.equal(newOrgRes.status, 201);
    const createdOrg = await newOrgRes.json();
    assert.equal(createdOrg.organismo.sigla, 'UEOV');
    assert.equal(createdOrg.organismo.nivel_jerarquico, 6);
    assert.ok(createdOrg.relacion_jerarquia);

    // 5. POST /api/relaciones (válido, sin fuente_normativa 400, URL inválida 400 y duplicado 409)
    const noSourceRes = await fetch(`${baseUrl}/api/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origen_id: 7,
        destino_id: createdOrg.organismo.id,
        capa: 'fondos',
        subtipo: 'asignacion_fiduciaria',
        peso_influencia: 4,
      }),
    });
    assert.equal(noSourceRes.status, 400, 'POST /api/relaciones debe exigir fuente_normativa');

    const badUrlRes = await fetch(`${baseUrl}/api/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origen_id: 7,
        destino_id: createdOrg.organismo.id,
        capa: 'fondos',
        subtipo: 'asignacion_fiduciaria',
        peso_influencia: 4,
        fuente_normativa: 'Resolución de prueba',
        fuente_url: 'javascript:alert(1)',
      }),
    });
    assert.equal(badUrlRes.status, 400, 'POST /api/relaciones debe rechazar URLs no http(s)');

    const newRelPayload = {
      origen_id: 7,
      destino_id: createdOrg.organismo.id,
      capa: 'fondos',
      subtipo: 'asignacion_fiduciaria',
      peso_influencia: 4,
      descripcion: 'Desembolso hacia unidad ejecutora',
      fuente_normativa: 'Resolución interna de prueba',
      fuente_url: 'https://www.infoleg.gob.ar/',
      fuente_datos: 'Prueba automatizada',
    };
    const newRelRes = await fetch(`${baseUrl}/api/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRelPayload),
    });
    assert.equal(newRelRes.status, 201);
    const createdRel = await newRelRes.json();
    assert.equal(createdRel.relacion.fuente_url, 'https://www.infoleg.gob.ar/');
    assert.equal(createdRel.relacion.fuente_datos, 'Prueba automatizada');

    const dupRelRes = await fetch(`${baseUrl}/api/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRelPayload),
    });
    assert.equal(dupRelRes.status, 409);

    // 6. GET /api/auditoria/alertas incluye el nuevo nodo de nivel 6 sin control externo
    const auditRes = await fetch(`${baseUrl}/api/auditoria/alertas`);
    assert.equal(auditRes.status, 200);
    const audit = await auditRes.json();
    assert.ok(
      audit.alertas.some(
        (a) =>
          a.tipo_regla === REGLAS_FORENSES.PUNTO_CIEGO_CONTROL &&
          a.nodos_involucrados.includes(createdOrg.organismo.id)
      )
    );

    // 7. GET / sirve el frontend HTML5 D3.js actualizado
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /d3\.v7\.min\.js/i);
    assert.match(html, /Exploración/);
    assert.match(html, /Auditoría Forense/);
    assert.match(html, /desconcentrado/);
    assert.match(html, /fuente_recursos/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ============================================================================
// 4. TESTS DE LÓGICA DEL FRONTEND SOBRE EL MAPA EXPANDIDO
// ============================================================================

test('selectMacroNodes arranca limpio en nivel Mamushka raíz con los 6 pilares (PEN, PLN, PJN, MPN, PROVINCIAS, BCRA)', () => {
  const { nodos } = loadSeedDataset();
  const macro = selectMacroNodes(nodos);
  const siglas = new Set(macro.map((n) => n.sigla));

  assert.deepEqual(siglas, new Set(['PEN', 'PLN', 'PJN', 'MPN', 'PROVINCIAS', 'BCRA']));
  assert.ok(!siglas.has('MECON'), 'Ministerios viven dentro de PEN (Mamushka)');
  assert.ok(!siglas.has('PBA'), 'Provincias viven dentro de PROVINCIAS (Mamushka)');
  assert.ok(!siglas.has('MATANZA'), 'Municipios viven dentro de su provincia');
});

test('resolveAlertNavigationTarget resuelve una vista válida que cubre 100% de nodos/aristas para TODAS las alertas del mapa', () => {
  const { nodos, aristas } = loadSeedDataset();
  const reporte = ejecutarMotorForense(nodos, aristas);

  for (const alerta of reporte.alertas) {
    const target = resolveAlertNavigationTarget(alerta, nodos, aristas);
    assert.ok(['container', 'macro', 'flat'].includes(target.viewType));

    if (target.viewType === 'container') {
      const childIds = new Set(
        nodos.filter((n) => n.nodo_padre_id === target.containerId).map((n) => n.id)
      );
      const visibleNodes = new Set(childIds);
      for (const e of aristas) {
        if (childIds.has(e.origen_id) || childIds.has(e.destino_id)) {
          visibleNodes.add(e.origen_id);
          visibleNodes.add(e.destino_id);
        }
      }
      for (const nid of alerta.nodos_involucrados) {
        assert.ok(
          visibleNodes.has(nid),
          `Contenedor #${target.containerId} no muestra nodo #${nid} de alerta ${alerta.id}`
        );
      }
    }
  }

  // Verificar saltos precisos clave
  const byId = new Map(reporte.alertas.map((a) => [a.id, a]));
  assert.deepEqual(resolveAlertNavigationTarget(byId.get('BUCLE_CAPTURA_AUDITORIA:8->4:20'), nodos, aristas), {
    viewType: 'container',
    containerId: 4,
  });
  assert.deepEqual(resolveAlertNavigationTarget(byId.get('PUNTO_CIEGO_CONTROL:7'), nodos, aristas), {
    viewType: 'container',
    containerId: 5,
  });
});

test('buildGraphLevelData separa anillo interior (hijos directos) y anillo exterior (actores de borde)', async () => {
  const repo = createMemoryRepository();
  const { nodos, aristas } = await repo.getGrafo();
  const subMecon = await repo.getSubgrafo(4);

  const levelData = buildGraphLevelData({
    viewType: 'container',
    allNodes: nodos,
    allEdges: aristas,
    subgrafo: subMecon,
    activeLayers: new Set(['jerarquia', 'fondos', 'control', 'influencia_externa']),
  });

  const secHac = levelData.nodes.find((n) => n.id === 5);
  assert.ok(secHac);
  assert.equal(secHac.isExternalContext, false);
  assert.equal(secHac.childCount, 6);

  const agnBorde = levelData.nodes.find((n) => n.id === 10);
  assert.ok(agnBorde, 'AGN debe figurar en el anillo exterior de borde dentro de MECON');
  assert.equal(agnBorde.isExternalContext, true);

  const bordeEdge = levelData.edges.find((e) => e.id === 28);
  assert.ok(bordeEdge);
  assert.equal(bordeEdge.isBorderEdge, true);
});

test('escapeHtml y sanitizeHttpUrl neutralizan payloads XSS en texto y enlaces oficiales', () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script> & \'test\''),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
  );
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,hola'), null);
  assert.equal(
    sanitizeHttpUrl('https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm'),
    'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm'
  );
  assert.match(
    renderSourceLinkHtml('https://www.infoleg.gob.ar/', 'Ver norma'),
    /target="_blank" rel="noopener noreferrer"/
  );
  assert.equal(renderSourceLinkHtml('javascript:alert(1)', 'Ver norma'), '');
});

// ============================================================================
// 5. TESTS DEL MÓDULO HERMANO: MAPA DEL PODER REAL DEL ESTADO (BD COMPARTIDA)
// ============================================================================

test('seed_poder.sql cumple el 100% de restricciones SQL sobre relaciones_poder y comparte tabla organismos sin huérfanos', () => {
  const schemaSql = fs.readFileSync(path.join(MODULE_DIR, 'schema.sql'), 'utf8');
  const dockerCompose = fs.readFileSync(path.join(MODULE_DIR, 'docker-compose.yml'), 'utf8');
  const powerSql = fs.readFileSync(path.join(MODULE_DIR, 'seed_poder.sql'), 'utf8');

  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS relaciones_poder/i);
  assert.match(dockerCompose, /04-seed-poder\.sql/);

  const { nodos } = loadSeedDataset();
  const orgIds = new Set(nodos.map((n) => n.id));
  const powerRows = parseSqlValuesBlock(powerSql, 'relaciones_poder');
  assert.equal(powerRows.length, 175, `Esperadas 175 relaciones de poder real (actual: ${powerRows.length})`);

  const ids = new Set();
  const uniques = new Set();
  const touchedNodes = new Set();
  for (const r of powerRows) {
    const [
      id,
      origenId,
      destinoId,
      dimension,
      subtipo,
      requiereRatificacion,
      mecanismo,
      pesoPoder,
      descripcion,
      fuenteNormativa,
      fuenteUrl,
      fuenteDatos,
    ] = r;

    assert.ok(Number.isInteger(id) && id > 0 && !ids.has(id), `ID duplicado o inválido en relaciones_poder: ${id}`);
    ids.add(id);

    assert.ok(orgIds.has(origenId), `FK origen_id roto en relaciones_poder #${id}: ${origenId}`);
    assert.ok(orgIds.has(destinoId), `FK destino_id roto en relaciones_poder #${id}: ${destinoId}`);
    assert.notEqual(origenId, destinoId, `Auto-bucle prohibido en relaciones_poder #${id}`);
    assert.ok(DIMENSIONES_PODER_VALIDAS.includes(dimension), `Dimensión inválida (${dimension}) en #${id}`);
    assert.ok(typeof subtipo === 'string' && subtipo.trim().length > 0, `Subtipo vacío en #${id}`);
    assert.equal(typeof requiereRatificacion, 'boolean', `requiere_ratificacion debe ser boolean en #${id}`);
    assert.ok(typeof mecanismo === 'string' && mecanismo.trim().length > 0, `mecanismo vacío en #${id}`);
    assert.ok(Number.isInteger(pesoPoder) && pesoPoder >= 1 && pesoPoder <= 5, `peso_poder fuera de 1..5 en #${id}`);
    assert.ok(typeof descripcion === 'string' && descripcion.trim().length > 0, `descripcion vacía en #${id}`);
    assert.ok(typeof fuenteNormativa === 'string' && fuenteNormativa.trim().length > 0, `fuente_normativa vacía en #${id}`);
    assert.ok(!/^normativa vigente$/i.test(fuenteNormativa.trim()), `fuente_normativa genérica prohibida en #${id}`);
    assert.ok(typeof fuenteDatos === 'string' && fuenteDatos.trim().length > 0, `fuente_datos vacía en #${id}`);
    if (fuenteUrl !== null) {
      assert.match(fuenteUrl, /^https?:\/\//i, `fuente_url inválida en relaciones_poder #${id}: ${fuenteUrl}`);
    }

    const uq = `${origenId}|${destinoId}|${dimension}|${subtipo}`;
    assert.ok(!uniques.has(uq), `Relación de poder duplicada (${uq}) en #${id}`);
    uniques.add(uq);
    touchedNodes.add(origenId);
    touchedNodes.add(destinoId);
  }

  assert.ok(touchedNodes.size >= 110, `Esperados >= 110 organismos en poder real (actual: ${touchedNodes.size})`);
  for (const extId of [12, 13, 60, 61, 62, 63, 64, 119, 120, 121, 122]) {
    assert.ok(touchedNodes.has(extId), `Organismo internacional #${extId} debe tener vínculo de poder real`);
  }
  for (const provActorId of [202, 203, 204, 205, 206, 217, 233, 235, 230, 232, 236, 238, 239, 241, 242, 244]) {
    assert.ok(touchedNodes.has(provActorId), `Actor provincial clave #${provActorId} debe tener vínculo de poder real`);
  }
});

test('powerEngine detecta las 8 reglas estructurales de poder real, cobertura y ranking realista', async () => {
  const repo = createMemoryRepositoryFromSeed();
  const { nodos, aristas } = await repo.getPoderGrafo();
  const reporte = ejecutarAnalisisPoder(nodos, aristas);

  assert.equal(reporte.resumen.total_nodos_evaluados, 330);
  assert.equal(reporte.resumen.total_relaciones_poder, 175);
  assert.ok(reporte.resumen.nodos_con_relaciones_poder >= 110);
  assert.ok(reporte.resumen.cobertura_pct >= 30);
  assert.ok(reporte.resumen.aplicacion_directa > 0);
  assert.ok(reporte.resumen.requieren_ratificacion > 0);

  const tiposRegla = new Set(reporte.hallazgos.map((h) => h.tipo_regla));
  for (const regla of Object.values(REGLAS_PODER)) {
    assert.ok(tiposRegla.has(regla), `Falta hallazgo para la regla estructural ${regla}`);
  }

  const nodoIds = new Set(nodos.map((n) => n.id));
  const aristaIds = new Set(aristas.map((a) => a.id));
  for (const h of reporte.hallazgos) {
    assert.ok(h.nodos_involucrados.length >= 2);
    assert.ok(h.aristas_involucradas.length >= 1);
    assert.ok(h.fuentes_normativas.length >= 1);
    for (const nid of h.nodos_involucrados) assert.ok(nodoIds.has(nid));
    for (const eid of h.aristas_involucradas) assert.ok(aristaIds.has(eid));
  }

  assert.ok(reporte.ranking_poder.length >= 110);
  const top6 = reporte.ranking_poder.slice(0, 6).map((r) => r.sigla);
  assert.ok(top6.includes('PEN'), `PEN debe figurar en top 6 (${top6.join(', ')})`);
  assert.ok(top6.includes('MECON'), `MECON debe figurar en top 6 (${top6.join(', ')})`);
  assert.ok(top6.includes('PLN'), `PLN debe figurar en top 6 (${top6.join(', ')})`);
  assert.ok(top6.includes('GOB-PBA'), `GOB-PBA debe figurar en top 6 (${top6.join(', ')})`);

  const sinTc = aristas.filter((a) => !/juicio_cuentas|control_externo_legislativo_local|control_preventivo/i.test(a.subtipo));
  const reporteSinTc = ejecutarAnalisisPoder(nodos, sinTc);
  assert.ok(
    !reporteSinTc.hallazgos.some((h) => h.tipo_regla === REGLAS_PODER.PALANCA_FISCAL_SUBNACIONAL),
    'Sin controles locales de juicio de cuentas la regla PALANCA_FISCAL_SUBNACIONAL no debe disparar falso positivo'
  );
});

test('API /api/poder/* y ruta /poder operan aisladas del Radar Forense sobre la misma tabla organismos', async () => {
  const repo = createMemoryRepositoryFromSeed();
  const app = createApp({ repository: repo });
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Vista HTML independiente /poder
    const htmlRes = await fetch(`${baseUrl}/poder`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Poder Real del Estado/);

    // 2. GET /api/poder/grafo comparte los 330 organismos
    const grafoRes = await fetch(`${baseUrl}/api/poder/grafo`);
    assert.equal(grafoRes.status, 200);
    const grafo = await grafoRes.json();
    assert.equal(grafo.nodos.length, 330);
    assert.equal(grafo.aristas.length, 175);

    // 3. GET /api/grafo (Radar Forense) sigue 100% intacto con 869 aristas
    const radarRes = await fetch(`${baseUrl}/api/grafo`);
    const radar = await radarRes.json();
    assert.equal(radar.nodos.length, 330);
    assert.equal(radar.aristas.length, 869);

    // 4. GET /api/poder/organismos/200/subgrafo (PROVINCIAS)
    const subRes = await fetch(`${baseUrl}/api/poder/organismos/200/subgrafo`);
    assert.equal(subRes.status, 200);
    const sub = await subRes.json();
    assert.equal(sub.contenedor.sigla, 'PROVINCIAS');
    assert.ok(sub.aristas_contenedor.length >= 14);

    // 5. GET /api/poder/analisis
    const anRes = await fetch(`${baseUrl}/api/poder/analisis`);
    assert.equal(anRes.status, 200);
    const analisis = await anRes.json();
    assert.equal(analisis.hallazgos.length, 12);

    // 6. POST /api/poder/relaciones + detección de duplicado 409 + validación 400
    const badRes = await fetch(`${baseUrl}/api/poder/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origen_id: 2, destino_id: 2, dimension: 'invalida' }),
    });
    assert.equal(badRes.status, 400);

    const createPayload = {
      origen_id: 200,
      destino_id: 2,
      dimension: 'contrapeso_veto',
      subtipo: 'reclamo_competencia_originaria_csjn',
      requiere_ratificacion: false,
      mecanismo_constitucional: 'Acción originaria provincial ante la CSJN contra decretos federales',
      peso_poder: 4,
      descripcion: 'Las provincias litigan en competencia originaria ante la Corte Suprema frente a la Nación.',
      fuente_normativa: 'Constitución Nacional, Art. 117',
      fuente_url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
      fuente_datos: 'InfoLEG / Constitución Nacional',
    };

    const okRes = await fetch(`${baseUrl}/api/poder/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createPayload),
    });
    assert.equal(okRes.status, 201);
    const created = await okRes.json();
    assert.equal(created.relacion.dimension, 'contrapeso_veto');
    assert.equal(created.relacion.requiere_ratificacion, false);

    const dupRes = await fetch(`${baseUrl}/api/poder/relaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createPayload),
    });
    assert.equal(dupRes.status, 409);

    // Confirmar que el alta en /api/poder/relaciones NO contaminó Radar Forense
    const radarAfter = await (await fetch(`${baseUrl}/api/grafo`)).json();
    assert.equal(radarAfter.aristas.length, 869);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Auditoría forense sobre los 38 fondos fiduciarios distingue fondos auditados por AGN vs puntos ciegos/opacidad real', () => {
  const { nodos, aristas } = loadSeedDataset();
  const reporte = ejecutarMotorForense(nodos, aristas);
  const ciegosIds = new Set(
    reporte.alertas
      .filter((a) => a.tipo_regla === REGLAS_FORENSES.PUNTO_CIEGO_CONTROL)
      .map((a) => a.detalle.nodo_id)
  );
  const opacidadDestIds = new Set(
    reporte.alertas
      .filter((a) => a.tipo_regla === REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS)
      .map((a) => a.detalle.destino_id)
  );

  // Fondos con control externo independiente de AGN NO deben disparar punto ciego
  for (const idAuditado of [57, 123, 125, 129, 132, 140, 147]) {
    assert.ok(!ciegosIds.has(idAuditado), `Fondo #${idAuditado} auditado por AGN no debe ser punto ciego`);
  }

  // Fondos sin control externo independiente (ej. FISU #131, FF-GLP #126, FONDEP #134, FAMP #136, FOMECA #148, FOBOSQUE #150, FNMF #151) SÍ deben disparar punto ciego
  for (const idOpaco of [7, 58, 59, 124, 126, 131, 134, 136, 148, 149, 150, 151, 154, 156]) {
    assert.ok(ciegosIds.has(idOpaco), `Fondo #${idOpaco} sin control externo independiente debe disparar PUNTO_CIEGO_CONTROL`);
  }

  // Transferencias desde secretarías/ministerios auditados por AGN hacia fondos sin AGN deben disparar TRIANGULACION_OPACIDAD_FONDOS
  for (const idOpacidad of [124, 126, 128, 130, 131, 141, 142, 152, 154, 155]) {
    assert.ok(opacidadDestIds.has(idOpacidad), `Fondo #${idOpacidad} debe disparar TRIANGULACION_OPACIDAD_FONDOS`);
  }
});

test('Capa fondos_discrecionales cubre ATN, Art. 37, SIDE, fideicomisos y provincias->municipios, y dispara alertas críticas de opacidad', () => {
  const { nodos, aristas } = loadSeedDataset();
  const disc = aristas.filter((r) => r.capa === 'fondos_discrecionales');
  assert.equal(disc.length, 30);

  const pares = new Set(disc.map((r) => `${r.origen_id}->${r.destino_id}`));
  assert.ok(pares.has('2->200'), 'PEN -> PROVINCIAS (ATN discrecionales)');
  assert.ok(pares.has('4->200'), 'MECON -> PROVINCIAS (transferencias no automáticas)');
  assert.ok(pares.has('17->4'), 'JGM -> MECON (reasignación Art. 37)');
  assert.ok(pares.has('16->72'), 'PRES -> SIDE (gastos reservados)');
  assert.ok(pares.has('11->87'), 'BCRA -> TGN (adelantos transitorios y utilidades)');
  assert.ok(pares.has('233->401'), 'GOB-PBA -> MATANZA (transferencias discrecionales municipales)');

  const reporte = ejecutarMotorForense(nodos, aristas);
  const discOpacidad = reporte.alertas.filter(
    (a) =>
      a.tipo_regla === REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS &&
      a.detalle.capa_fondo === 'fondos_discrecionales'
  );
  assert.ok(discOpacidad.length >= 5, `Esperadas >= 5 alertas de opacidad en fondos discrecionales (actual: ${discOpacidad.length})`);

  const sideAlert = discOpacidad.find((a) => a.detalle.origen_id === 16 && a.detalle.destino_id === 72);
  assert.ok(sideAlert, 'PRES -> SIDE (gastos reservados) debe disparar alerta de opacidad discrecional');
  assert.equal(sideAlert.severidad, 'critica');
  assert.match(sideAlert.titulo, /fondos discrecionales/i);
});

test('resolveDefaultApiBase usa mismo origen en cualquier dominio HTTP/HTTPS y fallback solo en file://', () => {
  assert.equal(
    resolveDefaultApiBase({ location: { protocol: 'https:', port: '' } }),
    ''
  );
  assert.equal(
    resolveDefaultApiBase({ location: { protocol: 'http:', port: '8080' } }),
    ''
  );
  assert.equal(
    resolveDefaultApiBase({ location: { protocol: 'file:', port: '' } }),
    'http://localhost:3001'
  );
  assert.equal(
    resolveDefaultApiBase({
      MAPA_ESTADO_API_URL: 'https://api.custom.ar',
      location: { protocol: 'https:', port: '' },
    }),
    'https://api.custom.ar'
  );
});

test('API en modo readOnly bloquea escrituras POST con 403 y envía headers de seguridad', async () => {
  const repository = createMemoryRepositoryFromSeed();
  const app = createApp({ repository, readOnly: true, activeStorage: 'postgres' });
  const srv = app.listen(0);
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.storage, 'postgres');

    for (const endpoint of ['/api/organismos', '/api/relaciones', '/api/poder/relaciones']) {
      const res = await fetch(`${base}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 403, `${endpoint} debe devolver 403 en modo readOnly`);
    }
  } finally {
    srv.close();
  }
});
