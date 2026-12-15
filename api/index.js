import 'dotenv/config';
import { createPool, createPostgresRepository } from '../db.js';
import { createMemoryRepositoryFromSeed } from '../memoryRepository.js';
import { createApp } from '../server.js';

async function initRepository() {
  const storageMode = (process.env.STORAGE_MODE || 'auto').toLowerCase();
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL || process.env.PGHOST);

  if (storageMode === 'memory' || (!hasDatabaseUrl && storageMode !== 'postgres')) {
    return createMemoryRepositoryFromSeed();
  }

  const pool = createPool();
  const pgRepo = createPostgresRepository(pool);
  try {
    await pgRepo.ping();
    return pgRepo;
  } catch (err) {
    if (storageMode === 'postgres') {
      throw err;
    }
    console.warn(
      `[mapa-estado-api] PostgreSQL no disponible (${err.code || err.message}). ` +
        'Usando repositorio en memoria desde seeds SQL.'
    );
    await pool.end().catch(() => {});
    return createMemoryRepositoryFromSeed();
  }
}

const repository = await initRepository();
const app = createApp({ repository });

export default app;
