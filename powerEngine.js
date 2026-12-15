/**
 * MOTOR ANALÍTICO DEL PODER REAL DEL ESTADO ARGENTINO
 * ---------------------------------------------------
 * Analiza el multidígrafo de `relaciones_poder` sobre la tabla canónica `organismos`:
 *   1. CONCENTRACION_NOMBRAMIENTO_Y_CONTROL:
 *      Actores que designan/remueven directamente (sin ratificación legislativa) a organismos
 *      estratégicos de control, recaudación, inteligencia o defensa jurídica del Estado.
 *   2. ASIMETRIA_LEGISLATIVA_EJECUTIVA:
 *      Concentración de poder normativo por decreto (DNU/delegación) + palancas fiscales
 *      discrecionales con mecanismos asimétricos de contrapeso.
 *   3. TENSION_FEDERAL_NACION_PROVINCIAS:
 *      Radiografía del doble régimen federal sobre PROVINCIAS: normas de aplicación directa
 *      sin ratificación (CN, Códigos de Fondo, CSJN) vs. leyes-convenio que exigen ratificación
 *      provincial + palanca fiscal discrecional (ATN/deuda/obra pública).
 *   4. BLOQUEO_SUPERMAYORIAS:
 *      Cargos e instrumentos institucionales trabados por requisitos de supermayoría (2/3)
 *      donde el poder de veto del Senado o Congreso define el equilibrio real.
 *   + RANKING DE ÍNDICE DE PODER REAL por organismo (poder saliente, contrapesos entrantes, balance).
 */

export const DIMENSIONES_PODER = Object.freeze([
  'normativa',
  'designacion_remocion',
  'contrapeso_veto',
  'coercion_fiscal',
  'influencia_externa',
]);

function dedupeSources(aristas) {
  const seen = new Set();
  const out = [];
  for (const a of aristas) {
    if (!a?.fuente_normativa) continue;
    const key = `${a.fuente_normativa}|${a.fuente_url || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      fuente_normativa: a.fuente_normativa,
      fuente_url: a.fuente_url || null,
      fuente_datos: a.fuente_datos || null,
    });
  }
  return out;
}

/**
 * Ejecuta el motor de análisis de poder real sobre los organismos compartidos y aristas de poder.
 */
export function ejecutarAnalisisPoder(nodos, aristasPoder) {
  const nodosActivos = nodos.filter((n) => n.activo !== false);
  const nodoById = new Map(nodosActivos.map((n) => [Number(n.id), n]));
  const aristas = aristasPoder.filter(
    (a) => nodoById.has(Number(a.origen_id)) && nodoById.has(Number(a.destino_id))
  );

  const labelOf = (id) => {
    const n = nodoById.get(Number(id));
    if (!n) return `#${id}`;
    return n.sigla ? `${n.nombre} (${n.sigla})` : n.nombre;
  };

  const hallazgos = [];

  // -------------------------------------------------------------------------
  // 1. CONCENTRACIÓN DE NOMBRAMIENTO DIRECTO (sin ratificación ni concurso)
  // -------------------------------------------------------------------------
  const directByOrigen = new Map();
  for (const a of aristas) {
    if (a.dimension === 'designacion_remocion' && !a.requiere_ratificacion) {
      const orig = Number(a.origen_id);
      if (!directByOrigen.has(orig)) directByOrigen.set(orig, []);
      directByOrigen.get(orig).push(a);
    }
  }

  for (const [origenId, edges] of directByOrigen.entries()) {
    // Agrupar nombramientos directos sobre organismos críticos (>= 2 designaciones unilaterales)
    if (edges.length >= 2) {
      const destinos = edges.map((e) => Number(e.destino_id));
      const nombresDest = destinos.map((id) => nodoById.get(id)?.sigla || labelOf(id));
      const tieneControl = destinos.some((id) => {
        const tipo = nodoById.get(id)?.tipo;
        return tipo === 'organo_control' || tipo === 'desconcentrado' || tipo === 'autarquico';
      });
      hallazgos.push({
        id: `CONCENTRACION_NOMBRAMIENTO_${origenId}`,
        tipo_regla: 'CONCENTRACION_NOMBRAMIENTO_Y_CONTROL',
        severidad: edges.length >= 5 && tieneControl ? 'critica' : 'alta',
        titulo: `Designación unilateral concentrada en ${nodoById.get(origenId)?.sigla || labelOf(origenId)} (${edges.length} cargos clave)`,
        explicacion:
          `${labelOf(origenId)} designa y remueve sin acuerdo legislativo ni concurso previo a ${edges.length} titulares clave (${nombresDest.join(', ')}). ` +
          `Esto incluye organismos de control interno, recaudación, defensa jurídica o inteligencia, reduciendo la independencia efectiva frente al designante.`,
        nodos_involucrados: Array.from(new Set([origenId, ...destinos])),
        aristas_involucradas: edges.map((e) => Number(e.id)),
        fuentes_normativas: dedupeSources(edges),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. ASIMETRÍA LEGISLATIVO-EJECUTIVA (DNU + palanca fiscal discrecional)
  // -------------------------------------------------------------------------
  const dnuEdges = aristas.filter(
    (a) => a.dimension === 'normativa' && /dnu|delegacion/i.test(a.subtipo)
  );
  const vetoEdges = aristas.filter(
    (a) => a.dimension === 'contrapeso_veto' && /veto/i.test(a.subtipo)
  );
  const fiscalDiscEdges = aristas.filter(
    (a) =>
      a.dimension === 'coercion_fiscal' &&
      !a.requiere_ratificacion &&
      /atn|reasignacion|obra_publica|subsidios/i.test(a.subtipo)
  );

  if (dnuEdges.length > 0 && (vetoEdges.length > 0 || fiscalDiscEdges.length > 0)) {
    const involvedEdges = [...dnuEdges, ...vetoEdges, ...fiscalDiscEdges];
    const involvedNodes = Array.from(
      new Set(involvedEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
    );
    hallazgos.push({
      id: 'ASIMETRIA_LEGISLATIVA_EJECUTIVA_GLOBAL',
      tipo_regla: 'ASIMETRIA_LEGISLATIVA_EJECUTIVA',
      severidad: 'critica',
      titulo: 'Asimetría de poder Ejecutivo: DNU con vigencia automática + veto + caja discrecional',
      explicacion:
        `El Poder Ejecutivo combina emisión de DNUs/decretos delegados (que siguen vigentes salvo rechazo expreso de AMBAS Cámaras), ` +
        `poder de veto legislativo (que exige 2/3 para insistir) y ${fiscalDiscEdges.length} palancas fiscales discrecionales ` +
        `(ATN, reasignación de partidas y transferencias de capital) sin ratificación previa.`,
      nodos_involucrados: involvedNodes,
      aristas_involucradas: involvedEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(involvedEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 3. TENSIÓN FEDERAL NACIÓN–PROVINCIAS (Vigencia directa vs. Ratificación)
  // -------------------------------------------------------------------------
  const federalHub = nodosActivos.find(
    (n) => n.sigla === 'PROVINCIAS' || Number(n.id) === 200
  );
  if (federalHub) {
    const hubId = Number(federalHub.id);
    const edgesSobreProvincias = aristas.filter(
      (a) => Number(a.destino_id) === hubId || Number(a.origen_id) === hubId
    );
    const entrantesDirectas = edgesSobreProvincias.filter(
      (a) => Number(a.destino_id) === hubId && !a.requiere_ratificacion
    );
    const entrantesRatificacion = edgesSobreProvincias.filter(
      (a) => Number(a.destino_id) === hubId && a.requiere_ratificacion
    );
    const salientesProv = edgesSobreProvincias.filter((a) => Number(a.origen_id) === hubId);

    if (entrantesDirectas.length > 0 && entrantesRatificacion.length > 0) {
      const directList = entrantesDirectas
        .map((e) => `${nodoById.get(Number(e.origen_id))?.sigla || e.origen_id}:${e.subtipo}`)
        .join(', ');
      const ratifList = entrantesRatificacion
        .map((e) => `${nodoById.get(Number(e.origen_id))?.sigla || e.origen_id}:${e.subtipo}`)
        .join(', ');
      hallazgos.push({
        id: `TENSION_FEDERAL_${hubId}`,
        tipo_regla: 'TENSION_FEDERAL_NACION_PROVINCIAS',
        severidad: 'alta',
        titulo: `Doble régimen federal sobre Provincias: ${entrantesDirectas.length} vínculos directos vs. ${entrantesRatificacion.length} con ratificación`,
        explicacion:
          `Las 24 jurisdicciones no tienen soberanía absoluta ni subordinación total: están sujetas a ${entrantesDirectas.length} mecanismos ` +
          `nacionales de vigencia directa SIN ratificación provincial (${directList}) y a ${entrantesRatificacion.length} instrumentos que SÍ ` +
          `requieren adhesión o ratificación local (${ratifList}), equilibrados por ${salientesProv.length} contrapesos propios y bloqueo político en el Senado.`,
        nodos_involucrados: Array.from(
          new Set(edgesSobreProvincias.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
        ),
        aristas_involucradas: edgesSobreProvincias.map((e) => Number(e.id)),
        fuentes_normativas: dedupeSources(edgesSobreProvincias),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4. BLOQUEOS POR SUPERMAYORÍAS (2/3 para CSJN, MPN, DPN, Juicio Político)
  // -------------------------------------------------------------------------
  const supermayoriaEdges = aristas.filter(
    (a) =>
      a.requiere_ratificacion &&
      /2\/3|dos tercios|supermayor|juicio_politico/i.test(
        `${a.subtipo} ${a.mecanismo_constitucional || ''} ${a.descripcion || ''}`
      )
  );
  if (supermayoriaEdges.length > 0) {
    const destinosSm = Array.from(
      new Set(supermayoriaEdges.map((e) => nodoById.get(Number(e.destino_id))?.sigla || `#${e.destino_id}`))
    );
    hallazgos.push({
      id: 'BLOQUEO_SUPERMAYORIAS_CONSTITUCIONALES',
      tipo_regla: 'BLOQUEO_SUPERMAYORIAS',
      severidad: 'media',
      titulo: `Zona de bloqueo por supermayoría de 2/3 (${supermayoriaEdges.length} mecanismos sobre ${destinosSm.join(', ')})`,
      explicacion:
        `La designación o remoción en ${destinosSm.join(', ')} exige mayorías agravadas de 2/3 (Senado o ambas Cámaras). ` +
        `En escenarios de fragmentación parlamentaria, el poder real se desplaza hacia minorías con capacidad de veto y genera vacantes prolongadas.`,
      nodos_involucrados: Array.from(
        new Set(supermayoriaEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
      ),
      aristas_involucradas: supermayoriaEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(supermayoriaEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 5. CONDICIONALIDAD EXTERNA SOBRE MACROECONOMÍA Y SUPERVISIÓN
  // -------------------------------------------------------------------------
  const externalPowerEdges = aristas.filter(
    (a) => a.dimension === 'influencia_externa' && Number(a.peso_poder) >= 4
  );
  if (externalPowerEdges.length > 0) {
    const extActors = Array.from(
      new Set(externalPowerEdges.map((e) => nodoById.get(Number(e.origen_id))?.sigla || `#${e.origen_id}`))
    );
    const localTargets = Array.from(
      new Set(externalPowerEdges.map((e) => nodoById.get(Number(e.destino_id))?.sigla || `#${e.destino_id}`))
    );
    hallazgos.push({
      id: 'CONDICIONALIDAD_EXTERNA_ALTA',
      tipo_regla: 'CONDICIONALIDAD_EXTERNA',
      severidad: 'alta',
      titulo: `Presión externa de alto peso (${extActors.join(', ')} → ${localTargets.join(', ')})`,
      explicacion:
        `${externalPowerEdges.length} vínculos supranacionales de peso 4–5 condicionan metas fiscales, reservas, regulación bancaria y normas antilavado ` +
        `sobre ${localTargets.join(', ')}.`,
      nodos_involucrados: Array.from(
        new Set(externalPowerEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
      ),
      aristas_involucradas: externalPowerEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(externalPowerEdges),
    });
  }

  // -------------------------------------------------------------------------
  // RANKING DE ÍNDICE DE PODER REAL POR ORGANISMO
  // -------------------------------------------------------------------------
  const statsByNode = new Map();
  const ensureStat = (id) => {
    if (!statsByNode.has(id)) {
      const n = nodoById.get(id);
      statsByNode.set(id, {
        id,
        nombre: n?.nombre || `#${id}`,
        sigla: n?.sigla || `#${id}`,
        tipo: n?.tipo || 'centralizado',
        nivel_jerarquico: n?.nivel_jerarquico ?? 0,
        poder_saliente: 0,
        contrapesos_entrantes: 0,
        aristas_salientes: 0,
        aristas_entrantes: 0,
        sin_ratificacion_saliente: 0,
        con_ratificacion_saliente: 0,
        por_dimension: {
          normativa: 0,
          designacion_remocion: 0,
          contrapeso_veto: 0,
          coercion_fiscal: 0,
          influencia_externa: 0,
        },
      });
    }
    return statsByNode.get(id);
  };

  for (const a of aristas) {
    const orig = Number(a.origen_id);
    const dest = Number(a.destino_id);
    const peso = Number(a.peso_poder || 3);
    // El poder que no requiere ratificación pesa un 25% extra en capacidad de ejecución unilateral
    const factorUnilateral = a.requiere_ratificacion ? 1.0 : 1.25;
    const puntaje = Math.round(peso * factorUnilateral * 10) / 10;

    const sOrig = ensureStat(orig);
    sOrig.poder_saliente = Math.round((sOrig.poder_saliente + puntaje) * 10) / 10;
    sOrig.aristas_salientes += 1;
    if (a.requiere_ratificacion) sOrig.con_ratificacion_saliente += 1;
    else sOrig.sin_ratificacion_saliente += 1;
    if (sOrig.por_dimension[a.dimension] !== undefined) {
      sOrig.por_dimension[a.dimension] += 1;
    }

    const sDest = ensureStat(dest);
    sDest.contrapesos_entrantes = Math.round((sDest.contrapesos_entrantes + peso) * 10) / 10;
    sDest.aristas_entrantes += 1;
  }

  const rankingPoder = Array.from(statsByNode.values())
    .map((s) => ({
      ...s,
      balance_neto: Math.round((s.poder_saliente - s.contrapesos_entrantes) * 10) / 10,
    }))
    .sort((a, b) => b.poder_saliente - a.poder_saliente || b.balance_neto - a.balance_neto);

  const severidadOrden = { critica: 0, alta: 1, media: 2, baja: 3 };
  hallazgos.sort(
    (a, b) =>
      (severidadOrden[a.severidad] ?? 9) - (severidadOrden[b.severidad] ?? 9) ||
      a.id.localeCompare(b.id)
  );

  const resumenDimensiones = {};
  for (const dim of DIMENSIONES_PODER) {
    resumenDimensiones[dim] = aristas.filter((a) => a.dimension === dim).length;
  }

  return {
    generado_en: new Date().toISOString(),
    resumen: {
      total_nodos_evaluados: nodosActivos.length,
      nodos_con_relaciones_poder: statsByNode.size,
      total_relaciones_poder: aristas.length,
      aplicacion_directa: aristas.filter((a) => !a.requiere_ratificacion).length,
      requieren_ratificacion: aristas.filter((a) => a.requiere_ratificacion).length,
      total_hallazgos: hallazgos.length,
      por_dimension: resumenDimensiones,
    },
    hallazgos,
    ranking_poder: rankingPoder,
  };
}
