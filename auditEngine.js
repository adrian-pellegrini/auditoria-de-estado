/**
 * MOTOR FORENSE DE DETECCIÓN DE RIESGOS DE CONTROL — ESTADO ARGENTINO
 *
 * Analiza el dígrafo multicapa (jerarquia, fondos, control, influencia_externa)
 * cargado desde PostgreSQL y ejecuta tres reglas formales de teoría de grafos:
 *   1. BUCLE_CAPTURA_AUDITORIA (Autoauditoría / captura jerárquica o financiera)
 *   2. TRIANGULACION_OPACIDAD_FONDOS (Desvío interno con pérdida de control externo)
 *   3. PUNTO_CIEGO_CONTROL (Recepción de fondos sin control externo independiente)
 */

export const REGLAS_FORENSES = Object.freeze({
  BUCLE_CAPTURA_AUDITORIA: 'BUCLE_CAPTURA_AUDITORIA',
  TRIANGULACION_OPACIDAD_FONDOS: 'TRIANGULACION_OPACIDAD_FONDOS',
  PUNTO_CIEGO_CONTROL: 'PUNTO_CIEGO_CONTROL',
});

const ORDEN_SEVERIDAD = Object.freeze({
  critica: 0,
  alta: 1,
  media: 2,
  baja: 3,
});

function etiquetaNodo(nodo) {
  if (!nodo) return 'Organismo desconocido';
  return nodo.sigla ? `${nodo.sigla} (${nodo.nombre})` : nodo.nombre;
}

function etiquetaCorta(nodo) {
  if (!nodo) return '?';
  return nodo.sigla || nodo.nombre;
}

function uniqueNumbers(values) {
  return Array.from(new Set(values.filter((v) => Number.isInteger(v))));
}

/**
 * Construye una lista de adyacencia dirigida filtrada por capas.
 * Cada entrada almacena { destino, edgeId, capa, subtipo, peso }.
 */
function construirAdyacencia(aristas, capasPermitidas, enlacesImplicitos = []) {
  const adj = new Map();
  const paresExplicitos = new Set();

  const agregar = (origen, item) => {
    if (!adj.has(origen)) adj.set(origen, []);
    adj.get(origen).push(item);
  };

  for (const r of aristas) {
    if (!capasPermitidas.has(r.capa)) continue;
    paresExplicitos.add(`${r.origen_id}->${r.destino_id}:${r.capa}`);
    agregar(r.origen_id, {
      destino: r.destino_id,
      edgeId: r.id,
      capa: r.capa,
      subtipo: r.subtipo,
      peso: r.peso_influencia,
    });
  }

  for (const imp of enlacesImplicitos) {
    if (!capasPermitidas.has(imp.capa)) continue;
    const clave = `${imp.origen_id}->${imp.destino_id}:${imp.capa}`;
    if (!paresExplicitos.has(clave)) {
      agregar(imp.origen_id, {
        destino: imp.destino_id,
        edgeId: null,
        capa: imp.capa,
        subtipo: 'nodo_padre_id',
        peso: 4,
      });
    }
  }

  return adj;
}

/**
 * Búsqueda en anchura (BFS) del camino dirigido más corto entre origenId y destinoId.
 * Devuelve { nodos: number[], aristas: number[], pasos: Array<{origen, destino, capa, edgeId}> } o null.
 */
function encontrarCaminoMasCorto(adj, origenId, destinoId) {
  if (origenId === destinoId) return null;

  const visitados = new Set([origenId]);
  const padre = new Map();
  const cola = [origenId];
  let idx = 0;

  while (idx < cola.length) {
    const actual = cola[idx++];
    const vecinos = adj.get(actual) || [];

    for (const paso of vecinos) {
      if (visitados.has(paso.destino)) continue;
      visitados.add(paso.destino);
      padre.set(paso.destino, { prev: actual, paso });

      if (paso.destino === destinoId) {
        const nodos = [destinoId];
        const aristas = [];
        const pasos = [];
        let cursor = destinoId;

        while (cursor !== origenId) {
          const info = padre.get(cursor);
          pasos.push({
            origen: info.prev,
            destino: cursor,
            capa: info.paso.capa,
            edgeId: info.paso.edgeId,
          });
          if (info.paso.edgeId !== null) {
            aristas.push(info.paso.edgeId);
          }
          nodos.push(info.prev);
          cursor = info.prev;
        }

        nodos.reverse();
        aristas.reverse();
        pasos.reverse();
        return { nodos, aristas, pasos };
      }

      cola.push(paso.destino);
    }
  }

  return null;
}

/**
 * Calcula todos los nodos alcanzables estrictamente desde origenId (sin incluirse a sí mismo).
 */
function calcularAlcanzables(adj, origenId) {
  const visitados = new Set();
  const cola = [origenId];
  let idx = 0;

  while (idx < cola.length) {
    const actual = cola[idx++];
    const vecinos = adj.get(actual) || [];
    for (const paso of vecinos) {
      if (paso.destino === origenId || visitados.has(paso.destino)) continue;
      visitados.add(paso.destino);
      cola.push(paso.destino);
    }
  }

  return visitados;
}

/**
 * Determina la rama institucional raíz de un organismo subiendo por `nodo_padre_id`
 * sin ascender al nodo paraguas Estado Nacional (nivel_jerarquico === 0).
 *
 * Ejemplo en el Estado Argentino:
 * - PEN, MECON, SEC-HAC, SUB-PRES, FFFIR, UAI-MECON, SIGEN -> ramaRaiz = PEN (2)
 * - PLN, AGN -> ramaRaiz = PLN (3)
 * - BCRA (autárquico bajo Estado Nacional) -> ramaRaiz = BCRA (11)
 * - BIS, FMI (externos, nivel 99) -> ramaRaiz = su propio ID
 */
function resolverRamaInstitucional(nodoId, mapaNodos) {
  const visitados = new Set();
  let actual = mapaNodos.get(nodoId);
  if (!actual) return nodoId;

  while (actual && actual.nodo_padre_id !== null && !visitados.has(actual.id)) {
    visitados.add(actual.id);
    const padre = mapaNodos.get(actual.nodo_padre_id);
    // Detenerse en contenedores paraguas constitucionales (Estado Nacional nivel 0
    // o jurisdicciones federales/provinciales que alojan poderes autónomos distintos).
    if (!padre || padre.nivel_jerarquico === 0 || padre.tipo === 'jurisdiccion_provincial') {
      break;
    }
    actual = padre;
  }

  return actual ? actual.id : nodoId;
}

function formatearCadenaNodos(caminoIds, mapaNodos) {
  return caminoIds.map((id) => etiquetaCorta(mapaNodos.get(id))).join(' → ');
}

/**
 * Ejecuta el motor forense completo sobre el dígrafo en memoria.
 *
 * @param {Array<object>} nodos - Lista de organismos activos del grafo
 * @param {Array<object>} aristas - Lista de relaciones dirigidas
 * @returns {{ generado_en: string, resumen: object, alertas: Array<object> }}
 */
export function ejecutarMotorForense(nodos, aristas) {
  const nodosActivos = nodos.filter((n) => n.activo !== false);
  const mapaNodos = new Map(nodosActivos.map((n) => [Number(n.id), {
    ...n,
    id: Number(n.id),
    nivel_jerarquico: Number(n.nivel_jerarquico),
    nodo_padre_id: n.nodo_padre_id === null || n.nodo_padre_id === undefined
      ? null
      : Number(n.nodo_padre_id),
  }]));

  const aristasActivas = aristas
    .map((r) => ({
      ...r,
      id: Number(r.id),
      origen_id: Number(r.origen_id),
      destino_id: Number(r.destino_id),
      peso_influencia: Number(r.peso_influencia ?? 3),
    }))
    .filter((r) => mapaNodos.has(r.origen_id) && mapaNodos.has(r.destino_id));

  // Enlaces jerárquicos implícitos derivados de nodo_padre_id (cubre altas sin arista explícita)
  const enlacesJerarquiaImplicitos = [];
  for (const nodo of mapaNodos.values()) {
    if (nodo.nodo_padre_id !== null && mapaNodos.has(nodo.nodo_padre_id)) {
      enlacesJerarquiaImplicitos.push({
        origen_id: nodo.nodo_padre_id,
        destino_id: nodo.id,
        capa: 'jerarquia',
      });
    }
  }

  const CAPAS_FINANCIERAS = new Set(['fondos', 'fondos_discrecionales']);

  const adjJerarquia = construirAdyacencia(
    aristasActivas,
    new Set(['jerarquia']),
    enlacesJerarquiaImplicitos
  );
  const adjFondos = construirAdyacencia(aristasActivas, CAPAS_FINANCIERAS);
  const adjDependencia = construirAdyacencia(
    aristasActivas,
    new Set(['jerarquia', 'fondos', 'fondos_discrecionales']),
    enlacesJerarquiaImplicitos
  );

  // Precomputar ramas institucionales y descendientes jerárquicos
  const ramaPorNodo = new Map();
  const descendientesPorNodo = new Map();
  for (const id of mapaNodos.keys()) {
    ramaPorNodo.set(id, resolverRamaInstitucional(id, mapaNodos));
    descendientesPorNodo.set(id, calcularAlcanzables(adjJerarquia, id));
  }

  // Precomputar alcanzabilidad en dependencia (jerarquía + fondos) para evaluar captura
  const dependientesPorNodo = new Map();
  for (const id of mapaNodos.keys()) {
    dependientesPorNodo.set(id, calcularAlcanzables(adjDependencia, id));
  }

  /**
   * Determina si una arista de control `auditorId -> auditadoId` constituye
   * control externo independiente:
   *  1. El auditor pertenece a una rama institucional distinta al auditado.
   *  2. El auditor no es ancestro ni descendiente jerárquico del auditado.
   *  3. No existe camino dirigido de jerarquía ni fondos desde el auditado hacia el auditor.
   */
  const esControlExternoIndependiente = (auditorId, auditadoId) => {
    if (auditorId === auditadoId) return false;
    if (ramaPorNodo.get(auditorId) === ramaPorNodo.get(auditadoId)) return false;
    if (descendientesPorNodo.get(auditadoId)?.has(auditorId)) return false;
    if (descendientesPorNodo.get(auditorId)?.has(auditadoId)) return false;
    if (dependientesPorNodo.get(auditadoId)?.has(auditorId)) return false;
    return true;
  };

  // Agrupar aristas entrantes por destino y capa
  const controlesEntrantes = new Map();
  const controlesIndependientesEntrantes = new Map();
  const fondosEntrantes = new Map();

  for (const id of mapaNodos.keys()) {
    controlesEntrantes.set(id, []);
    controlesIndependientesEntrantes.set(id, []);
    fondosEntrantes.set(id, []);
  }

  for (const r of aristasActivas) {
    if (r.capa === 'control') {
      controlesEntrantes.get(r.destino_id).push(r);
      if (esControlExternoIndependiente(r.origen_id, r.destino_id)) {
        controlesIndependientesEntrantes.get(r.destino_id).push(r);
      }
    } else if (CAPAS_FINANCIERAS.has(r.capa)) {
      fondosEntrantes.get(r.destino_id).push(r);
    }
  }

  // Grado de control externo independiente = cantidad de organismos auditores independientes distintos
  const gradoControlExterno = (nodoId) => {
    const aristasIndep = controlesIndependientesEntrantes.get(nodoId) || [];
    return new Set(aristasIndep.map((r) => r.origen_id)).size;
  };

  const alertas = [];

  // ==========================================================================
  // REGLA 1 — BUCLE DE CAPTURA DE AUDITORÍA (AUTOAUDITORÍA)
  // X --(control)--> Y  ∧  Y --(jerarquia | fondos)+--> X
  // ==========================================================================
  for (const aristaControl of aristasActivas) {
    if (aristaControl.capa !== 'control') continue;

    const auditorId = aristaControl.origen_id;
    const auditadoId = aristaControl.destino_id;

    const caminoDep = encontrarCaminoMasCorto(adjDependencia, auditadoId, auditorId);
    if (!caminoDep) continue;

    const caminoJer = encontrarCaminoMasCorto(adjJerarquia, auditadoId, auditorId);
    const caminoFon = encontrarCaminoMasCorto(adjFondos, auditadoId, auditorId);

    const tiposDependencia = [];
    if (caminoJer) tiposDependencia.push('jerarquia');
    if (caminoFon) tiposDependencia.push('fondos');
    if (tiposDependencia.length === 0) {
      tiposDependencia.push(...Array.from(new Set(caminoDep.pasos.map((p) => p.capa))));
    }

    const dobleCaptura = Boolean(caminoJer && caminoFon);
    const capturaDirectaFuerte = caminoDep.pasos.length === 1 && aristaControl.peso_influencia >= 4;
    const severidad = dobleCaptura || capturaDirectaFuerte ? 'critica' : 'alta';

    const nodosInvolucrados = uniqueNumbers([
      auditorId,
      auditadoId,
      ...caminoDep.nodos,
      ...(caminoJer ? caminoJer.nodos : []),
      ...(caminoFon ? caminoFon.nodos : []),
    ]);

    const aristasInvolucradas = uniqueNumbers([
      aristaControl.id,
      ...caminoDep.aristas,
      ...(caminoJer ? caminoJer.aristas : []),
      ...(caminoFon ? caminoFon.aristas : []),
    ]);

    const nodoAuditor = mapaNodos.get(auditorId);
    const nodoAuditado = mapaNodos.get(auditadoId);
    const rutaCaptura = formatearCadenaNodos(caminoDep.nodos, mapaNodos);
    const descripcionCapas = dobleCaptura
      ? 'jerárquica y presupuestaria (doble captura)'
      : tiposDependencia.join(' y ');

    alertas.push({
      id: `${REGLAS_FORENSES.BUCLE_CAPTURA_AUDITORIA}:${auditorId}->${auditadoId}:${aristaControl.id}`,
      tipo_regla: REGLAS_FORENSES.BUCLE_CAPTURA_AUDITORIA,
      severidad,
      titulo: `Bucle de captura de auditoría: ${etiquetaCorta(nodoAuditor)} audita a ${etiquetaCorta(nodoAuditado)}`,
      explicacion:
        `${etiquetaNodo(nodoAuditor)} ejerce control (${aristaControl.subtipo}) sobre ${etiquetaNodo(nodoAuditado)}, ` +
        `pero existe una cadena de dependencia ${descripcionCapas} en sentido inverso (${rutaCaptura}), ` +
        `comprometiendo la independencia de la auditoría.`,
      nodos_involucrados: nodosInvolucrados,
      aristas_involucradas: aristasInvolucradas,
      detalle: {
        auditor_id: auditorId,
        auditado_id: auditadoId,
        subtipo_control: aristaControl.subtipo,
        tipos_dependencia: tiposDependencia,
        doble_captura: dobleCaptura,
        camino_captura: caminoDep.nodos,
      },
    });
  }

  // ==========================================================================
  // REGLA 2 — TRIANGULACIÓN / OPACIDAD INTERNA DE GASTOS
  // A --(fondos)--> B  ∧  B es descendiente jerárquico de A
  //                    ∧  (gradoControlExterno(B) < gradoControlExterno(A) || gradoControlExterno(B) === 0)
  // ==========================================================================
  for (const aristaFondo of aristasActivas) {
    if (!CAPAS_FINANCIERAS.has(aristaFondo.capa)) continue;

    const origenId = aristaFondo.origen_id;
    const destinoId = aristaFondo.destino_id;

    if (!descendientesPorNodo.get(origenId)?.has(destinoId)) continue;

    const gradoOrigen = gradoControlExterno(origenId);
    const gradoDestino = gradoControlExterno(destinoId);

    if (!(gradoDestino < gradoOrigen || gradoDestino === 0)) continue;

    const caminoJerarquia = encontrarCaminoMasCorto(adjJerarquia, origenId, destinoId);
    const nodoOrigen = mapaNodos.get(origenId);
    const nodoDestino = mapaNodos.get(destinoId);
    const esDiscrecional = aristaFondo.capa === 'fondos_discrecionales';

    let severidad = 'media';
    if (
      gradoDestino === 0 &&
      (esDiscrecional || nodoDestino.tipo === 'fondo_fiduciario' || gradoOrigen > 0)
    ) {
      severidad = 'critica';
    } else if (gradoDestino === 0) {
      severidad = 'alta';
    }

    const nodosInvolucrados = uniqueNumbers([
      origenId,
      destinoId,
      ...(caminoJerarquia ? caminoJerarquia.nodos : []),
    ]);

    const aristasInvolucradas = uniqueNumbers([
      aristaFondo.id,
      ...(caminoJerarquia ? caminoJerarquia.aristas : []),
    ]);

    const controlesInternosDestino = (controlesEntrantes.get(destinoId) || []).filter(
      (r) => !esControlExternoIndependiente(r.origen_id, destinoId)
    );
    const notaControl =
      gradoDestino === 0
        ? controlesInternosDestino.length > 0
          ? `sin control externo independiente (solo posee ${controlesInternosDestino.length} vínculo(s) de control interno dentro de su propia rama)`
          : 'sin ningún vínculo de control entrante'
        : `con menor cobertura de control externo independiente (${gradoDestino} frente a ${gradoOrigen} del organismo emisor)`;

    alertas.push({
      id: `${REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS}:${origenId}->${destinoId}:${aristaFondo.id}`,
      tipo_regla: REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS,
      severidad,
      titulo: esDiscrecional
        ? `Opacidad interna (fondos discrecionales): ${etiquetaCorta(nodoOrigen)} → ${etiquetaCorta(nodoDestino)}`
        : `Opacidad interna de fondos: ${etiquetaCorta(nodoOrigen)} → ${etiquetaCorta(nodoDestino)}`,
      explicacion:
        `${etiquetaNodo(nodoOrigen)} transfiere ${esDiscrecional ? 'fondos discrecionales' : 'fondos'} (${aristaFondo.subtipo}) hacia su descendiente jerárquico ` +
        `${etiquetaNodo(nodoDestino)} (tipo: ${nodoDestino.tipo}), que opera ${notaControl}. ` +
        `Grado de control externo independiente: origen=${gradoOrigen}, destino=${gradoDestino}.`,
      nodos_involucrados: nodosInvolucrados,
      aristas_involucradas: aristasInvolucradas,
      detalle: {
        origen_id: origenId,
        destino_id: destinoId,
        capa_fondo: aristaFondo.capa,
        subtipo_fondo: aristaFondo.subtipo,
        tipo_destino: nodoDestino.tipo,
        grado_control_externo_origen: gradoOrigen,
        grado_control_externo_destino: gradoDestino,
      },
    });
  }

  // ==========================================================================
  // REGLA 3 — PUNTOS CIEGOS DE CONTROL
  // Nodo V recibe aristas de `fondos`, pero carece de aristas entrantes de
  // `control` provenientes de un organismo externo independiente a su rama.
  // Se excluyen nodos fuente de recursos (`fuente_recursos`), que representan
  // orígenes recaudatorios y no unidades ejecutoras de gasto.
  // ==========================================================================
  for (const nodo of mapaNodos.values()) {
    if (nodo.tipo === 'fuente_recursos') continue;
    const ingresosFondos = fondosEntrantes.get(nodo.id) || [];
    if (ingresosFondos.length === 0) continue;

    const controlesIndep = controlesIndependientesEntrantes.get(nodo.id) || [];
    if (controlesIndep.length > 0) continue;

    const controlesInternos = controlesEntrantes.get(nodo.id) || [];
    const severidad = controlesInternos.length === 0 ? 'critica' : 'alta';

    const emisoresFondos = ingresosFondos.map((r) => etiquetaCorta(mapaNodos.get(r.origen_id)));
    const emisoresUnicos = Array.from(new Set(emisoresFondos)).join(', ');

    const nodosInvolucrados = uniqueNumbers([
      nodo.id,
      ...ingresosFondos.map((r) => r.origen_id),
      ...controlesInternos.map((r) => r.origen_id),
    ]);

    const aristasInvolucradas = uniqueNumbers([
      ...ingresosFondos.map((r) => r.id),
      ...controlesInternos.map((r) => r.id),
    ]);

    const explicacionControl =
      controlesInternos.length === 0
        ? 'no posee ninguna arista entrante de control (ni interna ni externa).'
        : `solo registra control interno dentro de su propia rama institucional (${controlesInternos
            .map((r) => etiquetaCorta(mapaNodos.get(r.origen_id)))
            .join(', ')}), careciendo de control externo independiente.`;

    alertas.push({
      id: `${REGLAS_FORENSES.PUNTO_CIEGO_CONTROL}:${nodo.id}`,
      tipo_regla: REGLAS_FORENSES.PUNTO_CIEGO_CONTROL,
      severidad,
      titulo: `Punto ciego de control: ${etiquetaCorta(nodo)}`,
      explicacion:
        `${etiquetaNodo(nodo)} recibe ${ingresosFondos.length} flujo(s) de fondos provenientes de ${emisoresUnicos}, ` +
        `pero ${explicacionControl}`,
      nodos_involucrados: nodosInvolucrados,
      aristas_involucradas: aristasInvolucradas,
      detalle: {
        nodo_id: nodo.id,
        cantidad_flujos_fondos: ingresosFondos.length,
        origenes_fondos: uniqueNumbers(ingresosFondos.map((r) => r.origen_id)),
        controles_internos_ids: uniqueNumbers(controlesInternos.map((r) => r.origen_id)),
        control_total_cero: controlesInternos.length === 0,
      },
    });
  }

  // Enriquecer cada alerta con respaldo documental y enlaces oficiales de sus aristas involucradas
  const aristasPorId = new Map(aristasActivas.map((r) => [r.id, r]));
  for (const alerta of alertas) {
    alerta.fuentes_normativas = (alerta.aristas_involucradas || [])
      .map((eid) => aristasPorId.get(eid))
      .filter(Boolean)
      .map((r) => ({
        arista_id: r.id,
        origen_sigla: etiquetaCorta(mapaNodos.get(r.origen_id)),
        destino_sigla: etiquetaCorta(mapaNodos.get(r.destino_id)),
        capa: r.capa,
        subtipo: r.subtipo,
        fuente_normativa: r.fuente_normativa || '[VERIFICAR NORMATIVA]',
        fuente_url: r.fuente_url || null,
        fuente_datos: r.fuente_datos || null,
      }));
  }

  // Orden determinístico: severidad (critica -> baja), luego tipo de regla, luego id
  alertas.sort((a, b) => {
    const diffSev = (ORDEN_SEVERIDAD[a.severidad] ?? 99) - (ORDEN_SEVERIDAD[b.severidad] ?? 99);
    if (diffSev !== 0) return diffSev;
    const diffRegla = a.tipo_regla.localeCompare(b.tipo_regla);
    if (diffRegla !== 0) return diffRegla;
    return a.id.localeCompare(b.id);
  });

  const porSeveridad = { critica: 0, alta: 0, media: 0, baja: 0 };
  const porRegla = {
    [REGLAS_FORENSES.BUCLE_CAPTURA_AUDITORIA]: 0,
    [REGLAS_FORENSES.TRIANGULACION_OPACIDAD_FONDOS]: 0,
    [REGLAS_FORENSES.PUNTO_CIEGO_CONTROL]: 0,
  };

  for (const alerta of alertas) {
    if (alerta.severidad in porSeveridad) {
      porSeveridad[alerta.severidad] += 1;
    }
    if (alerta.tipo_regla in porRegla) {
      porRegla[alerta.tipo_regla] += 1;
    }
  }

  return {
    generado_en: new Date().toISOString(),
    resumen: {
      total_alertas: alertas.length,
      por_severidad: porSeveridad,
      por_regla: porRegla,
    },
    alertas,
  };
}
