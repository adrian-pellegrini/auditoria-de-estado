# Auditoría de Estado — Mapa Multicapa del Estado Argentino

Aplicación web + API REST + esquema PostgreSQL para explorar y auditar la estructura institucional, flujos de fondos (incluyendo fondos fiduciarios y transferencias discrecionales), controles y mapa de poder real del Estado Argentino.

## Módulos incluidos

- **Radar Forense (`/`):** Grafo multicapa en D3.js v7 con navegación jerárquica ("mamushka"), filtros por capa (`jerarquia`, `fondos`, `fondos_discrecionales`, `control`, `influencia_externa`), motor forense de alertas y trazabilidad normativa (InfoLEG / Boletín Oficial).
- **Mapa del Poder Real (`/poder`):** Vista independiente sobre la misma tabla canónica `organismos`, analizando 5 dimensiones (`normativa`, `designacion_remocion`, `contrapeso_veto`, `coercion_fiscal`, `influencia_externa`) y su índice de poder real.
- **Base de datos PostgreSQL 16:** Esquema canónico (`schema.sql`) y datasets públicos reproducibles (`seed.sql`, `seed_federal.sql`, `seed_poder.sql`), listos para levantar con `docker-compose.yml`. También cuenta con fallback automático en memoria cuando PostgreSQL no está disponible.

## Estructura del repositorio

```text
.
├── docker-compose.yml          # PostgreSQL 16 con carga automática de schema y seeds
├── schema.sql                  # Esquema relacional, restricciones y anti-ciclos
├── seed.sql                    # Dataset nacional y fondos fiduciarios
├── seed_federal.sql            # 23 provincias, CABA, organismos provinciales y 60 municipios
├── seed_poder.sql              # Relaciones constitucionales y fácticas del Poder Real
├── server.js                   # API REST Express y servidor de archivos estáticos
├── db.js                       # Acceso a PostgreSQL y validaciones
├── memoryRepository.js         # Repositorio en memoria (fallback desde los seeds SQL)
├── auditEngine.js              # Motor forense de alertas
├── powerEngine.js              # Motor analítico de poder real
├── public/                     # Frontend (Radar Forense + Mapa de Poder Real)
├── tests/mapa-estado.test.mjs  # Suite de pruebas SQL, motor forense, poder y API HTTP
├── REPORTE_AUDITORIA_FINAL.md  # Informe de auditoría de datos y fuentes normativas
└── .env.example                # Variables de entorno de ejemplo
```

## Requisitos

- Node.js 20+
- Docker y Docker Compose *(opcional: la aplicación puede iniciar en modo memoria si PostgreSQL no está corriendo)*

## Puesta en marcha local

1. Instalar dependencias:

```bash
npm install
```

2. *(Opcional)* Copiar `.env.example` a `.env` si necesitás personalizar puerto o conexión:

```bash
cp .env.example .env
```

3. *(Opcional)* Levantar PostgreSQL 16 con el esquema y los seeds cargados automáticamente:

```bash
docker compose up -d
```

4. Iniciar el servidor:

```bash
npm start
```

- Radar Forense: `http://localhost:3001/`
- Mapa del Poder Real: `http://localhost:3001/poder`

## Pruebas

```bash
npm test
```
