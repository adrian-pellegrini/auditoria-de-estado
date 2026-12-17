/**
 * MOTOR ANALÍTICO DEL PODER REAL DEL ESTADO ARGENTINO
 * ---------------------------------------------------
 * Analiza el multidígrafo de `relaciones_poder` sobre la tabla canónica `organismos`:
 *   1. CONCENTRACION_NOMBRAMIENTO_Y_CONTROL:
 *      Actores (PEN o Ejecutivos provinciales) que designan/remueven directamente (sin acuerdo
 *      legislativo ni concurso) a organismos críticos de control, recaudación, policía o inteligencia.
 *   2. ASIMETRIA_LEGISLATIVA_EJECUTIVA:
 *      Concentración de poder normativo por decreto (DNU / delegación Ley 27.742) + veto +
 *      palancas fiscales discrecionales con contrapesos asimétricos.
 *   3. TENSION_FEDERAL_NACION_PROVINCIAS:
 *      Radiografía del doble régimen federal sobre PROVINCIAS: normas de vigencia directa sin
 *      ratificación (CN, Códigos de Fondo, CSJN) vs. leyes-convenio con ratificación obligatoria
 *      + palanca fiscal (ATN/deuda/cajas) + contrapesos (Senado y competencia originaria CSJN).
 *   4. PALANCA_FISCAL_SUBNACIONAL:
 *      Dinámica de poder real dentro de las provincias (Gobernadores -> Municipios / recaudación
 *      propia) contrastada con los Tribunales de Cuentas con juicio de cuentas patrimonial.
 *   5. BLOQUEO_SUPERMAYORIAS:
 *      Cargos e instrumentos trabados por supermayoría de 2/3 (CSJN, MPN, DPN, Juicio Político).
 *   6. CONCENTRACION_FUERZA_INTELIGENCIA_Y_DATO:
 *      Concentración ejecutiva de fuerzas federales/armadas, inteligencia con fondos reservados,
 *      recaudación coactiva (ARCA/DGI/DGA) y estadística oficial indexadora (INDEC).
 *   7. CONTROL_DISCRECIONAL_FIDEICOMISOS:
 *      Poder delegado para disolver, reasignar o administrar fideicomisos y cajas extrapresupuestarias.
 *   8. CONDICIONALIDAD_EXTERNA:
 *      Presión supranacional de alto peso (FMI, BIS, GAFI, BID, BM, CAF, OMC, OACI, OCDE).
 *   + RANKING DE ÍNDICE DE PODER REAL por organismo (poder saliente, contrapesos, balance neto).
 */

export const DIMENSIONES_PODER = Object.freeze([
  'normativa',
  'designacion_remocion',
  'contrapeso_veto',
  'coercion_fiscal',
  'influencia_externa',
]);

export const REGLAS_PODER = Object.freeze({
  CONCENTRACION_NOMBRAMIENTO_Y_CONTROL: 'CONCENTRACION_NOMBRAMIENTO_Y_CONTROL',
  ASIMETRIA_LEGISLATIVA_EJECUTIVA: 'ASIMETRIA_LEGISLATIVA_EJECUTIVA',
  TENSION_FEDERAL_NACION_PROVINCIAS: 'TENSION_FEDERAL_NACION_PROVINCIAS',
  PALANCA_FISCAL_SUBNACIONAL: 'PALANCA_FISCAL_SUBNACIONAL',
  BLOQUEO_SUPERMAYORIAS: 'BLOQUEO_SUPERMAYORIAS',
  CONCENTRACION_FUERZA_INTELIGENCIA_Y_DATO: 'CONCENTRACION_FUERZA_INTELIGENCIA_Y_DATO',
  CONTROL_DISCRECIONAL_FIDEICOMISOS: 'CONTROL_DISCRECIONAL_FIDEICOMISOS',
  CONDICIONALIDAD_EXTERNA: 'CONDICIONALIDAD_EXTERNA',
});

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

  const siglaOf = (id) => nodoById.get(Number(id))?.sigla || `#${id}`;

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
    const origenNode = nodoById.get(origenId);
    const destinos = edges.map((e) => Number(e.destino_id));
    const tieneControlOSeguridad = destinos.some((id) => {
      const dest = nodoById.get(id);
      if (!dest) return false;
      return (
        dest.tipo === 'organo_control' ||
        dest.tipo === 'desconcentrado' ||
        dest.tipo === 'autarquico' ||
        /POL-|ARBA|AGIP|SIDE|ARCA|SIGEN|OA|UIF|SGCBA/i.test(dest.sigla || '')
      );
    });

    // Umbral: >= 3 designaciones directas (o >= 2 si incluye control/autárquico/recaudación)
    if (edges.length >= 3 || (edges.length >= 2 && tieneControlOSeguridad)) {
      const nombresDest = destinos.map((id) => siglaOf(id));
      const preview =
        nombresDest.length > 8
          ? `${nombresDest.slice(0, 8).join(', ')} y ${nombresDest.length - 8} más`
          : nombresDest.join(', ');
      const esSubnacional = origenNode?.tipo === 'organismo_provincial';
      hallazgos.push({
        id: `CONCENTRACION_NOMBRAMIENTO_${origenId}`,
        tipo_regla: REGLAS_PODER.CONCENTRACION_NOMBRAMIENTO_Y_CONTROL,
        severidad: edges.length >= 5 && tieneControlOSeguridad ? 'critica' : 'alta',
        titulo: `Designación unilateral concentrada en ${siglaOf(origenId)} (${edges.length} cargos clave)`,
        explicacion:
          `${labelOf(origenId)} designa y remueve sin acuerdo legislativo ni concurso previo a ${edges.length} titulares clave (${preview}). ` +
          (esSubnacional
            ? `En el plano provincial, esto concentra recaudación local, policía y control interno bajo el propio titular del Ejecutivo.`
            : `Esto abarca gabinetes, cajas sociales, organismos de control interno, recaudación, defensa jurídica o inteligencia, reduciendo la independencia frente al designante.`),
        nodos_involucrados: Array.from(new Set([origenId, ...destinos])),
        aristas_involucradas: edges.map((e) => Number(e.id)),
        fuentes_normativas: dedupeSources(edges),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. ASIMETRÍA LEGISLATIVO-EJECUTIVA (DNU + delegación + veto + caja)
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
      /atn|reasignacion|obra_publica|subsidios|gastos_reservados|cuotas_presupuestarias/i.test(
        a.subtipo
      )
  );

  if (dnuEdges.length > 0 && (vetoEdges.length > 0 || fiscalDiscEdges.length > 0)) {
    const involvedEdges = [...dnuEdges, ...vetoEdges, ...fiscalDiscEdges];
    const involvedNodes = Array.from(
      new Set(involvedEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
    );
    hallazgos.push({
      id: 'ASIMETRIA_LEGISLATIVA_EJECUTIVA_GLOBAL',
      tipo_regla: REGLAS_PODER.ASIMETRIA_LEGISLATIVA_EJECUTIVA,
      severidad: 'critica',
      titulo: `Asimetría Ejecutivo–Congreso: DNU/delegación + veto + ${fiscalDiscEdges.length} palancas de caja`,
      explicacion:
        `El Poder Ejecutivo combina DNUs y facultades delegadas (Ley 26.122 y Ley 27.742: rigen desde su publicación y exigen rechazo de AMBAS Cámaras para derogarse), ` +
        `veto presidencial (exige 2/3 para insistir) y ${fiscalDiscEdges.length} llaves fiscales directas ` +
        `(ATN, Art. 37, cuotas del Tesoro, obra pública y gastos reservados) sin ratificación parlamentaria previa.`,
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
        .slice(0, 5)
        .map((e) => `${siglaOf(e.origen_id)}:${e.subtipo}`)
        .join(', ');
      const ratifList = entrantesRatificacion
        .slice(0, 5)
        .map((e) => `${siglaOf(e.origen_id)}:${e.subtipo}`)
        .join(', ');
      hallazgos.push({
        id: `TENSION_FEDERAL_${hubId}`,
        tipo_regla: REGLAS_PODER.TENSION_FEDERAL_NACION_PROVINCIAS,
        severidad: 'alta',
        titulo: `Doble régimen federal sobre Provincias: ${entrantesDirectas.length} directos vs. ${entrantesRatificacion.length} con ratificación`,
        explicacion:
          `Las 24 jurisdicciones no tienen soberanía absoluta ni subordinación total: están sujetas a ${entrantesDirectas.length} mecanismos ` +
          `nacionales de vigencia directa SIN ratificación provincial (${directList}) y a ${entrantesRatificacion.length} instrumentos que SÍ ` +
          `exigen adhesión o aval (${ratifList}), equilibrados por ${salientesProv.length} contrapesos propios (bloqueo en el Senado, acción originaria ante CSJN y dominio de recursos naturales).`,
        nodos_involucrados: Array.from(
          new Set(edgesSobreProvincias.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
        ),
        aristas_involucradas: edgesSobreProvincias.map((e) => Number(e.id)),
        fuentes_normativas: dedupeSources(edgesSobreProvincias),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4. PALANCA FISCAL SUBNACIONAL (Gobernadores -> Municipios vs Tribunales de Cuentas)
  // -------------------------------------------------------------------------
  const muniLeverEdges = aristas.filter(
    (a) =>
      a.dimension === 'coercion_fiscal' &&
      /municip|coparticipacion_y_transferencias_municipales/i.test(a.subtipo)
  );
  const tribCuentasEdges = aristas.filter(
    (a) =>
      a.dimension === 'contrapeso_veto' &&
      /juicio_cuentas|control_externo_legislativo_local|control_preventivo/i.test(a.subtipo)
  );
  if (muniLeverEdges.length > 0 && tribCuentasEdges.length > 0) {
    const subEdges = [...muniLeverEdges, ...tribCuentasEdges];
    const gobSiglas = Array.from(new Set(muniLeverEdges.map((e) => siglaOf(e.origen_id))));
    const tcSiglas = Array.from(new Set(tribCuentasEdges.map((e) => siglaOf(e.origen_id))));
    hallazgos.push({
      id: 'PALANCA_FISCAL_SUBNACIONAL_PROVINCIAS_MUNICIPIOS',
      tipo_regla: REGLAS_PODER.PALANCA_FISCAL_SUBNACIONAL,
      severidad: 'alta',
      titulo: `Poder subnacional: ${muniLeverEdges.length} palancas sobre municipios vs. ${tribCuentasEdges.length} controles con juicio de cuentas`,
      explicacion:
        `Los ejecutivos provinciales (${gobSiglas.join(', ')}) replican hacia abajo la palanca fiscal nacional mediante coparticipación provincial y obras discrecionales sobre intendentes. ` +
        `A diferencia de la Nación, su principal freno son los órganos externos locales (${tcSiglas.join(', ')}), varios con facultad de juicio de cuentas y cargos patrimoniales directos.`,
      nodos_involucrados: Array.from(
        new Set(subEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
      ),
      aristas_involucradas: subEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(subEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 5. BLOQUEOS POR SUPERMAYORÍAS (2/3 para CSJN, MPN, DPN, Juicio Político)
  // -------------------------------------------------------------------------
  const supermayoriaEdges = aristas.filter(
    (a) =>
      a.requiere_ratificacion &&
      /2\/3|dos tercios|supermayor|juicio_politico/i.test(
        `${a.subtipo} ${a.mecanismo_constitucional || ''} ${a.descripcion || ''}`
      )
  );
  if (supermayoriaEdges.length > 0) {
    const destinosSm = Array.from(new Set(supermayoriaEdges.map((e) => siglaOf(e.destino_id))));
    hallazgos.push({
      id: 'BLOQUEO_SUPERMAYORIAS_CONSTITUCIONALES',
      tipo_regla: REGLAS_PODER.BLOQUEO_SUPERMAYORIAS,
      severidad: 'media',
      titulo: `Zona de bloqueo por supermayoría de 2/3 (${supermayoriaEdges.length} mecanismos sobre ${destinosSm.join(', ')})`,
      explicacion:
        `La designación, remoción o jerarquización en ${destinosSm.join(', ')} exige mayorías agravadas de 2/3 (Senado o ambas Cámaras). ` +
        `En escenarios de fragmentación parlamentaria, el poder real se desplaza hacia minorías con capacidad de veto y explica vacantes prolongadas.`,
      nodos_involucrados: Array.from(
        new Set(supermayoriaEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
      ),
      aristas_involucradas: supermayoriaEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(supermayoriaEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 6. CONCENTRACIÓN DE FUERZA PÚBLICA, INTELIGENCIA, RECAUDACIÓN Y DATO OFICIAL
  // -------------------------------------------------------------------------
  const hardPowerEdges = aristas.filter((a) => {
    const destSigla = siglaOf(a.destino_id);
    const origSigla = siglaOf(a.origen_id);
    return (
      /mando_politico_fuerza_federal|comandancia_fuerzas_armadas|conduccion_civil_defensa|asignacion_gastos_reservados|fiscalizacion_tributaria_coactiva|control_aduanero|indice_ipc_indexacion_deuda/i.test(
        a.subtipo
      ) ||
      (a.dimension === 'designacion_remocion' &&
        !a.requiere_ratificacion &&
        /^(SIDE|INDEC|ARCA|MSG|MDEF)$/.test(destSigla)) ||
      (origSigla === 'INDEC' && destSigla === 'MECON')
    );
  });

  if (hardPowerEdges.length >= 4) {
    const hardNodes = Array.from(
      new Set(hardPowerEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
    );
    hallazgos.push({
      id: 'CONCENTRACION_FUERZA_INTELIGENCIA_DATO',
      tipo_regla: REGLAS_PODER.CONCENTRACION_FUERZA_INTELIGENCIA_Y_DATO,
      severidad: 'alta',
      titulo: `Núcleo duro estatal bajo tutela ejecutiva (${hardPowerEdges.length} vínculos de fuerza, inteligencia, fisco y dato)`,
      explicacion:
        `El Ejecutivo concentra sin acuerdo legislativo el mando político de las 4 Fuerzas Federales (PFA, GNA, PNA, PSA), la jefatura de inteligencia con gastos reservados (SIDE), ` +
        `la capacidad coactiva tributaria y aduanera (ARCA/DGI/DGA) y la conducción del INDEC cuyo IPC indexa deuda soberana CER, jubilaciones y contratos.`,
      nodos_involucrados: hardNodes,
      aristas_involucradas: hardPowerEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(hardPowerEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 7. CONTROL DISCRECIONAL Y DISOLUCIÓN DE FIDEICOMISOS / CAJAS EXTRA
  // -------------------------------------------------------------------------
  const fidEdges = aristas.filter((a) => {
    const dest = nodoById.get(Number(a.destino_id));
    return (
      dest?.tipo === 'fondo_fiduciario' ||
      /fideicomis|fiduciaria|fgs|ffdp|fogar/i.test(a.subtipo)
    );
  });

  if (fidEdges.length >= 3) {
    const fidTargets = Array.from(new Set(fidEdges.map((e) => siglaOf(e.destino_id))));
    hallazgos.push({
      id: 'CONTROL_DISCRECIONAL_FIDEICOMISOS_GLOBAL',
      tipo_regla: REGLAS_PODER.CONTROL_DISCRECIONAL_FIDEICOMISOS,
      severidad: 'alta',
      titulo: `Tutela y facultad delegada sobre fideicomisos y cajas (${fidEdges.length} palancas sobre ${fidTargets.slice(0, 6).join(', ')}${fidTargets.length > 6 ? '…' : ''})`,
      explicacion:
        `El Poder Ejecutivo y el Ministerio de Economía combinan la administración de fondos afectados extrapresupuestarios (FFSIT, FFGAS, FFDP, FGS, BICE) ` +
        `con la facultad delegada por Ley 27.742 para modificar o disolver fideicomisos públicos por decreto (FFFIR, Pro.Cre.Ar, FISU), redefiniendo subsidios e infraestructura sin nueva ley.`,
      nodos_involucrados: Array.from(
        new Set(fidEdges.flatMap((e) => [Number(e.origen_id), Number(e.destino_id)]))
      ),
      aristas_involucradas: fidEdges.map((e) => Number(e.id)),
      fuentes_normativas: dedupeSources(fidEdges),
    });
  }

  // -------------------------------------------------------------------------
  // 8. CONDICIONALIDAD EXTERNA SOBRE MACROECONOMÍA, COMERCIO Y SUPERVISIÓN
  // -------------------------------------------------------------------------
  const externalPowerEdges = aristas.filter(
    (a) => a.dimension === 'influencia_externa' && Number(a.peso_poder) >= 4
  );
  if (externalPowerEdges.length > 0) {
    const extActors = Array.from(new Set(externalPowerEdges.map((e) => siglaOf(e.origen_id))));
    const localTargets = Array.from(new Set(externalPowerEdges.map((e) => siglaOf(e.destino_id))));
    hallazgos.push({
      id: 'CONDICIONALIDAD_EXTERNA_ALTA',
      tipo_regla: REGLAS_PODER.CONDICIONALIDAD_EXTERNA,
      severidad: 'alta',
      titulo: `Presión supranacional de alto peso (${extActors.length} organismos externos → ${localTargets.length} locales)`,
      explicacion:
        `${externalPowerEdges.length} vínculos supranacionales de peso 4–5 (${extActors.join(', ')}) condicionan metas fiscales, reservas, regulación bancaria, reformas penales antilavado, ` +
        `comercio exterior, aviación y crédito provincial sobre ${localTargets.join(', ')}.`,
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
        contrapesos_ejercidos: 0,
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
    if (a.dimension === 'contrapeso_veto') sOrig.contrapesos_ejercidos += 1;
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

  const porSeveridad = { critica: 0, alta: 0, media: 0, baja: 0 };
  for (const h of hallazgos) {
    if (porSeveridad[h.severidad] !== undefined) porSeveridad[h.severidad] += 1;
  }

  const coberturaPct =
    nodosActivos.length > 0
      ? Math.round((statsByNode.size / nodosActivos.length) * 1000) / 10
      : 0;

  return {
    generado_en: new Date().toISOString(),
    resumen: {
      total_nodos_evaluados: nodosActivos.length,
      nodos_con_relaciones_poder: statsByNode.size,
      cobertura_pct: coberturaPct,
      total_relaciones_poder: aristas.length,
      aplicacion_directa: aristas.filter((a) => !a.requiere_ratificacion).length,
      requieren_ratificacion: aristas.filter((a) => a.requiere_ratificacion).length,
      total_hallazgos: hallazgos.length,
      por_severidad: porSeveridad,
      por_dimension: resumenDimensiones,
    },
    hallazgos,
    ranking_poder: rankingPoder,
  };
}
