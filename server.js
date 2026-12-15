import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAPAS_VALIDAS,
  DIMENSIONES_PODER_VALIDAS,
  NIVELES_VALIDOS,
  TIPOS_ORGANISMO_VALIDOS,
  createPool,
  createPostgresRepository,
} from './db.js';
import { createMemoryRepositoryFromSeed } from './memoryRepository.js';
import { ejecutarMotorForense } from './auditEngine.js';
import { ejecutarAnalisisPoder } from './powerEngine.js';

function parsePositiveInt(raw) {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    return parsed > 0 ? parsed : null;
  }
  return null;
}

function parseOptionalHttpUrl(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { valid: true, value: null };
  }
  const str = String(raw).trim();
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, value: null };
    }
    return { valid: true, value: str };
  } catch {
    return { valid: false, value: null };
  }
}

function validarOrganismoPayload(body) {
  const errores = [];
  if (!body || typeof body !== 'object') {
    return { errores: ['El cuerpo de la solicitud debe ser un objeto JSON.'], data: null };
  }

  const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
  if (!nombre) {
    errores.push('El campo "nombre" es obligatorio y no puede estar vacío.');
  }

  const sigla =
    body.sigla === undefined || body.sigla === null || body.sigla === ''
      ? null
      : String(body.sigla).trim();
  if (sigla !== null && sigla.length > 32) {
    errores.push('El campo "sigla" no puede superar los 32 caracteres.');
  }

  const nivel = Number(body.nivel_jerarquico);
  if (!Number.isInteger(nivel) || !NIVELES_VALIDOS.includes(nivel)) {
    errores.push(`El campo "nivel_jerarquico" debe ser uno de: ${NIVELES_VALIDOS.join(', ')}.`);
  }

  const tipo = typeof body.tipo === 'string' ? body.tipo.trim() : '';
  if (!TIPOS_ORGANISMO_VALIDOS.includes(tipo)) {
    errores.push(`El campo "tipo" debe ser uno de: ${TIPOS_ORGANISMO_VALIDOS.join(', ')}.`);
  }

  let nodoPadreId = null;
  if (body.nodo_padre_id !== undefined && body.nodo_padre_id !== null && body.nodo_padre_id !== '') {
    nodoPadreId = parsePositiveInt(body.nodo_padre_id);
    if (nodoPadreId === null) {
      errores.push('El campo "nodo_padre_id" debe ser un entero positivo o null.');
    }
  }

  if (nivel === 0 && nodoPadreId !== null) {
    errores.push('Un organismo de nivel_jerarquico 0 (Estado Nacional) no puede tener nodo_padre_id.');
  }

  if (tipo === 'externo' && (nivel !== 99 || nodoPadreId !== null)) {
    errores.push('Un organismo de tipo "externo" debe tener nivel_jerarquico = 99 y nodo_padre_id = null.');
  }

  if (nivel === 99 && tipo !== 'externo') {
    errores.push('El nivel_jerarquico 99 está reservado para organismos de tipo "externo".');
  }

  const descripcion =
    body.descripcion === undefined || body.descripcion === null
      ? null
      : String(body.descripcion).trim();

  const activo = body.activo === undefined ? true : Boolean(body.activo);
  const crearRelacionJerarquia = Boolean(body.crear_relacion_jerarquia);
  const fuenteNormativa =
    body.fuente_normativa === undefined || body.fuente_normativa === null || String(body.fuente_normativa).trim() === ''
      ? null
      : String(body.fuente_normativa).trim();

  const urlCheck = parseOptionalHttpUrl(body.fuente_url);
  if (!urlCheck.valid) {
    errores.push('El campo "fuente_url" debe ser una URL válida con protocolo http:// o https://.');
  }

  const fuenteDatos =
    body.fuente_datos === undefined || body.fuente_datos === null || String(body.fuente_datos).trim() === ''
      ? null
      : String(body.fuente_datos).trim();

  if (errores.length > 0) {
    return { errores, data: null };
  }

  return {
    errores: [],
    data: {
      nombre,
      sigla,
      nivel_jerarquico: nivel,
      tipo,
      nodo_padre_id: nodoPadreId,
      descripcion,
      activo,
      crear_relacion_jerarquia: crearRelacionJerarquia,
      fuente_normativa: fuenteNormativa,
      fuente_url: urlCheck.value,
      fuente_datos: fuenteDatos,
    },
  };
}

function validarRelacionPayload(body) {
  const errores = [];
  if (!body || typeof body !== 'object') {
    return { errores: ['El cuerpo de la solicitud debe ser un objeto JSON.'], data: null };
  }

  const origenId = parsePositiveInt(body.origen_id);
  const destinoId = parsePositiveInt(body.destino_id);

  if (origenId === null) {
    errores.push('El campo "origen_id" es obligatorio y debe ser un entero positivo.');
  }
  if (destinoId === null) {
    errores.push('El campo "destino_id" es obligatorio y debe ser un entero positivo.');
  }
  if (origenId !== null && destinoId !== null && origenId === destinoId) {
    errores.push('"origen_id" y "destino_id" no pueden ser iguales.');
  }

  const capa = typeof body.capa === 'string' ? body.capa.trim() : '';
  if (!CAPAS_VALIDAS.includes(capa)) {
    errores.push(`El campo "capa" debe ser uno de: ${CAPAS_VALIDAS.join(', ')}.`);
  }

  const subtipo = typeof body.subtipo === 'string' ? body.subtipo.trim() : '';
  if (!subtipo) {
    errores.push('El campo "subtipo" es obligatorio y no puede estar vacío.');
  }

  const peso =
    body.peso_influencia === undefined || body.peso_influencia === null
      ? 3
      : Number(body.peso_influencia);
  if (!Number.isInteger(peso) || peso < 1 || peso > 5) {
    errores.push('El campo "peso_influencia" debe ser un número entero entre 1 y 5.');
  }

  const descripcion =
    body.descripcion === undefined || body.descripcion === null
      ? null
      : String(body.descripcion).trim();

  const fuenteNormativa =
    typeof body.fuente_normativa === 'string' ? body.fuente_normativa.trim() : '';
  if (!fuenteNormativa) {
    errores.push(
      'El campo "fuente_normativa" es obligatorio (usá "[VERIFICAR NORMATIVA]" si está pendiente de cita exacta).'
    );
  }

  const urlCheck = parseOptionalHttpUrl(body.fuente_url);
  if (!urlCheck.valid) {
    errores.push('El campo "fuente_url" debe ser una URL válida con protocolo http:// o https://.');
  }

  const fuenteDatos =
    body.fuente_datos === undefined || body.fuente_datos === null || String(body.fuente_datos).trim() === ''
      ? null
      : String(body.fuente_datos).trim();

  if (errores.length > 0) {
    return { errores, data: null };
  }

  return {
    errores: [],
    data: {
      origen_id: origenId,
      destino_id: destinoId,
      capa,
      subtipo,
      peso_influencia: peso,
      descripcion,
      fuente_normativa: fuenteNormativa,
      fuente_url: urlCheck.value,
      fuente_datos: fuenteDatos,
    },
  };
}

function validarRelacionPoderPayload(body) {
  const errores = [];
  if (!body || typeof body !== 'object') {
    return { errores: ['El cuerpo de la solicitud debe ser un objeto JSON.'], data: null };
  }

  const origenId = parsePositiveInt(body.origen_id);
  const destinoId = parsePositiveInt(body.destino_id);

  if (origenId === null) {
    errores.push('El campo "origen_id" es obligatorio y debe ser un entero positivo.');
  }
  if (destinoId === null) {
    errores.push('El campo "destino_id" es obligatorio y debe ser un entero positivo.');
  }
  if (origenId !== null && destinoId !== null && origenId === destinoId) {
    errores.push('"origen_id" y "destino_id" no pueden ser iguales.');
  }

  const dimension = typeof body.dimension === 'string' ? body.dimension.trim() : '';
  if (!DIMENSIONES_PODER_VALIDAS.includes(dimension)) {
    errores.push(`El campo "dimension" debe ser uno de: ${DIMENSIONES_PODER_VALIDAS.join(', ')}.`);
  }

  const subtipo = typeof body.subtipo === 'string' ? body.subtipo.trim() : '';
  if (!subtipo) {
    errores.push('El campo "subtipo" es obligatorio y no puede estar vacío.');
  }

  const requiereRatificacion = Boolean(body.requiere_ratificacion);
  const mecanismoConstitucional =
    body.mecanismo_constitucional === undefined || body.mecanismo_constitucional === null || String(body.mecanismo_constitucional).trim() === ''
      ? null
      : String(body.mecanismo_constitucional).trim();

  const peso =
    body.peso_poder === undefined || body.peso_poder === null ? 3 : Number(body.peso_poder);
  if (!Number.isInteger(peso) || peso < 1 || peso > 5) {
    errores.push('El campo "peso_poder" debe ser un número entero entre 1 y 5.');
  }

  const descripcion =
    body.descripcion === undefined || body.descripcion === null
      ? null
      : String(body.descripcion).trim();

  const fuenteNormativa =
    typeof body.fuente_normativa === 'string' ? body.fuente_normativa.trim() : '';
  if (!fuenteNormativa) {
    errores.push(
      'El campo "fuente_normativa" es obligatorio (usá "[VERIFICAR NORMATIVA]" si está pendiente de cita exacta).'
    );
  }

  const urlCheck = parseOptionalHttpUrl(body.fuente_url);
  if (!urlCheck.valid) {
    errores.push('El campo "fuente_url" debe ser una URL válida con protocolo http:// o https://.');
  }

  const fuenteDatos =
    body.fuente_datos === undefined || body.fuente_datos === null || String(body.fuente_datos).trim() === ''
      ? null
      : String(body.fuente_datos).trim();

  if (errores.length > 0) {
    return { errores, data: null };
  }

  return {
    errores: [],
    data: {
      origen_id: origenId,
      destino_id: destinoId,
      dimension,
      subtipo,
      requiere_ratificacion: requiereRatificacion,
      mecanismo_constitucional: mecanismoConstitucional,
      peso_poder: peso,
      descripcion,
      fuente_normativa: fuenteNormativa,
      fuente_url: urlCheck.value,
      fuente_datos: fuenteDatos,
    },
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

/**
 * Crea la aplicación Express con CORS habilitado y repositorio inyectable.
 */
export function createApp({
  repository,
  corsOrigin = process.env.CORS_ORIGIN || '*',
  activeStorage = 'custom',
  readOnly = process.env.READ_ONLY_MODE === 'true',
  adminToken = process.env.ADMIN_API_TOKEN || '',
}) {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: corsOrigin,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(PUBLIC_DIR));

  function requireWriteAccess(req, res, next) {
    if (!readOnly && !adminToken) {
      return next();
    }
    if (adminToken) {
      const header = req.headers.authorization || '';
      const provided = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      const expectedBuf = Buffer.from(adminToken);
      const providedBuf = Buffer.from(provided);
      if (
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(providedBuf, expectedBuf)
      ) {
        return next();
      }
    }
    return res.status(403).json({
      error: 'La instancia pública opera en modo solo lectura.',
    });
  }

  // Ruta limpia dedicada para el Mapa del Poder Real del Estado (totalmente aparte del Radar Forense)
  app.get('/poder', (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'poder.html'));
  });

  // Healthcheck
  app.get('/api/health', async (_req, res, next) => {
    try {
      await repository.ping();
      res.json({
        ok: true,
        service: 'mapa-estado-api',
        storage: activeStorage,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  // 1. Grafo completo (nodos con indicador tiene_hijos + todas las aristas)
  app.get('/api/grafo', async (req, res, next) => {
    try {
      const incluirInactivos = req.query.incluir_inactivos === 'true';
      const { nodos, aristas } = await repository.getGrafo({ incluirInactivos });

      res.json({
        nodos,
        aristas,
        resumen: {
          total_nodos: nodos.length,
          total_aristas: aristas.length,
          capas_disponibles: CAPAS_VALIDAS,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. Subgrafo de drill-down ("mamushka") para un organismo contenedor
  app.get('/api/organismos/:id/subgrafo', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: 'El parámetro :id debe ser un entero positivo.' });
      }

      const subgrafo = await repository.getSubgrafo(id);
      if (!subgrafo) {
        return res.status(404).json({ error: `No se encontró el organismo con id=${id}.` });
      }

      return res.json(subgrafo);
    } catch (err) {
      return next(err);
    }
  });

  // Endpoint auxiliar de linaje recursivo (ancestros + descendientes)
  app.get('/api/organismos/:id/linaje', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: 'El parámetro :id debe ser un entero positivo.' });
      }

      const linaje = await repository.getLinaje(id);
      if (!linaje) {
        return res.status(404).json({ error: `No se encontró el organismo con id=${id}.` });
      }

      return res.json(linaje);
    } catch (err) {
      return next(err);
    }
  });

  // 3a. Alta de nuevo organismo (nodo)
  app.post('/api/organismos', requireWriteAccess, async (req, res, next) => {
    try {
      const { errores, data } = validarOrganismoPayload(req.body);
      if (errores.length > 0) {
        return res.status(400).json({ error: 'Datos inválidos para crear organismo.', detalles: errores });
      }

      const resultado = await repository.createOrganismo(data);
      return res.status(201).json(resultado);
    } catch (err) {
      return next(err);
    }
  });

  // 3b. Alta de nueva relación dirigida (arista)
  app.post('/api/relaciones', requireWriteAccess, async (req, res, next) => {
    try {
      const { errores, data } = validarRelacionPayload(req.body);
      if (errores.length > 0) {
        return res.status(400).json({ error: 'Datos inválidos para crear relación.', detalles: errores });
      }

      const relacion = await repository.createRelacion(data);
      return res.status(201).json({ relacion });
    } catch (err) {
      return next(err);
    }
  });

  // 4. Motor forense completo de auditoría sobre el grafo desde PostgreSQL
  app.get('/api/auditoria/alertas', async (_req, res, next) => {
    try {
      const { nodos, aristas } = await repository.getGrafo({ incluirInactivos: false });
      const reporte = ejecutarMotorForense(nodos, aristas);
      return res.json(reporte);
    } catch (err) {
      return next(err);
    }
  });

  // =========================================================================
  // MÓDULO HERMANO: MAPA DEL PODER REAL DEL ESTADO (comparte tabla organismos)
  // =========================================================================
  app.get('/api/poder/grafo', async (req, res, next) => {
    try {
      const incluirInactivos = req.query.incluir_inactivos === 'true';
      const { nodos, aristas } = await repository.getPoderGrafo({ incluirInactivos });

      res.json({
        nodos,
        aristas,
        resumen: {
          total_nodos: nodos.length,
          total_aristas: aristas.length,
          dimensiones_disponibles: DIMENSIONES_PODER_VALIDAS,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/poder/organismos/:id/subgrafo', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: 'El parámetro :id debe ser un entero positivo.' });
      }

      const subgrafo = await repository.getPoderSubgrafo(id);
      if (!subgrafo) {
        return res.status(404).json({ error: `No se encontró el organismo con id=${id}.` });
      }

      return res.json(subgrafo);
    } catch (err) {
      return next(err);
    }
  });

  app.post('/api/poder/relaciones', requireWriteAccess, async (req, res, next) => {
    try {
      const { errores, data } = validarRelacionPoderPayload(req.body);
      if (errores.length > 0) {
        return res.status(400).json({
          error: 'Datos inválidos para crear relación de poder.',
          detalles: errores,
        });
      }

      const relacion = await repository.createRelacionPoder(data);
      return res.status(201).json({ relacion });
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/poder/analisis', async (_req, res, next) => {
    try {
      const { nodos, aristas } = await repository.getPoderGrafo({ incluirInactivos: false });
      const reporte = ejecutarAnalisisPoder(nodos, aristas);
      return res.json(reporte);
    } catch (err) {
      return next(err);
    }
  });

  // 404 para rutas API inexistentes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint no encontrado.' });
  });

  // Middleware global de errores (mapea códigos SQL de PostgreSQL a HTTP)
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON malformado en el cuerpo de la solicitud.' });
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'La relación ya existe con el mismo origen, destino, capa y subtipo.',
      });
    }
    if (err.code === '23503') {
      return res.status(404).json({
        error: 'Referencia inválida a un organismo inexistente.',
      });
    }
    if (err.code === '23514' || err.code === '22P02') {
      return res.status(400).json({
        error: 'Violación de restricción de integridad en base de datos.',
      });
    }

    console.error('[mapa-estado-api] Error interno:', err);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  });

  return app;
}

export async function initRepository() {
  const storageMode = (process.env.STORAGE_MODE || 'auto').toLowerCase();
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL || process.env.PGHOST);

  if (storageMode === 'memory' || (!hasDatabaseUrl && storageMode !== 'postgres')) {
    return {
      pool: null,
      repository: createMemoryRepositoryFromSeed(),
      activeStorage: 'memory-seed',
    };
  }

  const pool = createPool();
  const pgRepo = createPostgresRepository(pool);
  try {
    await pgRepo.ping();
    return { pool, repository: pgRepo, activeStorage: 'postgres' };
  } catch (err) {
    if (storageMode === 'postgres') {
      await pool.end().catch(() => {});
      throw err;
    }
    console.warn(
      `[mapa-estado-api] PostgreSQL no disponible (${err.code || err.message}). ` +
        'Iniciando en modo sandbox en memoria cargado desde seed.sql.'
    );
    await pool.end().catch(() => {});
    return {
      pool: null,
      repository: createMemoryRepositoryFromSeed(),
      activeStorage: 'memory-seed',
    };
  }
}

// Arranque directo si se ejecuta `node server.js`
const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

let defaultApp = null;

if (isDirectExecution) {
  const port = Number(process.env.PORT || 3001);
  let pool = null;
  let repository = null;
  let activeStorage = 'memory-seed';

  try {
    ({ pool, repository, activeStorage } = await initRepository());
  } catch (err) {
    console.error('[mapa-estado-api] No se pudo conectar a PostgreSQL:', err.message);
    process.exit(1);
  }

  const app = createApp({ repository, activeStorage });

  const server = app.listen(port, () => {
    console.log(
      `[mapa-estado-api] Servidor escuchando en http://localhost:${port} (storage: ${activeStorage})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`[mapa-estado-api] Señal ${signal} recibida. Cerrando conexiones...`);
    server.close(async () => {
      if (pool) await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
} else if (process.env.VERCEL) {
  const { repository, activeStorage } = await initRepository();
  defaultApp = createApp({ repository, activeStorage });
}

export default defaultApp;
