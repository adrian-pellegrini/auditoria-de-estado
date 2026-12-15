# Reporte de Auditoría Final — Mapa Multicapa del Estado Argentino (`src/mapa-estado/`)

**Fecha:** 2026-12-14
**Alcance:** Revisión integral de Fase 1 (PostgreSQL + API Express + Motor Forense) y Fase 2 (Frontend Cytoscape.js), ejecutada por comitiva autónoma de 6 agentes (incluyendo Agente 6: Auditor de Fuentes, Respaldo Normativo y Trazabilidad).

---

## 1. Estado General y Estado de Verificación PostgreSQL 16 (Docker)

- **Estado general del proyecto:** **`LISTO PARA USAR (CON VERIFICACIÓN DOCKER PENDIENTE EN ENTORNO CON DOCKER)`**
- **Prueba contra PostgreSQL 16 vía Docker:** **NO ejecutada en vivo en este equipo** porque ni `docker` ni `psql` están instalados en el host actual (`DOCKER_NOT_INSTALLED`).
- **Compensación ejecutada (Agente 4):** Se incorporó un parser y validador SQL estricto dentro de [`tests/mapa-estado.test.mjs`](../../tests/mapa-estado.test.mjs) que extrae **cada `INSERT` real** de `seed.sql` (64 nodos y 163 aristas) y valida automáticamente el 100% de las restricciones definidas en `schema.sql`:
  - `CHECK` de `nivel_jerarquico IN (0, 1, 2, 3, 4, 5, 6, 99)` y `tipo` ampliado (`centralizado`, `descentralizado`, `desconcentrado`, `autarquico`, `fondo_fiduciario`, `organo_control`, `fuente_recursos`, `externo`).
  - `CHECK` estructurales (`nodo_padre_id <> id`, nivel 0 sin padre, `tipo = 'externo' ⇔ nivel = 99 ∧ nodo_padre_id IS NULL`).
  - Integridad referencial `FK` (0 nodos huérfanos en `nodo_padre_id`, 0 aristas con `origen_id` o `destino_id` inexistente).
  - Restricción `origen_id <> destino_id` (0 auto-bucles) y unicidad `UNIQUE (origen_id, destino_id, capa, subtipo)` (0 duplicados).
  - Simulación del trigger `fn_evitar_ciclo_jerarquico()` (0 ciclos en `nodo_padre_id`).
- **Acción recomendada al pasar a una máquina con Docker:** ejecutar `cd src/mapa-estado && docker compose up -d && npm start` y verificar `GET /api/health`, `GET /api/grafo`, `GET /api/organismos/4/subgrafo` y `GET /api/auditoria/alertas`.

---

## 2. Inventario Cuantitativo del Mapa Institucional (`seed.sql`)

### Organismos por Nivel Jerárquico (Total: **64 nodos**)

| Nivel | Descripción | Cantidad | Ejemplos clave |
| :---: | :--- | :---: | :--- |
| **0** | Estado Nacional | **1** | `ENA` |
| **1** | Poderes Constitucionales y Ministerio Público | **4** | `PEN`, `PLN`, `PJN`, `MPN` |
| **2** | Presidencia, JGM, Ministerios Nacionales y Control 1er nivel | **12** | `PRES`, `JGM`, `MECON`, `MCH`, `MSG`, `MDEF`, `MJUS`, `MSAL`, `MRECIC`, `MDTE`, `SIGEN`, `AGN` |
| **3** | Secretarías, Entes Autárquicos/Descentralizados/Desconcentrados y Fuentes | **29** | `BCRA`, `ARCA`, `ANSES`, `PAMI`, `CNV`, `UIF`, `ENRE`, `ENARGAS`, `IGJ`, `BNA`, `BICE`, `OA`, `CMN`, `MPF`, `SEC-HAC`, `TESORO`, `APORTES-SS`, `TASAS-REG`, `REC-TRIB` |
| **4** | Subsecretarías Críticas y Unidades de Auditoría Interna (UAI) | **7** | `SUB-PRES`, `SUB-FIN`, `UAI-MECON`, `UAI-MCH`, `UAI-MSAL`, `UAI-MJUS`, `UAI-MSG` |
| **5** | Fondos Fiduciarios y Programas Especiales | **4** | `FFFIR`, `FGS`, `FODER`, `PROCREAR` |
| **6** | Unidades Ejecutoras *(habilitado en `schema.sql` y API)* | **0** | Soportado y verificado por test HTTP (`POST /api/organismos` con nivel 6) |
| **99** | Organismos Internacionales / Externos | **7** | `BIS`, `FMI`, `BID`, `BM`, `GAFI`, `IOSCO`, `CAF` |

**Distribución por tipo:** `centralizado` (27), `autarquico` (9), `organo_control` (8), `externo` (7), `fondo_fiduciario` (4), `fuente_recursos` (4), `descentralizado` (3), `desconcentrado` (2).

### Relaciones Dirigidas por Capa (Total: **163 aristas**)

| Capa | Cantidad | Cobertura principal |
| :--- | :---: | :--- |
| `jerarquia` | **52** | Dependencia orgánica, autarquía institucional, tutela administrativa y tutela fiduciaria. |
| `fondos` | **50** | Presupuesto del Tesoro, aportes de seguridad social, tasas de fiscalización, recaudación propia (vía nodos `fuente_recursos` sin auto-bucles), asignaciones fiduciarias y crédito multilateral. |
| `control` | **47** | Auditoría externa independiente (`AGN`), control interno (`SIGEN`, 5 `UAI` ministeriales, `OA`), disciplina judicial (`CMN`) y prevención de lavado (`UIF`). |
| `influencia_externa` | **14** | Vínculos normativos, técnicos y financieros de `BIS`, `FMI`, `BID`, `BM`, `GAFI`, `IOSCO` y `CAF`, más gravitación ejecutiva `MECON → BCRA`. |

---

## 3. Alertas Forenses Detectadas (Total: **36 alertas** — 28 críticas, 8 altas, 0 medias)

### Regla 1 — `BUCLE_CAPTURA_AUDITORIA`: **8 alertas** (8 críticas)
1. **Doble captura directa ministerial:** `UAI-MECON (8)` audita a `MECON (4)` (arista `#20`), mientras `MECON` controla su jerarquía (`#8`) y presupuesto (`#13`).
2. **Captura indirecta multi-salto (3 nodos):** `OA (44)` ejerce control sobre `PEN (2)` (`#127`), pero existe cadena inversa `PEN (2) → MJUS (21) → OA (44)` tanto en jerarquía (`#45`, `#63`) como en fondos (`#94`, `#109`).
3. **Captura estructural de control interno del Ejecutivo y Judicial:** `SIGEN (9)` audita a `PEN (2)` (`#23`, `#5`, `#14`) y `CMN (29)` controla a `PJN (14)` (`#129`, `#38`, `#111`), además de las 4 UAI ministeriales expandidas (`UAI-MCH`, `UAI-MSAL`, `UAI-MJUS`, `UAI-MSG`).

### Regla 2 — `TRIANGULACION_OPACIDAD_FONDOS`: **13 alertas** (12 críticas, 1 alta)
1. **Desvío extrapresupuestario a fondo fiduciario (`FFFIR`):** `SEC-HAC (5) → FFFIR (7)` (`#16`, `#10`), bajando el control externo independiente de `1` (AGN) a `0`.
2. **Desvío energético a fondo fiduciario (`FODER`):** `SEC-ENE (34) → FODER (58)` (`#103`, `#76`), bajando el control externo independiente de `1` a `0`.
3. **Capitalización y fideicomisos en banca de desarrollo (`BICE`) y vivienda (`PROCREAR`):** `MECON (4) → BICE (40)` (`#100`, `#58`) y `SEC-FIN (33) → PROCREAR (59)` (`#102`, `#77`). *(Por contraste, `ANSES → FGS` no dispara falso positivo porque ambos tienen control externo de `AGN`.)*

### Regla 3 — `PUNTO_CIEGO_CONTROL`: **15 alertas** (8 críticas, 7 altas)
1. **Punto ciego absoluto en fondos fiduciarios (control total = 0):** `FFFIR (7)`, `FODER (58)` y `PROCREAR (59)` reciben asignaciones fiduciarias sin ninguna arista entrante de control.
2. **Punto ciego absoluto en entes con fondos propios/multilaterales (control total = 0):** `BICE (40)` (fondos de `MECON` y `BID`, aristas `#100` y `#115`) e `IGJ (46)` (tasas registrales `#88`).
3. **Punto ciego por control exclusivamente interno (severidad `alta`):** `SUB-PRES (6)` (solo controlada por `UAI-MECON`, misma rama), `OA (44)` y las 5 `UAI-*` (solo supervisadas internamente por `SIGEN`). *(También se detecta la paradoja constitucional real de `PLN (3)` y `AGN (10)`, que no poseen un auditor externo fuera de su propia rama legislativa.)*

---

## 4. Correcciones Automáticas Aplicadas por la Comitiva

1. **Restricciones SQL y escalabilidad de niveles (Agente 4 — `schema.sql`, `db.js`, `server.js`, `public/index.html`, `public/app.js`):**
   - Se amplió `nivel_jerarquico` de `(0, 1, 2, 3, 99)` a **`(0, 1, 2, 3, 4, 5, 6, 99)`**, separando Poderes (nivel 1) de Ministerios/JGM/Presidencia (nivel 2), Secretarías/Entes (nivel 3), Subsecretarías/UAI (nivel 4), Fondos (nivel 5) y Unidades Ejecutoras (nivel 6).
   - Se agregó la restricción `chk_organismos_nivel_externo_tipo` (`nivel_jerarquico <> 99 OR tipo = 'externo'`) en SQL, validación API (`server.js`) y sincronización bidireccional en el modal del frontend (`app.js`).
   - Se amplió `tipo` con **`desconcentrado`** y **`fuente_recursos`**, añadiendo estilos Cytoscape diferenciados en `app.js` (`shape: 'barrel'` para fuentes de recursos y borde discontinuo para desconcentrados) para que ningún nodo quede sin estilo.
2. **Autarquía financiera sin auto-bucles (Agente 4 — `seed.sql` y `auditEngine.js`):**
   - Se modelaron 4 nodos explícitos de tipo `fuente_recursos` (`TESORO`, `APORTES-SS`, `TASAS-REG`, `REC-TRIB`) que alimentan a `PEN`, `PLN`, `PJN`, `MPN`, `ARCA`, `ANSES`, `PAMI`, `CNV`, `ENRE`, `ENARGAS` e `IGJ` respetando `origen_id <> destino_id`.
   - Se excluyó `tipo === 'fuente_recursos'` de la Regla 3 en `auditEngine.js` para evitar falsos positivos sobre cuentas recaudadoras.
3. **Eliminación de falsos positivos en Regla 2 por asimetría de control (Agente 2 — `seed.sql`):**
   - Durante la inspección del grafo expandido, una arista asimétrica inicial `MPF → PEN` elevaba `gradoControlExterno(PEN)` a `2` frente a `1` en los 10 ministerios/organismos de nivel 2, generando 11 alertas `media` espurias (`PEN → MECON`, `PEN → MCH`, etc.). Se corrigió modelando explícitamente el control externo de `AGN` sobre `CMN` (`#153`) y `MPF` (`#163`), dejando las 36 alertas con 0 ruido.
4. **Sincronización de Vista Macro y cámara forense (Agente 3 — `public/app.js`):**
   - Se actualizó `selectMacroNodes()` para la jerarquía 0..6 + 99: despliega exactamente los 24 nodos macro (3 Poderes + Ministerio Público + Presidencia/JGM + 8 Ministerios + `SIGEN` + `AGN` + `BCRA` + 7 Organismos Internacionales), dejando Secretarías, Entes, UAI, Fondos y Fuentes listos para drill-down y nodos de borde.
   - Se corrigió una condición de carrera en `focusAlert()`: `runLayout()` ahora devuelve una `Promise` sincronizada con el evento `layoutstop` de Cytoscape antes de animar `cy.animate({ fit })`, asegurando que la cámara siempre centre el conflicto al abrir un nivel anidado.
5. **Verificación de calidad UI y arquitectura (Agente 5):**
   - `impeccable detect src/mapa-estado/public`: **0 anti-patrones, 0 advisories**.
   - `node scripts/audit_system.mjs`: **4/4 bloques `[PASS]`**.
   - `node --test tests/mapa-estado.test.mjs tests/propuestas.test.mjs`: **20/20 tests `[PASS]`** en 3 corridas consecutivas sin flakiness.

---

## 5. Auditoría de Fuentes y Respaldo Legal (Agente 6)

### 5.1 Trazabilidad implementada en Base de Datos, API y Frontend
- **`schema.sql`:** Se incorporaron `fuente_url` (`TEXT`, validado por `CHECK (fuente_url IS NULL OR fuente_url ~* '^https?://')`) y `fuente_datos` (`TEXT`) en **`organismos`** y **`relaciones`** (y en la vista `v_organismos_grafo`). Además, `relaciones.fuente_normativa` pasó a `NOT NULL CHECK (length(trim(fuente_normativa)) > 0)` para garantizar tolerancia cero a aristas sin respaldo documental.
- **`db.js`, `server.js` y `auditEngine.js`:** Los endpoints `GET /api/grafo`, `GET /api/organismos/:id/subgrafo`, `POST /api/organismos`, `POST /api/relaciones` y `GET /api/auditoria/alertas` devuelven y validan `fuente_normativa`, `fuente_url` (rechazando protocolos inseguros como `javascript:`) y `fuente_datos`. Cada alerta forense incluye además el arreglo `fuentes_normativas` con la cita y enlace de cada arista involucrada.
- **Frontend (`public/index.html`, `public/styles.css`, `public/app.js`):** El inspector de nodos, el inspector de relaciones y el panel de detalle de cada alerta forense muestran visiblemente la `fuente_normativa`, el origen `fuente_datos`, un indicador `VERIFICAR NORMATIVA` cuando corresponde y un enlace oficial clicable (`target="_blank" rel="noopener noreferrer"`) sanitizado por `sanitizeHttpUrl()`. El modal de alta también soporta carga de `fuente_normativa`, `fuente_datos` y `fuente_url`.

### 5.2 Cobertura cuantitativa del respaldo normativo en `seed.sql`

| Dimensión | Total | Verificadas con respaldo oficial | Pendientes (`[VERIFICAR NORMATIVA]`) | Vacías / `NULL` / genéricas |
| :--- | :---: | :---: | :---: | :---: |
| **Relaciones (aristas)** | **163** | **136 (83.4%)** — todas con `fuente_url` oficial | **27 (16.6%)** — `fuente_url = NULL` | **0 (0.0%)** |
| **Organismos (nodos)** | **64** | **57 (89.1%)** — todos con `fuente_url` oficial | **7 (10.9%)** — `fuente_url = NULL` | **0 (0.0%)** |

### 5.3 Principales fuentes oficiales y normativas verificadas (InfoLEG / Boletín Oficial)
- **Constitución de la Nación Argentina (1853/1994):** Arts. 1, 4, 44, 75, 85, 87, 99, 100, 108, 114 y 120 — `https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm`
- **Ley 24.156 (Administración Financiera y Sistemas de Control — SIGEN, UAI, AGN, Presupuesto):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm`
- **Ley 24.144 (Carta Orgánica del BCRA):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm`
- **Ley 22.520 (Ley de Ministerios, t.o. Decreto 438/1992 y Decreto 8/2023):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/45000-49999/48853/norma.htm`
- **Decreto 50/2019 (Organigrama de Aplicación de la APN):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/330000-334999/332679/norma.htm`
- **Decreto 585/2024 (Creación del Ministerio de Desregulación y Transformación del Estado):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/400000-404999/401752/norma.htm`
- **Decreto 953/2024 (Disolución de AFIP y creación de ARCA):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/405000-409999/405666/norma.htm`
- **Decreto 1018/2024 (Disolución de PRO.CRE.AR bajo Ley 27.742):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/405000-409999/406268/norma.htm`
- **Ley 24.855 (Creación FFFIR, disolución formal posterior por Decreto 463/2025):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/40000-44999/43884/texact.htm`
- **Ley 25.246 y Ley 27.739 (UIF / Reforma ALA-CFT y estándares GAFI, junto a Decreto 891/2024):** `https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/62977/texact.htm` y `https://servicios.infoleg.gob.ar/infolegInternet/anexos/395000-399999/398188/norma.htm`
- **Leyes orgánicas de entes reguladores, previsionales, judiciales y bancarios:** Ley 26.831 (CNV), Ley 24.065 (ENRE), Ley 24.076 (ENARGAS), Ley 21.799 (BNA), Ley 22.315 (IGJ), Ley 19.032 (PAMI), Ley 24.241 y Ley 26.425 (ANSES/FGS), Ley 27.191 (FODER), Ley 25.233 (OA), Ley 23.853 (Autarquía Judicial), Ley 24.937 (CMN) y Ley 27.148 (MPF).
- **Portales públicos complementarios:** Presupuesto Abierto (`https://www.presupuestoabierto.gob.ar/`), InfoLEG (`https://www.infoleg.gob.ar/`) y portales institucionales de BIS, FMI, BID, Banco Mundial, GAFI, IOSCO y CAF.

### 5.4 Tabla exacta de relaciones marcadas como `[VERIFICAR NORMATIVA]` (27 aristas)

Estas 27 relaciones (todas con `fuente_url = NULL` para no inventar enlaces ni números de decreto/contrato) requieren verificación documental manual:

| ID Arista | Origen → Destino | Capa | Origen (`fuente_datos`) | Texto en `seed.sql` |
| :---: | :--- | :--- | :--- | :--- |
| `#18` | `MECON → BCRA` | `fondos` | InfoLEG / BCRA | `Ley 24.144 y decretos de emisión de Letras del Tesoro [VERIFICAR NORMATIVA]` |
| `#19` | `FMI → MECON` | `fondos` | FMI / Secretaría de Finanzas | `Acuerdo de Facilidades Extendidas (EFF) Argentina–FMI [VERIFICAR NORMATIVA]` |
| `#33` | `FMI → BCRA` | `influencia_externa` | FMI / BCRA | `Memorando Técnico de Entendimiento Argentina–FMI [VERIFICAR NORMATIVA]` |
| `#34` | `FMI → MECON` | `influencia_externa` | FMI / MECON | `Memorando de Políticas Económicas y Financieras Argentina–FMI [VERIFICAR NORMATIVA]` |
| `#49` | `PRES → SGP` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#50` | `JGM → SICT` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#52` | `MECON → SEC-ENE` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#63` | `MJUS → OA` | `jerarquia` | InfoLEG / Mapa del Estado | `Ley 25.233, Art. 13; Decreto 54/2019 (reubicación ministerial vigente: [VERIFICAR NORMATIVA])` |
| `#67` | `MSAL → PAMI` | `jerarquia` | InfoLEG / Ley 19.032 | `Ley 19.032 (vinculación ministerial vigente: [VERIFICAR NORMATIVA])` |
| `#69` | `MSG → SEC-SEG` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#71` | `MDEF → SEC-EAM` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#72` | `MRECIC → SEC-REI` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 50/2019 y modificatorios [VERIFICAR NORMATIVA]` |
| `#73` | `MDTE → SEC-TEFP` | `jerarquia` | Mapa del Estado / Decreto estructural | `Decreto 585/2024 y organigrama derivado [VERIFICAR NORMATIVA]` |
| `#82` | `REC-TRIB → ARCA` | `fondos` | Boletín Oficial / Presupuesto Abierto | `Decreto 1399/2001 y Decreto 953/2024 [VERIFICAR NORMATIVA]` |
| `#88` | `TASAS-REG → IGJ` | `fondos` | InfoLEG / Presupuesto Abierto | `Ley 22.315; régimen de tasas registrales [VERIFICAR NORMATIVA]` |
| `#100` | `MECON → BICE` | `fondos` | Presupuesto Abierto / MECON | `Convenios de administración fiduciaria MECON–BICE [VERIFICAR NORMATIVA]` |
| `#114` | `BID → MECON` | `fondos` | BID / Secretaría de Finanzas | `Contratos de Préstamo BID–República Argentina [VERIFICAR NORMATIVA]` |
| `#115` | `BID → BICE` | `fondos` | BID / BICE | `Convenios de préstamo BID–BICE [VERIFICAR NORMATIVA]` |
| `#116` | `BM → MECON` | `fondos` | Banco Mundial / Secretaría de Finanzas | `Convenios de Préstamo BIRF–República Argentina [VERIFICAR NORMATIVA]` |
| `#117` | `BM → MCH` | `fondos` | Banco Mundial / Presupuesto Abierto | `Convenios BIRF de protección social [VERIFICAR NORMATIVA]` |
| `#118` | `CAF → MECON` | `fondos` | CAF / Secretaría de Finanzas | `Contratos de Préstamo CAF–República Argentina [VERIFICAR NORMATIVA]` |
| `#150` | `AGN → PAMI` | `control` | InfoLEG / AGN | `Ley 24.156, Art. 120 (alcance sobre ente público no estatal: [VERIFICAR NORMATIVA])` |
| `#154` | `BID → MECON` | `influencia_externa` | BID / MECON | `Estrategia de País BID–Argentina [VERIFICAR NORMATIVA]` |
| `#155` | `BID → FFFIR` | `influencia_externa` | BID / FFFIR | `Convenios de financiamiento provincial BID–FFFIR [VERIFICAR NORMATIVA]` |
| `#156` | `BM → MCH` | `influencia_externa` | Banco Mundial / MCH | `Marco de Alianza con el País del Banco Mundial [VERIFICAR NORMATIVA]` |
| `#157` | `BM → MSAL` | `influencia_externa` | Banco Mundial / MSAL | `Convenios de préstamo sanitario BIRF–MSAL [VERIFICAR NORMATIVA]` |
| `#162` | `CAF → SEC-FIN` | `influencia_externa` | CAF / Secretaría de Finanzas | `Convenios de Préstamo CAF–Secretaría de Finanzas [VERIFICAR NORMATIVA]` |

*(Asimismo, 7 organismos de nivel 3 — `SGP`, `SICT`, `SEC-ENE`, `SEC-SEG`, `SEC-EAM`, `SEC-REI`, `SEC-TEFP` — mantienen `[VERIFICAR NORMATIVA]` a la espera del número exacto de decreto modificatorio vigente del organigrama `Decreto 50/2019`.)*
