/**
 * MAPA MULTICAPA DEL ESTADO ARGENTINO — EXPLORADOR D3.JS (MAMUSHKA + AUDITORÍA FORENSE)
 * Conectado en vivo a la API PostgreSQL/Express de Fase 1 + Trazabilidad Agente 6.
 */

export function resolveDefaultApiBase(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return 'http://localhost:3001';
  if (win.MAPA_ESTADO_API_URL !== undefined && win.MAPA_ESTADO_API_URL !== null) {
    return win.MAPA_ESTADO_API_URL;
  }
  return win.location?.protocol?.startsWith('http') ? '' : 'http://localhost:3001';
}

const DEFAULT_API_BASE = resolveDefaultApiBase();

export const LAYER_META = Object.freeze({
  jerarquia: { label: 'Jerarquía', color: '#38bdf8', verb: 'conduce orgánicamente a' },
  fondos: { label: 'Fondos', color: '#34d399', verb: 'transfiere fondos a' },
  fondos_discrecionales: {
    label: 'Fondos discrecionales',
    color: '#fb923c',
    verb: 'envía fondos discrecionales a',
  },
  control: { label: 'Control', color: '#fbbf24', verb: 'audita / controla a' },
  influencia_externa: {
    label: 'Influencia externa',
    color: '#f472b6',
    verb: 'ejerce influencia sobre',
  },
});

const SUBTYPE_LABELS = Object.freeze({
  dependencia_organica: 'Dependencia orgánica',
  tutela_administrativa: 'Tutela administrativa',
  tutela_fiduciaria: 'Tutela fiduciaria',
  autarquia_institucional: 'Autarquía institucional',
  pacto_federal: 'Pacto federal',
  autonomia_federal: 'Autonomía federal',
  autonomia_municipal: 'Autonomía municipal',
  presupuesto_tesoro: 'Presupuesto del Tesoro',
  asignacion_fiduciaria: 'Asignación fiduciaria',
  recaudacion_propia: 'Recaudación propia',
  aportes_seguridad_social: 'Aportes de seguridad social',
  tasas_fiscalizacion: 'Tasas de fiscalización',
  coparticipacion_federal: 'Coparticipación federal',
  coparticipacion_municipal: 'Coparticipación municipal',
  tasas_municipales: 'Tasas municipales',
  credito_multilateral: 'Crédito multilateral',
  atn_discrecionales: 'ATN discrecionales',
  transferencias_no_automaticas: 'Transferencias no automáticas',
  obra_publica_discrecional: 'Obra pública discrecional',
  asistencia_financiera_provincial: 'Asistencia financiera provincial',
  transferencias_discrecionales_municipales: 'Transferencias discrecionales municipales',
  decretos_ampliacion_presupuestaria: 'Decretos de ampliación presupuestaria',
  reasignacion_partidas_art37: 'Reasignación de partidas (Art. 37)',
  gastos_reservados: 'Gastos reservados',
  pauta_y_comunicacion_oficial: 'Pauta y comunicación oficial',
  subsidios_energeticos_discrecionales: 'Subsidios energéticos discrecionales',
  subsidios_transporte_discrecionales: 'Subsidios al transporte discrecionales',
  transferencias_capital_obra: 'Transferencias de capital y obra',
  asignacion_extrapresupuestaria: 'Asignación extrapresupuestaria',
  creditos_bonificacion_tasa: 'Créditos y bonificación de tasa',
  proyectos_discrecionales_famp: 'Proyectos discrecionales FAMP',
  asistencia_social_directa: 'Asistencia social directa',
  refuerzos_universidades_programas: 'Refuerzos a universidades y programas',
  asistencia_financiera_tesoro: 'Asistencia financiera del Tesoro',
  inversion_y_prestamos_fgs: 'Inversión y préstamos del FGS',
  adelantos_transitorios_utilidades: 'Adelantos transitorios y utilidades',
  lineas_credito_subsidiadas: 'Líneas de crédito subsidiadas',
  planes_facilidades_reintegros: 'Planes de facilidades y reintegros',
  auditoria_interna: 'Auditoría interna',
  auditoria_externa: 'Auditoría externa',
  supervision_control: 'Supervisión de control',
  control_prevencion_lavado: 'Prevención de lavado (ALA/CFT)',
  normativa: 'Influencia normativa',
  financiera: 'Influencia financiera',
  tecnica: 'Asistencia técnica',
});

export function humanizeSubtype(subtipo) {
  if (!subtipo) return '';
  if (SUBTYPE_LABELS[subtipo]) return SUBTYPE_LABELS[subtipo];
  const clean = String(subtipo).replaceAll('_', ' ').trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export const TIPO_STYLES = Object.freeze({
  centralizado: { fill: '#0f172a', stroke: '#38bdf8' },
  descentralizado: { fill: '#0b2220', stroke: '#34d399' },
  desconcentrado: { fill: '#1e293b', stroke: '#94a3b8' },
  autarquico: { fill: '#172554', stroke: '#60a5fa' },
  fondo_fiduciario: { fill: '#064e3b', stroke: '#34d399' },
  organo_control: { fill: '#2a1d07', stroke: '#fbbf24' },
  fuente_recursos: { fill: '#052e16', stroke: '#4ade80' },
  jurisdiccion_provincial: { fill: '#0c2438', stroke: '#22d3ee' },
  organismo_provincial: { fill: '#112233', stroke: '#38bdf8' },
  municipio: { fill: '#172a24', stroke: '#2dd4bf' },
  externo: { fill: '#2d1226', stroke: '#f472b6' },
});

export const RULE_META = Object.freeze({
  BUCLE_CAPTURA_AUDITORIA: {
    label: 'Bucles de Captura de Auditoría',
    short: 'Captura de auditoría',
  },
  TRIANGULACION_OPACIDAD_FONDOS: {
    label: 'Triangulación / Opacidad Interna de Gastos',
    short: 'Opacidad interna',
  },
  PUNTO_CIEGO_CONTROL: {
    label: 'Puntos Ciegos de Control',
    short: 'Punto ciego',
  },
});

export const NIVEL_LABELS = Object.freeze({
  0: 'Nivel 0 · Estado Nacional',
  1: 'Nivel 1 · Poder / Ministerio Público',
  2: 'Nivel 2 · Presidencia / JGM / Ministerio / Control',
  3: 'Nivel 3 · Secretaría / Ente / Fuente',
  4: 'Nivel 4 · Subsecretaría / Dirección / UAI',
  5: 'Nivel 5 · Fondo Fiduciario / Programa',
  6: 'Nivel 6 · Unidad Ejecutora',
  99: 'Nivel 99 · Organismo Externo',
});

export const TIPO_LABELS = Object.freeze({
  centralizado: 'Centralizado',
  descentralizado: 'Descentralizado',
  desconcentrado: 'Desconcentrado',
  autarquico: 'Autárquico',
  fondo_fiduciario: 'Fondo fiduciario',
  organo_control: 'Órgano de control',
  fuente_recursos: 'Fuente de recursos',
  jurisdiccion_provincial: 'Provincia / Jurisdicción',
  organismo_provincial: 'Organismo provincial',
  municipio: 'Municipio / Ciudad',
  externo: 'Externo',
});

const SEVERIDAD_LABELS = Object.freeze({
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
});

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function renderSourceLinkHtml(fuenteUrl, label = 'Abrir norma oficial') {
  const safeUrl = sanitizeHttpUrl(fuenteUrl);
  if (!safeUrl) return '';
  return `<a class="source-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`;
}

/**
 * Selecciona los nodos de primer nivel institucional (arranque limpio tipo Mamushka):
 * los 3 Poderes, Ministerio Público y el BCRA (hijos institucionales directos de Estado Nacional).
 */
export function selectMacroNodes(allNodes) {
  const byId = new Map(allNodes.map((n) => [Number(n.id), n]));
  const root = allNodes.find((n) => Number(n.nivel_jerarquico) === 0);
  const rootId = root ? Number(root.id) : null;

  const selected = allNodes.filter((n) => {
    if (n.tipo === 'fuente_recursos') return false;
    if (Number(n.nivel_jerarquico) === 1) return true;
    if (rootId !== null && Number(n.nodo_padre_id) === rootId && n.tipo === 'autarquico') {
      return true;
    }
    return false;
  });

  if (selected.length > 0) return selected;
  return allNodes.filter((n) => {
    const parent = n.nodo_padre_id !== null ? byId.get(Number(n.nodo_padre_id)) : null;
    return !parent || Number(parent.nivel_jerarquico) === 0;
  });
}

/**
 * Resuelve el contenedor Mamushka exacto que muestra todos los nodos y aristas de una alerta.
 */
export function resolveAlertNavigationTarget(alerta, allNodes, allEdges) {
  const byId = new Map(allNodes.map((n) => [Number(n.id), n]));
  const involvedNodeIds = Array.from(new Set((alerta.nodos_involucrados || []).map(Number)));
  const involvedEdgeIds = Array.from(new Set((alerta.aristas_involucradas || []).map(Number)));
  const edgesById = new Map(allEdges.map((e) => [Number(e.id), e]));

  const candidateParents = Array.from(
    new Set(
      involvedNodeIds
        .map((id) => byId.get(id)?.nodo_padre_id)
        .filter((pid) => pid !== null && pid !== undefined && byId.has(Number(pid)))
        .map(Number)
    )
  ).sort((a, b) => (byId.get(b)?.nivel_jerarquico ?? 0) - (byId.get(a)?.nivel_jerarquico ?? 0));

  for (const containerId of candidateParents) {
    const childIds = new Set(
      allNodes
        .filter((n) => n.activo !== false && Number(n.nodo_padre_id) === containerId)
        .map((n) => Number(n.id))
    );
    if (childIds.size === 0) continue;

    const visibleIds = new Set(childIds);
    const visibleEdgeIds = new Set();

    for (const edge of allEdges) {
      const origIn = childIds.has(Number(edge.origen_id));
      const destIn = childIds.has(Number(edge.destino_id));
      if (origIn || destIn) {
        visibleEdgeIds.add(Number(edge.id));
        visibleIds.add(Number(edge.origen_id));
        visibleIds.add(Number(edge.destino_id));
      }
    }

    const allNodesCovered = involvedNodeIds.every((id) => visibleIds.has(id));
    const allEdgesCovered = involvedEdgeIds.every(
      (eid) => !edgesById.has(eid) || visibleEdgeIds.has(eid)
    );

    if (allNodesCovered && allEdgesCovered) {
      return { viewType: 'container', containerId };
    }
  }

  return { viewType: 'flat', containerId: null };
}

/**
 * Construye el modelo de nodos (anillo interior + anillo exterior de borde) y aristas
 * para el nivel actual, filtrando capas activas y evitando nodos desconectados.
 */
export function buildGraphLevelData({ viewType, allNodes, allEdges, subgrafo, activeLayers }) {
  const fullById = new Map(allNodes.map((n) => [Number(n.id), n]));
  const layersSet = activeLayers instanceof Set ? activeLayers : new Set(Object.keys(LAYER_META));

  if (viewType === 'flat') {
    const nodes = allNodes.map((n) => ({
      ...n,
      id: Number(n.id),
      isExternalContext: Number(n.nivel_jerarquico) === 99 || n.tipo === 'fuente_recursos',
      isParentContainer: false,
      childCount: Number(n.cantidad_hijos || 0),
    }));
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = allEdges
      .filter((e) => layersSet.has(e.capa) && nodeIds.has(Number(e.origen_id)) && nodeIds.has(Number(e.destino_id)))
      .map((e) => ({ ...e, id: Number(e.id), source: Number(e.origen_id), target: Number(e.destino_id), isBorderEdge: false }));
    return { nodes, edges };
  }

  // En vista contenedor (Mamushka) o raíz (Estado Nacional id=1)
  const containerId = subgrafo ? Number(subgrafo.contenedor.id) : null;
  const isRootContainer = subgrafo && Number(subgrafo.contenedor.nivel_jerarquico) === 0;

  // En nivel raíz, los nodos `fuente_recursos` se tratan como contexto exterior (solo aparecen si tienen arista activa)
  const rawChildren = subgrafo ? subgrafo.nodos || [] : selectMacroNodes(allNodes);
  const internalNodes = rawChildren
    .filter((n) => !(isRootContainer && n.tipo === 'fuente_recursos'))
    .map((n) => ({
      ...n,
      id: Number(n.id),
      isExternalContext: false,
      isParentContainer: false,
      childCount: Number(n.cantidad_hijos || 0),
    }));

  const internalIds = new Set(internalNodes.map((n) => n.id));
  const candidateEdges = [];
  const seenEdgeIds = new Set();

  if (subgrafo) {
    for (const e of subgrafo.aristas_internas || []) {
      const id = Number(e.id);
      if (seenEdgeIds.has(id)) continue;
      seenEdgeIds.add(id);
      candidateEdges.push({ ...e, id, isBorderEdge: false });
    }
    for (const e of subgrafo.aristas_borde || []) {
      const id = Number(e.id);
      if (seenEdgeIds.has(id)) continue;
      seenEdgeIds.add(id);
      candidateEdges.push({ ...e, id, isBorderEdge: true });
    }
  } else {
    for (const e of allEdges) {
      const origIn = internalIds.has(Number(e.origen_id));
      const destIn = internalIds.has(Number(e.destino_id));
      if (!origIn && !destIn) continue;
      candidateEdges.push({ ...e, id: Number(e.id), isBorderEdge: origIn !== destIn });
    }
  }

  // Construir ancestros por nodo para encapsular estrictamente el árbol Mamushka:
  // si X está en el anillo interior y Y es descendiente estricto de X, las aristas
  // entre X e Y pertenecen al INTERIOR de X (se ven al hacer doble clic en X),
  // no como "actores externos de borde" en el nivel superior.
  const isStrictDescendantOf = (candidateId, ancestorId) => {
    let curr = fullById.get(Number(candidateId));
    const seen = new Set();
    while (curr && curr.nodo_padre_id !== null && !seen.has(Number(curr.id))) {
      seen.add(Number(curr.id));
      const pid = Number(curr.nodo_padre_id);
      if (pid === Number(ancestorId)) return true;
      curr = fullById.get(pid);
    }
    return false;
  };

  // Solo conservar aristas activas que toquen al menos un nodo interno
  const visibleEdges = candidateEdges.filter((e) => {
    if (!layersSet.has(e.capa)) return false;
    const origId = Number(e.origen_id);
    const destId = Number(e.destino_id);
    const origIn = internalIds.has(origId);
    const destIn = internalIds.has(destId);
    if (!origIn && !destIn) return false;
    // Ocultar flecha redundante de `Estado Nacional -> Poder` cuando estamos DENTRO de Estado Nacional
    if (isRootContainer && e.capa === 'jerarquia' && origId === containerId) return false;
    // Encapsulación Mamushka: no filtrar hijos/descendientes propios hacia afuera como "borde"
    if (origIn && !destIn && isStrictDescendantOf(destId, origId)) return false;
    if (destIn && !origIn && isStrictDescendantOf(origId, destId)) return false;
    return true;
  });

  // Agregar únicamente los actores externos/borde conectados por las aristas visibles
  const externalMap = new Map();
  for (const e of visibleEdges) {
    for (const endId of [Number(e.origen_id), Number(e.destino_id)]) {
      if (internalIds.has(endId) || externalMap.has(endId)) continue;
      const full = fullById.get(endId) || e.nodo_externo;
      if (!full) continue;
      externalMap.set(endId, {
        ...full,
        id: endId,
        isExternalContext: true,
        isParentContainer: containerId !== null && endId === containerId,
        childCount: Number(full.cantidad_hijos || 0),
      });
    }
  }

  const nodes = [...internalNodes, ...Array.from(externalMap.values())];
  const validIds = new Set(nodes.map((n) => n.id));
  const edges = visibleEdges
    .filter((e) => validIds.has(Number(e.origen_id)) && validIds.has(Number(e.destino_id)))
    .map((e) => ({
      ...e,
      id: Number(e.id),
      source: Number(e.origen_id),
      target: Number(e.destino_id),
      isBorderEdge: !(internalIds.has(Number(e.origen_id)) && internalIds.has(Number(e.destino_id))),
    }));

  return { nodes, edges };
}

function computeEdgeGeometry(d, { wideAlertLanes = false } = {}) {
  const s = d.source;
  const t = d.target;
  const sx = s.x;
  const sy = s.y;
  const tx = t.x;
  const ty = t.y;
  const rS = s._r ?? (s.isExternalContext ? 21 : 28);
  const rT = t._r ?? (t.isExternalContext ? 21 : 28);

  if (s.id === t.id) {
    return {
      path: `M ${sx + 15},${sy - 15} C ${sx + 56},${sy - 56} ${sx + 56},${sy + 26} ${sx + 18},${sy + 12}`,
      midX: sx + 48,
      midY: sy - 10,
    };
  }

  // Eje canónico (menor ID -> mayor ID) para que aristas opuestas (A->B y B->A)
  // usen siempre la misma normal y corran en carriles paralelos tipo "highway" sin superponerse jamás.
  const aIsSource = Number(s.id) < Number(t.id);
  const ax = aIsSource ? sx : tx;
  const ay = aIsSource ? sy : ty;
  const bx = aIsSource ? tx : sx;
  const by = aIsSource ? ty : sy;

  const cdx = bx - ax;
  const cdy = by - ay;
  const dist = Math.hypot(cdx, cdy) || 1;
  const nx = -cdy / dist;
  const ny = cdx / dist;

  const ux = (tx - sx) / dist;
  const uy = (ty - sy) / dist;

  const total = d.parallelTotal || 1;
  const idx = d.parallelIndex || 0;
  const centered = idx - (total - 1) / 2;

  const maxSafeOffset = Math.max(7, Math.min(rS, rT) * (wideAlertLanes ? 0.82 : 0.68));
  const idealStep = wideAlertLanes
    ? total <= 3
      ? 18
      : 13
    : total <= 2
      ? 12
      : total <= 4
        ? 10
        : 8;
  const lane = Math.max(-maxSafeOffset, Math.min(maxSafeOffset, centered * idealStep));

  const chordS = Math.sqrt(Math.max(9, rS * rS - lane * lane));
  const chordT = Math.sqrt(Math.max(9, rT * rT - lane * lane));
  const startGap = 3;
  const endGap = 10;

  const x1 = sx + nx * lane + ux * (chordS + startGap);
  const y1 = sy + ny * lane + uy * (chordS + startGap);
  const x2 = tx + nx * lane - ux * (chordT + endGap);
  const y2 = ty + ny * lane - uy * (chordT + endGap);

  // Cuando hay una alerta forense abierta con múltiples aristas paralelas, damos una leve
  // apertura simétrica en el centro para que los medallones (pirámide, $, ojo) tengan aire limpio.
  const needsBow = (wideAlertLanes && total >= 2) || total >= 4;
  if (!needsBow) {
    return {
      path: `M${x1},${y1}L${x2},${y2}`,
      midX: (x1 + x2) / 2,
      midY: (y1 + y2) / 2,
    };
  }

  const extraBow = wideAlertLanes ? centered * 24 : centered * 11;
  const cxCtrl = (x1 + x2) / 2 + nx * extraBow;
  const cyCtrl = (y1 + y2) / 2 + ny * extraBow;
  // Punto medio exacto de una curva cuadrática Bézier en t = 0.5: 0.25*P0 + 0.5*C + 0.25*P1
  return {
    path: `M${x1},${y1} Q${cxCtrl},${cyCtrl} ${x2},${y2}`,
    midX: 0.25 * x1 + 0.5 * cxCtrl + 0.25 * x2,
    midY: 0.25 * y1 + 0.5 * cyCtrl + 0.25 * y2,
  };
}

function appendLayerGlyph(container, capa, color) {
  const g = container
    .append('g')
    .attr('fill', 'none')
    .attr('stroke', color)
    .attr('stroke-width', 1.65)
    .attr('stroke-linecap', 'round')
    .attr('stroke-linejoin', 'round');

  if (capa === 'jerarquia') {
    // Pirámide jerárquica
    g.append('path').attr('d', 'M0,-5 L5.2,4.2 H-5.2 Z');
    g.append('path').attr('d', 'M-2.3,0.8 H2.3');
  } else if (capa === 'fondos') {
    // Signo $
    g.append('path').attr('d', 'M0,-5.4 V5.4');
    g.append('path').attr(
      'd',
      'M3,-2.9 C2.6,-4.4 -2.8,-4.5 -2.8,-2.2 C-2.8,-0.2 3,-0.1 3,2.2 C3,4.5 -2.6,4.6 -3,2.8'
    );
  } else if (capa === 'fondos_discrecionales') {
    // Signo $! discrecional
    g.append('path').attr('d', 'M-1.8,-5.2 V5.2');
    g.append('path').attr(
      'd',
      'M0.8,-2.9 C0.4,-4.2 -4.2,-4.3 -4.2,-2.1 C-4.2,-0.2 0.8,-0.1 0.8,2.1 C0.8,4.3 -4,4.4 -4.4,2.7'
    );
    g.append('path').attr('d', 'M4.2,-4.4 V1.2');
    g.append('circle').attr('cx', 4.2).attr('cy', 3.7).attr('r', 0.85).attr('fill', color).attr('stroke', 'none');
  } else if (capa === 'control') {
    // Ojo de vigilancia / auditoría
    g.append('path').attr('d', 'M-5.6,0 Q0,-4.8 5.6,0 Q0,4.8 -5.6,0 Z');
    g.append('circle').attr('cx', 0).attr('cy', 0).attr('r', 1.75);
  } else {
    // Globo de influencia externa
    g.append('circle').attr('cx', 0).attr('cy', 0).attr('r', 4.8);
    g.append('ellipse').attr('cx', 0).attr('cy', 0).attr('rx', 2.2).attr('ry', 4.8);
    g.append('path').attr('d', 'M-4.6,0 H4.6');
  }
}

// ============================================================================
// CONTROLADOR D3 + API + AUDITORÍA FORENSE
// ============================================================================
class MapaEstadoD3App {
  constructor(apiBase = DEFAULT_API_BASE) {
    this.apiBase = apiBase;
    this.svg = null;
    this.gMain = null;
    this.zoomBehavior = null;
    this.simulation = null;
    this.simNodes = [];
    this.simEdges = [];
    this.linkSel = null;
    this.nodeSel = null;

    this.state = {
      mode: 'exploracion', // 'exploracion' | 'auditoria'
      viewType: 'container', // 'container' | 'flat'
      rootId: 1,
      currentContainerId: 1,
      currentSubgrafo: null,
      allNodes: [],
      allEdges: [],
      nodesById: new Map(),
      edgesById: new Map(),
      activeLayers: new Set([
        'jerarquia',
        'fondos',
        'fondos_discrecionales',
        'control',
        'influencia_externa',
      ]),
      auditReport: null,
      selectedAlertId: null,
      selectedNodeId: null,
      selectedEdgeId: null,
    };

    this.dom = this.collectDom();
    this.toastTimer = null;
  }

  collectDom() {
    return {
      svgEl: document.getElementById('graph-svg'),
      connectionStatus: document.getElementById('connection-status'),
      breadcrumbList: document.getElementById('breadcrumb-list'),
      btnModeExploracion: document.getElementById('btn-mode-exploracion'),
      btnModeAuditoria: document.getElementById('btn-mode-auditoria'),
      auditBadge: document.getElementById('audit-badge'),
      btnUpLevel: document.getElementById('btn-up-level'),
      searchInput: document.getElementById('search-input'),
      searchResults: document.getElementById('search-results'),
      btnOpenModal: document.getElementById('btn-open-modal'),
      layerCheckboxes: Array.from(document.querySelectorAll('.layer-toggle input[type="checkbox"]')),
      btnZoomIn: document.getElementById('btn-zoom-in'),
      btnZoomOut: document.getElementById('btn-zoom-out'),
      btnFit: document.getElementById('btn-fit'),
      btnToggleFlat: document.getElementById('btn-toggle-flat'),
      labelToggleFlat: document.getElementById('label-toggle-flat'),
      viewStats: document.getElementById('view-stats'),
      currentLevelTag: document.getElementById('current-level-tag'),
      stageBanner: document.getElementById('stage-banner'),
      stageBannerText: document.getElementById('stage-banner-text'),
      btnRetryLoad: document.getElementById('btn-retry-load'),
      tooltip: document.getElementById('graph-tooltip'),
      panelExploracion: document.getElementById('panel-exploracion'),
      panelAuditoria: document.getElementById('panel-auditoria'),
      inspectorContent: document.getElementById('inspector-content'),
      auditSummary: document.getElementById('audit-summary'),
      auditDetail: document.getElementById('audit-detail'),
      auditGroups: document.getElementById('audit-groups'),
      btnClearAlert: document.getElementById('btn-clear-alert'),
      btnRefreshAudit: document.getElementById('btn-refresh-audit'),
      // Modal
      modalBackdrop: document.getElementById('modal-backdrop'),
      btnCloseModal: document.getElementById('btn-close-modal'),
      tabOrganismo: document.getElementById('tab-organismo'),
      tabRelacion: document.getElementById('tab-relacion'),
      modalFeedback: document.getElementById('modal-feedback'),
      formOrganismo: document.getElementById('form-organismo'),
      formRelacion: document.getElementById('form-relacion'),
      orgNivel: document.getElementById('org-nivel'),
      orgTipo: document.getElementById('org-tipo'),
      orgPadre: document.getElementById('org-padre'),
      relOrigen: document.getElementById('rel-origen'),
      relDestino: document.getElementById('rel-destino'),
      toast: document.getElementById('toast'),
    };
  }

  async init() {
    this.initSvg();
    this.bindEvents();
    await this.loadInitialData();
  }

  initSvg() {
    if (typeof window.d3 === 'undefined') {
      this.showStageError('No se pudo cargar D3.js desde CDN. Verificá tu conexión a internet.');
      return;
    }

    this.svg = window.d3.select('#graph-svg');
    this.svg.selectAll('*').remove();

    const defs = this.svg.append('defs');
    const markerEntries = [
      ...Object.entries(LAYER_META).map(([k, v]) => [k, v.color]),
      ['audit', '#ef4444'],
    ];

    for (const [key, color] of markerEntries) {
      defs
        .append('marker')
        .attr('id', `arrow-${key}`)
        .attr('viewBox', '0 -4.5 9.5 9')
        .attr('refX', 0.5)
        .attr('refY', 0)
        .attr('markerWidth', 9)
        .attr('markerHeight', 8)
        .attr('markerUnits', 'userSpaceOnUse')
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-3.8 L8.5,0 L0,3.8 Z')
        .attr('fill', color);
    }

    this.gMain = this.svg.append('g').attr('class', 'main-container');

    this.zoomBehavior = window.d3
      .zoom()
      .scaleExtent([0.22, 3.2])
      .on('zoom', (event) => {
        this.gMain.attr('transform', event.transform);
      });

    this.svg
      .call(this.zoomBehavior)
      .on('dblclick.zoom', null)
      .on('click', () => {
        if (this.state.mode === 'exploracion') {
          this.state.selectedNodeId = null;
          this.state.selectedEdgeId = null;
          this.applyExplorationFocus();
          this.renderEmptyInspector();
        }
      });
  }

  bindEvents() {
    this.dom.btnModeExploracion.addEventListener('click', () => this.setMode('exploracion'));
    this.dom.btnModeAuditoria.addEventListener('click', () => this.setMode('auditoria'));
    this.dom.btnUpLevel.addEventListener('click', () => this.navigateUp());
    this.dom.btnRetryLoad.addEventListener('click', () => this.loadInitialData());
    this.dom.btnRefreshAudit.addEventListener('click', () => this.loadAuditReport({ force: true }));
    this.dom.btnClearAlert.addEventListener('click', () => {
      this.state.selectedAlertId = null;
      this.renderAuditSidebar();
      this.applyVisualState();
    });

    this.dom.btnToggleFlat.addEventListener('click', () => {
      if (this.state.viewType === 'flat') {
        this.enterContainer(this.state.rootId);
      } else {
        this.showFlatView();
      }
    });

    for (const cb of this.dom.layerCheckboxes) {
      cb.addEventListener('change', () => {
        const layer = cb.value;
        const label = cb.closest('.layer-toggle');
        if (cb.checked) {
          this.state.activeLayers.add(layer);
          label?.classList.remove('is-off');
        } else {
          this.state.activeLayers.delete(layer);
          label?.classList.add('is-off');
        }
        this.renderCurrentGraph();
      });
    }

    this.dom.btnZoomIn.addEventListener('click', () => {
      this.svg.transition().duration(200).call(this.zoomBehavior.scaleBy, 1.3);
    });
    this.dom.btnZoomOut.addEventListener('click', () => {
      this.svg.transition().duration(200).call(this.zoomBehavior.scaleBy, 0.76);
    });
    this.dom.btnFit.addEventListener('click', () => this.fitToNodes(this.simNodes));

    // Buscador rápido
    this.dom.searchInput.addEventListener('input', () => this.handleSearchInput());
    document.addEventListener('click', (evt) => {
      if (!this.dom.searchInput.contains(evt.target) && !this.dom.searchResults.contains(evt.target)) {
        this.dom.searchResults.hidden = true;
      }
    });

    // Modal
    this.dom.btnOpenModal.addEventListener('click', () => this.openModal('organismo'));
    this.dom.btnCloseModal.addEventListener('click', () => this.closeModal());
    this.dom.modalBackdrop.addEventListener('click', (evt) => {
      if (evt.target === this.dom.modalBackdrop) this.closeModal();
    });
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeModal());
    });
    document.addEventListener('keydown', (evt) => {
      if (evt.key === 'Escape' && !this.dom.modalBackdrop.hidden) this.closeModal();
    });
    this.dom.tabOrganismo.addEventListener('click', () => this.switchModalTab('organismo'));
    this.dom.tabRelacion.addEventListener('click', () => this.switchModalTab('relacion'));

    this.dom.orgTipo.addEventListener('change', () => {
      if (this.dom.orgTipo.value === 'externo') {
        this.dom.orgNivel.value = '99';
        this.dom.orgPadre.value = '';
      } else if (this.dom.orgNivel.value === '99') {
        this.dom.orgNivel.value = '3';
      }
    });
    this.dom.orgNivel.addEventListener('change', () => {
      if (this.dom.orgNivel.value === '0') {
        this.dom.orgPadre.value = '';
        if (this.dom.orgTipo.value === 'externo') this.dom.orgTipo.value = 'centralizado';
      } else if (this.dom.orgNivel.value === '99') {
        this.dom.orgTipo.value = 'externo';
        this.dom.orgPadre.value = '';
      } else if (this.dom.orgTipo.value === 'externo') {
        this.dom.orgTipo.value = 'centralizado';
      }
    });

    this.dom.formOrganismo.addEventListener('submit', (evt) => this.handleOrganismoSubmit(evt));
    this.dom.formRelacion.addEventListener('submit', (evt) => this.handleRelacionSubmit(evt));

    window.addEventListener('resize', () => {
      if (this.simNodes.length > 0) this.fitToNodes(this.simNodes, 120);
    });
  }

  // --------------------------------------------------------------------------
  // CAPA DE RED
  // --------------------------------------------------------------------------
  async apiRequest(endpoint, options = {}) {
    const response = await fetch(`${this.apiBase}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const details = Array.isArray(payload.detalles) ? ` ${payload.detalles.join(' ')}` : '';
      throw new Error((payload.error || `Error HTTP ${response.status}`) + details);
    }
    return payload;
  }

  async loadInitialData() {
    this.setConnectionStatus('loading', 'Cargando...');
    this.hideStageError();
    try {
      await this.refreshFullGraph();
      const rootNode = this.state.allNodes.find((n) => Number(n.nivel_jerarquico) === 0);
      this.state.rootId = rootNode ? Number(rootNode.id) : Number(this.state.allNodes[0]?.id || 1);

      this.setConnectionStatus(
        'ok',
        `API · ${this.state.allNodes.length} organismos · ${this.state.allEdges.length} relaciones`
      );
      await this.enterContainer(this.state.rootId, { inspectContainer: false });
      this.renderEmptyInspector();
      this.loadAuditReport({ silent: true });
    } catch (err) {
      this.setConnectionStatus('error', 'Sin conexión');
      this.showStageError(`No se pudo conectar a la API (${err.message}).`);
    }
  }

  async refreshFullGraph() {
    const data = await this.apiRequest('/api/grafo');
    this.state.allNodes = data.nodos || [];
    this.state.allEdges = data.aristas || [];
    this.state.nodesById = new Map(this.state.allNodes.map((n) => [Number(n.id), n]));
    this.state.edgesById = new Map(this.state.allEdges.map((e) => [Number(e.id), e]));
    this.populateModalSelects();
  }

  async loadAuditReport({ force = false, silent = false } = {}) {
    if (!force && this.state.auditReport && silent) return this.state.auditReport;
    try {
      const report = await this.apiRequest('/api/auditoria/alertas');
      this.state.auditReport = report;
      this.dom.auditBadge.textContent = String(report.resumen?.total_alertas ?? 0);
      this.dom.auditBadge.hidden = false;
      if (this.state.mode === 'auditoria') {
        this.renderAuditSidebar();
        this.applyVisualState();
      }
      return report;
    } catch (err) {
      if (!silent) this.showStageError(`Error al ejecutar auditoría: ${err.message}`);
      return null;
    }
  }

  // --------------------------------------------------------------------------
  // NAVEGACIÓN MAMUSHKA + RENDER D3.JS
  // --------------------------------------------------------------------------
  async enterContainer(organismoId, { inspectContainer = true } = {}) {
    this.hideStageError();
    try {
      const subgrafo = await this.apiRequest(`/api/organismos/${organismoId}/subgrafo`);
      this.state.viewType = 'container';
      this.state.currentContainerId = Number(organismoId);
      this.state.currentSubgrafo = subgrafo;
      this.state.selectedNodeId = null;
      this.state.selectedEdgeId = null;
      this.dom.labelToggleFlat.textContent = 'Todo plano';

      this.renderBreadcrumbs();
      this.renderCurrentGraph();

      if (inspectContainer && this.state.mode === 'exploracion') {
        this.renderInspectorForNode(Number(organismoId));
      }
    } catch (err) {
      this.showStageError(`No se pudo cargar el subgrafo #${organismoId}: ${err.message}`);
    }
  }

  showFlatView() {
    this.state.viewType = 'flat';
    this.state.currentContainerId = null;
    this.state.currentSubgrafo = null;
    this.state.selectedNodeId = null;
    this.state.selectedEdgeId = null;
    this.dom.labelToggleFlat.textContent = 'Volver a Mamushka';
    this.renderBreadcrumbs();
    this.renderCurrentGraph();
  }

  navigateUp() {
    if (this.state.viewType === 'flat') {
      this.enterContainer(this.state.rootId, { inspectContainer: false });
      return;
    }
    const curr = this.state.currentSubgrafo?.contenedor;
    if (!curr || curr.nodo_padre_id === null) return;
    this.enterContainer(Number(curr.nodo_padre_id));
  }

  renderCurrentGraph() {
    if (!this.svg || !this.gMain) return;

    const { nodes, edges } = buildGraphLevelData({
      viewType: this.state.viewType,
      allNodes: this.state.allNodes,
      allEdges: this.state.allEdges,
      subgrafo: this.state.currentSubgrafo,
      activeLayers: this.state.activeLayers,
    });

    // Contadores por capa sobre las aristas del nivel (independiente del filtro)
    this.updateLayerCounters();

    const width = this.dom.svgEl.clientWidth || 960;
    const height = this.dom.svgEl.clientHeight || 640;
    const cx = width / 2;
    const cy = height / 2;

    const internal = nodes.filter((n) => !n.isExternalContext);
    const external = nodes.filter((n) => n.isExternalContext);

    const innerRadius = internal.length <= 1 ? 0 : Math.min(width, height) * (internal.length > 8 ? 0.3 : 0.23);
    const outerRadius = Math.min(width, height) * (external.length > 8 ? 0.48 : 0.42);

    this.simNodes = [
      ...internal.map((n, i) => {
        const angle = (i / Math.max(internal.length, 1)) * 2 * Math.PI - Math.PI / 2;
        const r = (n.sigla || '').length >= 9 ? 31 : 27;
        return { ...n, _r: r, x: cx + innerRadius * Math.cos(angle), y: cy + innerRadius * Math.sin(angle) };
      }),
      ...external.map((n, i) => {
        const angle = (i / Math.max(external.length, 1)) * 2 * Math.PI - Math.PI / 6;
        const r = (n.sigla || '').length >= 9 ? 25 : 21;
        return { ...n, _r: r, x: cx + outerRadius * Math.cos(angle), y: cy + outerRadius * Math.sin(angle) };
      }),
    ];

    // Calcular índices de paralelismo determinísticos (agrupando por par y ordenando por dirección y capa)
    const pairGroups = new Map();
    for (const e of edges) {
      const key = [Number(e.source), Number(e.target)].sort((a, b) => a - b).join('--');
      if (!pairGroups.has(key)) pairGroups.set(key, []);
      pairGroups.get(key).push(e);
    }
    this.simEdges = [];
    for (const group of pairGroups.values()) {
      group.sort(
        (a, b) =>
          (Number(a.source) < Number(a.target) ? 0 : 1) -
            (Number(b.source) < Number(b.target) ? 0 : 1) ||
          String(a.capa).localeCompare(String(b.capa)) ||
          Number(a.id) - Number(b.id)
      );
      group.forEach((e, idx) => {
        this.simEdges.push({ ...e, parallelTotal: group.length, parallelIndex: idx });
      });
    }

    this.gMain.selectAll('*').remove();

    const linkGroup = this.gMain.append('g').attr('class', 'links');
    this.edgeGroupSel = linkGroup
      .selectAll('g.edge-group')
      .data(this.simEdges, (d) => d.id)
      .enter()
      .append('g')
      .attr('class', 'edge-group')
      .on('click', (event, d) => {
        event.stopPropagation();
        this.state.selectedEdgeId = d.id;
        this.state.selectedNodeId = null;
        this.applyVisualState();
        if (this.state.mode === 'exploracion') {
          this.renderInspectorForEdge(d.id);
        }
      })
      .on('mouseover', (event, d) => this.showEdgeTooltip(event, d))
      .on('mousemove', (event) => this.moveTooltip(event))
      .on('mouseout', () => this.hideTooltip());

    this.edgeHitSel = this.edgeGroupSel.append('path').attr('class', 'edge-hit-path');

    this.edgeHaloSel = this.edgeGroupSel
      .append('path')
      .attr('class', 'edge-audit-halo')
      .style('display', 'none');

    this.linkSel = this.edgeGroupSel
      .append('path')
      .attr('class', 'edge-path')
      .attr('stroke', (d) => LAYER_META[d.capa]?.color || '#64748b')
      .attr('stroke-width', (d) => 1.35 + Number(d.peso_influencia || 3) * 0.25)
      .attr('stroke-opacity', 0.85)
      .attr('stroke-dasharray', (d) =>
        d.capa === 'fondos_discrecionales'
          ? '8,4'
          : d.capa === 'influencia_externa'
            ? '6,3'
            : d.capa === 'control'
              ? '3,3'
              : null
      )
      .attr('marker-end', (d) => `url(#arrow-${d.capa})`)
      .style('pointer-events', 'none');

    // Medallón SVG con el ícono de la capa (pirámide, $, $!, ojo, globo) en el punto medio
    this.edgeBadgeSel = this.edgeGroupSel
      .append('g')
      .attr('class', 'edge-icon-badge')
      .style('display', 'none');

    this.edgeBadgeSel.each(function (d) {
      const badge = window.d3.select(this);
      const color = LAYER_META[d.capa]?.color || '#94a3b8';
      badge
        .append('circle')
        .attr('r', 12)
        .attr('fill', 'rgba(239, 68, 68, 0.28)')
        .attr('stroke', 'none');
      badge
        .append('circle')
        .attr('r', 10)
        .attr('fill', '#020617')
        .attr('stroke', color)
        .attr('stroke-width', 1.8);
      appendLayerGlyph(badge, d.capa, color);
    });

    const nodeGroup = this.gMain.append('g').attr('class', 'nodes');
    this.nodeSel = nodeGroup
      .selectAll('g')
      .data(this.simNodes, (d) => d.id)
      .enter()
      .append('g')
      .attr('class', 'node-group')
      .call(
        window.d3
          .drag()
          .on('start', (event, d) => {
            if (!event.active && this.simulation) this.simulation.alphaTarget(0.22).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active && this.simulation) this.simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      )
      .on('click', (event, d) => {
        event.stopPropagation();
        this.state.selectedNodeId = d.id;
        this.state.selectedEdgeId = null;
        this.applyVisualState();
        if (this.state.mode === 'exploracion') {
          this.renderInspectorForNode(d.id);
        }
      })
      .on('dblclick', (event, d) => {
        event.stopPropagation();
        if (d.childCount > 0) {
          this.enterContainer(d.id);
        } else if (d.isExternalContext && d.nodo_padre_id !== null) {
          this.enterContainer(Number(d.nodo_padre_id));
        } else {
          this.showToast(`${d.sigla || d.nombre} no contiene suborganismos internos.`);
        }
      })
      .on('mouseover', (event, d) => this.showNodeTooltip(event, d))
      .on('mousemove', (event) => this.moveTooltip(event))
      .on('mouseout', () => this.hideTooltip());

    // Anillo pulsante Mamushka en nodos contenedores
    this.nodeSel
      .filter((d) => d.childCount > 0 && !d.isExternalContext)
      .append('circle')
      .attr('r', (d) => (d._r || 27) + 6)
      .attr('fill', 'none')
      .attr('stroke', (d) => TIPO_STYLES[d.tipo]?.stroke || '#38bdf8')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,3')
      .attr('class', 'pulse-ring');

    // Círculo principal
    this.nodeSel
      .append('circle')
      .attr('class', 'node-circle')
      .attr('r', (d) => d._r || (d.isExternalContext ? 21 : 27))
      .attr('fill', (d) => TIPO_STYLES[d.tipo]?.fill || '#0f172a')
      .attr('stroke', (d) => TIPO_STYLES[d.tipo]?.stroke || '#64748b')
      .attr('stroke-width', (d) => (d.isExternalContext ? 1.6 : 2.3))
      .attr('stroke-dasharray', (d) => (d.isExternalContext ? '3,2' : null));

    // Sigla dentro del círculo (sin truncar siglas reales como PROVINCIAS)
    this.nodeSel
      .append('text')
      .attr('class', 'node-sigla-text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('fill', '#f8fafc')
      .attr('font-size', (d) => {
        const s = d.sigla || d.nombre;
        if (s.length >= 10) return '8.6px';
        if (s.length >= 8) return '9.2px';
        return d.isExternalContext ? '9.5px' : '10.8px';
      })
      .attr('font-weight', '700')
      .text((d) => {
        const s = d.sigla || d.nombre;
        return s.length > 11 ? `${s.slice(0, 10)}…` : s;
      });

    // Nombre debajo del círculo (con halo oscuro para que ninguna flecha corte el texto)
    this.nodeSel
      .append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => (d._r || 27) + 17)
      .attr('fill', (d) => (d.isExternalContext ? '#cbd5e1' : '#f1f5f9'))
      .attr('font-size', '11.5px')
      .attr('font-weight', (d) => (d.isExternalContext ? '500' : '600'))
      .text((d) => (d.nombre.length > 26 ? `${d.nombre.slice(0, 24)}…` : d.nombre));

    // Badge +N en esquina superior derecha
    const badge = this.nodeSel
      .filter((d) => d.childCount > 0)
      .append('g')
      .attr('transform', (d) => {
        const offset = Math.round((d._r || 27) * 0.76);
        return `translate(${offset}, ${-offset})`;
      });

    badge
      .append('rect')
      .attr('x', -12)
      .attr('y', -9)
      .attr('width', 24)
      .attr('height', 17)
      .attr('rx', 8.5)
      .attr('fill', '#0284c7')
      .attr('stroke', '#020617')
      .attr('stroke-width', 1.5);

    badge
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.3em')
      .attr('fill', '#ffffff')
      .attr('font-size', '9.5px')
      .attr('font-weight', '700')
      .text((d) => `+${d.childCount}`);

    if (this.simulation) this.simulation.stop();

    const chargeStrength = this.state.viewType === 'flat' ? -360 : -620;
    const linkDistance = this.state.viewType === 'flat' ? 140 : 185;

    this.simulation = window.d3
      .forceSimulation(this.simNodes)
      .force(
        'link',
        window.d3
          .forceLink(this.simEdges)
          .id((d) => d.id)
          .distance(linkDistance)
          .strength(0.22)
      )
      .force('charge', window.d3.forceManyBody().strength(chargeStrength))
      .force(
        'collide',
        window.d3
          .forceCollide()
          .radius((d) => (d.isExternalContext ? 50 : 66))
          .iterations(3)
      )
      .force('center', window.d3.forceCenter(cx, cy).strength(0.06))
      .on('tick', () => {
        this.updateEdgeGeometries();
        this.nodeSel.attr('transform', (d) => `translate(${d.x},${d.y})`);
      });

    // Ejecutar 70 ticks iniciales de pre-estabilización para evitar saltos bruscos y encuadrar limpio
    for (let i = 0; i < 70; i++) this.simulation.tick();
    this.updateEdgeGeometries();
    this.nodeSel.attr('transform', (d) => `translate(${d.x},${d.y})`);
    this.simulation.alpha(0.18).restart();

    this.dom.viewStats.textContent = `${this.simNodes.length} nodos · ${this.simEdges.length} aristas`;
    this.applyVisualState();
    this.fitToNodes(this.simNodes, 260);
  }

  fitToNodes(nodesList, duration = 280) {
    if (!this.svg || !nodesList || nodesList.length === 0) return;
    const width = this.dom.svgEl.clientWidth || 960;
    const height = this.dom.svgEl.clientHeight || 640;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodesList) {
      if (typeof n.x !== 'number' || typeof n.y !== 'number') continue;
      const r = (n._r || 27) + 26;
      if (n.x - r < minX) minX = n.x - r;
      if (n.x + r > maxX) maxX = n.x + r;
      if (n.y - r < minY) minY = n.y - r;
      if (n.y + r + 16 > maxY) maxY = n.y + r + 16;
    }
    if (!Number.isFinite(minX)) return;

    const padTop = width > 720 ? 84 : 112;
    const padBottom = width > 720 ? 74 : 68;
    const padSide = 44;
    const availW = Math.max(200, width - padSide * 2);
    const availH = Math.max(200, height - padTop - padBottom);
    const graphW = Math.max(120, maxX - minX);
    const graphH = Math.max(120, maxY - minY);
    const scale = Math.min(1.35, Math.max(0.32, Math.min(availW / graphW, availH / graphH)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const centerX = padSide + availW / 2;
    const centerY = padTop + availH / 2;
    const tx = centerX - midX * scale;
    const ty = centerY - midY * scale;

    this.svg
      .transition()
      .duration(duration)
      .call(this.zoomBehavior.transform, window.d3.zoomIdentity.translate(tx, ty).scale(scale));
  }

  updateEdgeGeometries() {
    if (!this.edgeGroupSel) return;
    const wideAlertLanes =
      this.state.mode === 'auditoria' && Boolean(this.state.selectedAlertId);
    const geomById = new Map();
    for (const d of this.simEdges) {
      geomById.set(d.id, computeEdgeGeometry(d, { wideAlertLanes }));
    }
    this.edgeHitSel.attr('d', (d) => geomById.get(d.id).path);
    this.edgeHaloSel.attr('d', (d) => geomById.get(d.id).path);
    this.linkSel.attr('d', (d) => geomById.get(d.id).path);
    this.edgeBadgeSel.attr('transform', (d) => {
      const g = geomById.get(d.id);
      return `translate(${g.midX},${g.midY})`;
    });
  }

  applyVisualState() {
    if (!this.nodeSel || !this.linkSel) return;

    if (this.state.mode === 'auditoria') {
      this.applyAuditHighlighting();
    } else {
      this.applyExplorationFocus();
    }
    this.updateEdgeGeometries();
  }

  applyExplorationFocus() {
    const selNode = this.state.selectedNodeId;
    const selEdge = this.state.selectedEdgeId;

    const connectedNodes = new Set();
    if (selNode !== null) {
      connectedNodes.add(selNode);
      for (const e of this.simEdges) {
        const sid = typeof e.source === 'object' ? e.source.id : e.source;
        const tid = typeof e.target === 'object' ? e.target.id : e.target;
        if (sid === selNode || tid === selNode) {
          connectedNodes.add(sid);
          connectedNodes.add(tid);
        }
      }
    }

    this.nodeSel.style('opacity', (d) => {
      if (selNode === null && selEdge === null) return 1;
      if (selNode !== null) return connectedNodes.has(d.id) ? 1 : 0.2;
      const edge = this.simEdges.find((e) => e.id === selEdge);
      if (!edge) return 1;
      const sid = typeof edge.source === 'object' ? edge.source.id : edge.source;
      const tid = typeof edge.target === 'object' ? edge.target.id : edge.target;
      return d.id === sid || d.id === tid ? 1 : 0.2;
    });

    this.nodeSel
      .select('.node-circle')
      .attr('fill', (d) => TIPO_STYLES[d.tipo]?.fill || '#0f172a')
      .attr('stroke', (d) => (d.id === selNode ? '#ffffff' : TIPO_STYLES[d.tipo]?.stroke || '#64748b'))
      .attr('stroke-width', (d) => (d.id === selNode ? 3.5 : d.isExternalContext ? 1.6 : 2.3));

    this.nodeSel
      .select('.node-label')
      .attr('fill', (d) => (d.isExternalContext ? '#cbd5e1' : '#f1f5f9'));

    // Opacidad sobre el grupo completo (<g>) para que línea + punta de flecha se atenúen juntas
    this.edgeGroupSel.style('opacity', (d) => {
      if (selNode === null && selEdge === null) return 0.72;
      if (selEdge !== null) return d.id === selEdge ? 1 : 0.12;
      const sid = typeof d.source === 'object' ? d.source.id : d.source;
      const tid = typeof d.target === 'object' ? d.target.id : d.target;
      return sid === selNode || tid === selNode ? 1 : 0.12;
    });

    this.edgeHaloSel.style('display', 'none');
    this.edgeBadgeSel.style('display', (d) => (selEdge !== null && d.id === selEdge ? null : 'none'));

    this.linkSel
      .attr('stroke', (d) => LAYER_META[d.capa]?.color || '#64748b')
      .attr('marker-end', (d) => `url(#arrow-${d.capa})`)
      .attr('stroke-width', (d) => {
        if (d.id === selEdge) return 3.2;
        const sid = typeof d.source === 'object' ? d.source.id : d.source;
        const tid = typeof d.target === 'object' ? d.target.id : d.target;
        if (selNode !== null && (sid === selNode || tid === selNode)) return 2.6;
        return 1.35 + Number(d.peso_influencia || 3) * 0.25;
      })
      .attr('stroke-opacity', 1);
  }

  applyAuditHighlighting() {
    if (!this.state.auditReport) return;

    const alertas = this.state.auditReport.alertas || [];
    const hasSpecificAlert = Boolean(this.state.selectedAlertId);
    const targetAlerts = hasSpecificAlert
      ? alertas.filter((a) => a.id === this.state.selectedAlertId)
      : alertas;

    const hitNodes = new Set();
    const hitEdges = new Set();
    for (const a of targetAlerts) {
      for (const nid of a.nodos_involucrados || []) hitNodes.add(Number(nid));
      for (const eid of a.aristas_involucradas || []) hitEdges.add(Number(eid));
    }

    this.nodeSel.style('opacity', (d) => (hitNodes.has(d.id) ? 1 : 0.14));
    this.nodeSel
      .select('.node-circle')
      .attr('fill', (d) => (hitNodes.has(d.id) ? '#450a0a' : '#0f172a'))
      .attr('stroke', (d) => (hitNodes.has(d.id) ? '#ef4444' : '#475569'))
      .attr('stroke-width', (d) => (hitNodes.has(d.id) ? 3.5 : 1.4));

    // Mantener etiquetas de nodos en alerta 100% legibles (incluso si el nodo es externo/borde como MDEF)
    this.nodeSel
      .select('.node-label')
      .attr('fill', (d) => (hitNodes.has(d.id) ? '#f8fafc' : '#64748b'));

    // Atenuar el grupo completo (<g>) para eliminar marcadores huérfanos en aristas apagadas
    this.edgeGroupSel.style('opacity', (d) => (hitEdges.has(d.id) ? 1 : 0.1));

    // Rail rojo detrás de las flechas comprometidas + conservación del color real de cada capa
    this.edgeHaloSel.style('display', (d) => (hitEdges.has(d.id) ? null : 'none'));

    // Medallones SVG (pirámide, $, $!, ojo, globo) visibles al enfocar una alerta puntual
    this.edgeBadgeSel.style('display', (d) =>
      hasSpecificAlert && hitEdges.has(d.id) ? null : 'none'
    );

    this.linkSel
      .attr('stroke', (d) => (hitEdges.has(d.id) ? LAYER_META[d.capa]?.color || '#ef4444' : '#475569'))
      .attr('marker-end', (d) => `url(#arrow-${d.capa})`)
      .attr('stroke-width', (d) => (hitEdges.has(d.id) ? 2.7 : 1.3))
      .attr('stroke-opacity', 1);
  }

  updateLayerCounters() {
    const allLevelsData = buildGraphLevelData({
      viewType: this.state.viewType,
      allNodes: this.state.allNodes,
      allEdges: this.state.allEdges,
      subgrafo: this.state.currentSubgrafo,
      activeLayers: new Set(Object.keys(LAYER_META)),
    });
    const counts = {
      jerarquia: 0,
      fondos: 0,
      fondos_discrecionales: 0,
      control: 0,
      influencia_externa: 0,
    };
    for (const e of allLevelsData.edges) {
      if (e.capa in counts) counts[e.capa] += 1;
    }
    for (const [layer, count] of Object.entries(counts)) {
      const el = document.querySelector(`[data-count-layer="${layer}"]`);
      if (el) el.textContent = String(count);
    }
  }

  // --------------------------------------------------------------------------
  // BREADCRUMBS
  // --------------------------------------------------------------------------
  renderBreadcrumbs() {
    const list = this.dom.breadcrumbList;
    list.innerHTML = '';

    const isRoot =
      this.state.viewType === 'container' &&
      this.state.currentContainerId === this.state.rootId;
    this.dom.btnUpLevel.disabled = isRoot;

    const items = [];
    if (this.state.viewType === 'flat') {
      items.push({
        label: 'Estado Nacional',
        isCurrent: false,
        onClick: () => this.enterContainer(this.state.rootId, { inspectContainer: false }),
      });
      items.push({ label: 'Grafo completo (plano)', isCurrent: true, onClick: null });
      this.dom.currentLevelTag.textContent = 'Vista plana';
    } else if (this.state.currentSubgrafo) {
      const chain = this.state.currentSubgrafo.breadcrumb || [];
      chain.forEach((crumb, idx) => {
        const isLast = idx === chain.length - 1;
        items.push({
          label: crumb.nivel_jerarquico === 0 ? 'Estado Nacional' : crumb.sigla || crumb.nombre,
          isCurrent: isLast,
          onClick: isLast ? null : () => this.enterContainer(Number(crumb.id)),
        });
      });
      const cont = this.state.currentSubgrafo.contenedor;
      this.dom.currentLevelTag.textContent = `Nivel ${cont.nivel_jerarquico} · ${cont.sigla || cont.nombre}`;
    }

    for (const item of items) {
      const li = document.createElement('li');
      li.className = 'breadcrumb-item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `breadcrumb-btn${item.isCurrent ? ' is-current' : ''}`;
      btn.textContent = item.label;
      if (item.isCurrent) btn.setAttribute('aria-current', 'page');
      else if (item.onClick) btn.addEventListener('click', item.onClick);
      li.appendChild(btn);
      list.appendChild(li);
    }
  }

  // --------------------------------------------------------------------------
  // MODO EXPLORACIÓN vs AUDITORÍA FORENSE
  // --------------------------------------------------------------------------
  async setMode(nextMode) {
    if (this.state.mode === nextMode) return;
    this.state.mode = nextMode;
    document.body.dataset.mode = nextMode;

    const isAudit = nextMode === 'auditoria';
    this.dom.btnModeExploracion.classList.toggle('is-active', !isAudit);
    this.dom.btnModeExploracion.setAttribute('aria-pressed', String(!isAudit));
    this.dom.btnModeAuditoria.classList.toggle('is-active', isAudit);
    this.dom.btnModeAuditoria.setAttribute('aria-pressed', String(isAudit));

    this.dom.panelExploracion.hidden = isAudit;
    this.dom.panelAuditoria.hidden = !isAudit;

    if (isAudit) {
      this.state.selectedAlertId = null;
      this.dom.auditGroups.innerHTML = '<div class="empty-state"><p>Ejecutando motor forense...</p></div>';
      await this.loadAuditReport({ force: true });
    } else {
      this.applyVisualState();
      if (this.state.selectedNodeId) this.renderInspectorForNode(this.state.selectedNodeId);
      else if (this.state.selectedEdgeId) this.renderInspectorForEdge(this.state.selectedEdgeId);
    }
  }

  ensureLayersVisible(layerNames) {
    let changed = false;
    for (const capa of layerNames) {
      if (!this.state.activeLayers.has(capa)) {
        this.state.activeLayers.add(capa);
        const cb = this.dom.layerCheckboxes.find((c) => c.value === capa);
        if (cb) {
          cb.checked = true;
          cb.closest('.layer-toggle')?.classList.remove('is-off');
        }
        changed = true;
      }
    }
    if (changed) this.renderCurrentGraph();
  }

  async focusAlert(alerta) {
    this.state.selectedAlertId = alerta.id;

    const requiredLayers = new Set();
    for (const eid of alerta.aristas_involucradas || []) {
      const edge = this.state.edgesById.get(Number(eid));
      if (edge) requiredLayers.add(edge.capa);
    }
    this.ensureLayersVisible(requiredLayers);

    const target = resolveAlertNavigationTarget(alerta, this.state.allNodes, this.state.allEdges);
    if (target.viewType === 'container') {
      if (this.state.viewType !== 'container' || this.state.currentContainerId !== target.containerId) {
        await this.enterContainer(target.containerId, { inspectContainer: false });
      }
    } else if (target.viewType === 'flat' && this.state.viewType !== 'flat') {
      this.showFlatView();
    }

    this.renderAuditSidebar();
    this.applyVisualState();

    const involvedSet = new Set((alerta.nodos_involucrados || []).map(Number));
    const focusNodes = this.simNodes.filter((n) => involvedSet.has(n.id));
    if (focusNodes.length > 0) {
      this.fitToNodes(focusNodes, 320);
    }
  }

  renderAuditSidebar() {
    const report = this.state.auditReport;
    if (!report) return;

    const resumen = report.resumen || {};
    const porSev = resumen.por_severidad || {};

    this.dom.auditSummary.innerHTML = `
      <div class="kpi-cell is-critical">
        <span class="kpi-value">${porSev.critica ?? 0}</span>
        <span class="kpi-label">Críticas</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-value">${porSev.alta ?? 0}</span>
        <span class="kpi-label">Altas</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-value">${resumen.total_alertas ?? 0}</span>
        <span class="kpi-label">Total</span>
      </div>
    `;

    const selected = (report.alertas || []).find((a) => a.id === this.state.selectedAlertId);
    this.dom.btnClearAlert.hidden = !selected;

    if (selected) {
      const chips = (selected.nodos_involucrados || [])
        .map((id) => {
          const n = this.state.nodesById.get(Number(id));
          return `<button type="button" class="node-jump-chip" data-jump-node="${id}">${escapeHtml(n?.sigla || `#${id}`)}</button>`;
        })
        .join('');

      const fuentes = selected.fuentes_normativas || [];
      const sourcesHtml =
        fuentes.length > 0
          ? `<div class="audit-sources">
              <p class="audit-sources-title">Respaldo normativo</p>
              ${fuentes
                .map((f) => {
                  const isPending = String(f.fuente_normativa || '').includes('[VERIFICAR NORMATIVA]');
                  return `<div class="audit-source-item">
                    <div class="audit-source-head">
                      <span>${escapeHtml(f.origen_sigla)} → ${escapeHtml(f.destino_sigla)}</span>
                      <span>${escapeHtml(LAYER_META[f.capa]?.label || f.capa)}</span>
                    </div>
                    <div>${escapeHtml(f.fuente_normativa)}</div>
                    ${f.fuente_datos ? `<div class="source-origin">Origen: ${escapeHtml(f.fuente_datos)}</div>` : ''}
                    ${isPending ? '<span class="source-pending-tag">VERIFICAR NORMATIVA</span>' : ''}
                    ${renderSourceLinkHtml(f.fuente_url)}
                  </div>`;
                })
                .join('')}
            </div>`
          : '';

      this.dom.auditDetail.hidden = false;
      this.dom.auditDetail.innerHTML = `
        <div class="alert-card-top">
          <span class="badge badge-${escapeHtml(selected.severidad)}">${escapeHtml(SEVERIDAD_LABELS[selected.severidad] || selected.severidad)}</span>
          <span class="meta-mono">${escapeHtml(RULE_META[selected.tipo_regla]?.short || selected.tipo_regla)}</span>
        </div>
        <h3>${escapeHtml(selected.titulo)}</h3>
        <p>${escapeHtml(selected.explicacion)}</p>
        <div class="audit-node-chips">${chips}</div>
        ${sourcesHtml}
      `;

      this.dom.auditDetail.querySelectorAll('[data-jump-node]').forEach((btn) => {
        btn.addEventListener('click', () => this.jumpToNode(Number(btn.dataset.jumpNode)));
      });
    } else {
      this.dom.auditDetail.hidden = true;
      this.dom.auditDetail.innerHTML = '';
    }

    const grouped = new Map(Object.keys(RULE_META).map((k) => [k, []]));
    for (const a of report.alertas || []) {
      if (!grouped.has(a.tipo_regla)) grouped.set(a.tipo_regla, []);
      grouped.get(a.tipo_regla).push(a);
    }

    this.dom.auditGroups.innerHTML = '';
    for (const [ruleKey, alerts] of grouped.entries()) {
      const section = document.createElement('section');
      section.innerHTML = `
        <div class="audit-group-header">
          <h3 class="audit-group-title">${escapeHtml(RULE_META[ruleKey]?.label || ruleKey)}</h3>
          <span class="meta-mono">${alerts.length}</span>
        </div>
      `;
      const listEl = document.createElement('div');
      listEl.className = 'alert-list';
      for (const a of alerts) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `alert-card${a.id === this.state.selectedAlertId ? ' is-selected' : ''}`;
        btn.innerHTML = `
          <div class="alert-card-top">
            <span class="badge badge-${escapeHtml(a.severidad)}">${escapeHtml(SEVERIDAD_LABELS[a.severidad] || a.severidad)}</span>
            <span class="meta-mono">${(a.nodos_involucrados || []).length} nodos</span>
          </div>
          <div class="alert-card-title">${escapeHtml(a.titulo)}</div>
          <p class="alert-card-excerpt">${escapeHtml(a.explicacion)}</p>
        `;
        btn.addEventListener('click', () => this.focusAlert(a));
        listEl.appendChild(btn);
      }
      section.appendChild(listEl);
      this.dom.auditGroups.appendChild(section);
    }
  }

  // --------------------------------------------------------------------------
  // INSPECTOR DE ORGANISMO / ARISTA
  // --------------------------------------------------------------------------
  renderEmptyInspector() {
    const totalNodos = this.state.allNodes.length;
    const totalAristas = this.state.allEdges.length;

    const subTreeCount = (rootId) => {
      const seen = new Set();
      const stack = [Number(rootId)];
      while (stack.length > 0) {
        const curr = stack.pop();
        for (const n of this.state.allNodes) {
          if (Number(n.nodo_padre_id) === curr && !seen.has(Number(n.id))) {
            seen.add(Number(n.id));
            stack.push(Number(n.id));
          }
        }
      }
      return seen.size;
    };

    const principales = this.state.allNodes
      .filter(
        (n) =>
          (Number(n.nivel_jerarquico) === 1 || Number(n.nivel_jerarquico) === 2) &&
          n.tipo !== 'jurisdiccion_provincial' ||
          n.sigla === 'PROVINCIAS'
      )
      .filter((n) => n.tiene_hijos)
      .sort((a, b) => Number(a.nivel_jerarquico) - Number(b.nivel_jerarquico) || subTreeCount(b.id) - subTreeCount(a.id));

    const totalProvincias = this.state.allNodes.filter(
      (n) => n.tipo === 'jurisdiccion_provincial' && Number(n.nivel_jerarquico) === 2
    ).length;
    const totalMunicipios = this.state.allNodes.filter((n) => n.tipo === 'municipio').length;

    const directoryHtml =
      principales.length > 0
        ? `
          <section class="layer-card">
            <div class="layer-card-head" style="color:#38bdf8">
              <span>Acceso rápido (Mamushka)</span>
              <span class="meta-mono">${principales.length} contenedores</span>
            </div>
            <ul class="relation-list">
              ${principales
                .map((n) => {
                  const totalSub = subTreeCount(n.id);
                  return `<li class="relation-item">
                    <div class="relation-row">
                      <button type="button" class="relation-target-btn" data-open-container="${n.id}">
                        ${escapeHtml(n.sigla ? `${n.sigla} — ${n.nombre}` : n.nombre)}
                      </button>
                      <span class="badge badge-jerarquia">+${totalSub}</span>
                    </div>
                  </li>`;
                })
                .join('')}
            </ul>
          </section>
        `
        : '';

    this.dom.inspectorContent.innerHTML = `
      <div class="empty-state" style="padding:4px 0 8px;">
        <h3>Estado Federal cargado en vivo</h3>
        <div class="audit-summary" style="padding:8px 0 12px; border:none;">
          <div class="kpi-cell">
            <span class="kpi-value">${totalNodos}</span>
            <span class="kpi-label">Organismos</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-value">${totalProvincias}</span>
            <span class="kpi-label">Prov. + CABA</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-value">${totalMunicipios}</span>
            <span class="kpi-label">Municipios</span>
          </div>
        </div>
        <p class="hint-box">
          El lienzo muestra solo el nivel actual para evitar marañas (<strong>${totalAristas}</strong> relaciones totales). Entrá en <code>PROVINCIAS</code> para ver las 24 jurisdicciones y las 60 ciudades más grandes.
        </p>
      </div>
      ${directoryHtml}
    `;

    this.dom.inspectorContent.querySelectorAll('[data-open-container]').forEach((btn) => {
      btn.addEventListener('click', () => this.enterContainer(Number(btn.dataset.openContainer)));
    });
  }

  renderInspectorForNode(nodeId) {
    const node = this.state.nodesById.get(Number(nodeId));
    if (!node) return;

    const incoming = this.state.allEdges.filter((e) => Number(e.destino_id) === Number(nodeId));
    const outgoing = this.state.allEdges.filter((e) => Number(e.origen_id) === Number(nodeId));
    const isCurrentContainer = this.state.viewType === 'container' && this.state.currentContainerId === Number(nodeId);

    const drillBtn =
      node.tiene_hijos && !isCurrentContainer
        ? `<button type="button" class="btn btn-cta" id="btn-drill-node">Entrar adentro (${node.cantidad_hijos} sub-organismos)</button>`
        : '';

    const nodeSourceHtml =
      node.fuente_normativa || node.fuente_url || node.fuente_datos
        ? `<div class="normative-box">
            ${node.fuente_normativa ? `<div><strong>Marco normativo:</strong> ${escapeHtml(node.fuente_normativa)}</div>` : ''}
            ${String(node.fuente_normativa || '').includes('[VERIFICAR NORMATIVA]') ? '<span class="source-pending-tag">VERIFICAR NORMATIVA</span>' : ''}
            ${node.fuente_datos ? `<div class="source-origin">Origen: ${escapeHtml(node.fuente_datos)}</div>` : ''}
            ${renderSourceLinkHtml(node.fuente_url)}
          </div>`
        : '';

    const layerSections = Object.entries(LAYER_META)
      .map(([layerKey, cfg]) => {
        const listIn = incoming.filter((e) => e.capa === layerKey).map((e) => ({ edge: e, dir: 'in' }));
        const listOut = outgoing.filter((e) => e.capa === layerKey).map((e) => ({ edge: e, dir: 'out' }));
        const all = [...listIn, ...listOut];
        if (all.length === 0) return '';

        const itemsHtml = all
          .map(({ edge, dir }) => {
            const otherId = Number(dir === 'in' ? edge.origen_id : edge.destino_id);
            const other = this.state.nodesById.get(otherId);
            const arrow = dir === 'in' ? '← Desde' : '→ Hacia';
            const pesoHtml =
              layerKey === 'influencia_externa' && edge.peso_influencia
                ? `<div class="peso-bars">${[1, 2, 3, 4, 5]
                    .map((i) => `<span class="peso-bar${i <= edge.peso_influencia ? ' is-on' : ''}"></span>`)
                    .join('')} <span class="meta-mono">${edge.peso_influencia}/5</span></div>`
                : '';

            return `<li class="relation-item">
              <div class="relation-row">
                <div>
                  <span class="meta-mono">${arrow}</span>
                  <button type="button" class="relation-target-btn" data-jump-node="${otherId}">
                    ${escapeHtml(other?.sigla || other?.nombre || `#${otherId}`)}
                  </button>
                </div>
                <span class="badge badge-${escapeHtml(layerKey)}">${escapeHtml(humanizeSubtype(edge.subtipo))}</span>
              </div>
              <div class="relation-meta">${escapeHtml(edge.fuente_normativa || edge.descripcion || '')}</div>
              ${renderSourceLinkHtml(edge.fuente_url, 'Ver norma')}
              ${pesoHtml}
            </li>`;
          })
          .join('');

        return `<section class="layer-card">
          <div class="layer-card-head" style="color:${cfg.color}">
            <span>${escapeHtml(cfg.label)}</span>
            <span class="meta-mono">${all.length}</span>
          </div>
          <ul class="relation-list">${itemsHtml}</ul>
        </section>`;
      })
      .join('');

    this.dom.inspectorContent.innerHTML = `
      <div class="inspector-head">
        <div class="badges-row">
          <span class="badge">${escapeHtml(TIPO_LABELS[node.tipo] || node.tipo)}</span>
          <span class="badge">${escapeHtml(NIVEL_LABELS[node.nivel_jerarquico] || `Nivel ${node.nivel_jerarquico}`)}</span>
          ${node.sigla ? `<span class="badge">${escapeHtml(node.sigla)}</span>` : ''}
        </div>
        <h3 class="inspector-title">${escapeHtml(node.nombre)}</h3>
        <p class="inspector-desc">${escapeHtml(node.descripcion || 'Sin descripción registrada.')}</p>
        ${nodeSourceHtml}
        ${drillBtn}
      </div>
      ${layerSections || '<p class="meta-mono">Sin relaciones registradas para este organismo.</p>'}
    `;

    document.getElementById('btn-drill-node')?.addEventListener('click', () => this.enterContainer(node.id));
    this.dom.inspectorContent.querySelectorAll('[data-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => this.jumpToNode(Number(btn.dataset.jumpNode)));
    });
  }

  renderInspectorForEdge(edgeId) {
    const edge = this.state.edgesById.get(Number(edgeId));
    if (!edge) return;
    const orig = this.state.nodesById.get(Number(edge.origen_id));
    const dest = this.state.nodesById.get(Number(edge.destino_id));
    const cfg = LAYER_META[edge.capa] || { label: edge.capa, color: '#94a3b8' };

    this.dom.inspectorContent.innerHTML = `
      <div class="inspector-head">
        <div class="badges-row">
          <span class="badge badge-${escapeHtml(edge.capa)}">${escapeHtml(cfg.label)}</span>
          <span class="badge">${escapeHtml(humanizeSubtype(edge.subtipo))}</span>
          <span class="badge">Peso ${edge.peso_influencia}/5</span>
        </div>
        <h3 class="inspector-title">
          ${escapeHtml(orig?.sigla || `#${edge.origen_id}`)} → ${escapeHtml(dest?.sigla || `#${edge.destino_id}`)}
        </h3>
        <p class="inspector-desc">${escapeHtml(edge.descripcion || 'Sin descripción.')}</p>
        <div class="normative-box">
          <div><strong>Fuente normativa:</strong> ${escapeHtml(edge.fuente_normativa || '[VERIFICAR NORMATIVA]')}</div>
          ${String(edge.fuente_normativa || '').includes('[VERIFICAR NORMATIVA]') ? '<span class="source-pending-tag">PENDIENTE DE VERIFICACIÓN</span>' : ''}
          ${edge.fuente_datos ? `<div class="source-origin">Origen: ${escapeHtml(edge.fuente_datos)}</div>` : ''}
          ${renderSourceLinkHtml(edge.fuente_url)}
        </div>
      </div>
      <section class="layer-card">
        <div class="layer-card-head"><span>Organismos conectados</span></div>
        <ul class="relation-list">
          <li class="relation-item">
            <button type="button" class="relation-target-btn" data-jump-node="${edge.origen_id}">
              Origen: ${escapeHtml(orig?.nombre || `#${edge.origen_id}`)}
            </button>
          </li>
          <li class="relation-item">
            <button type="button" class="relation-target-btn" data-jump-node="${edge.destino_id}">
              Destino: ${escapeHtml(dest?.nombre || `#${edge.destino_id}`)}
            </button>
          </li>
        </ul>
      </section>
    `;

    this.dom.inspectorContent.querySelectorAll('[data-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => this.jumpToNode(Number(btn.dataset.jumpNode)));
    });
  }

  // --------------------------------------------------------------------------
  // BUSCADOR Y SALTO A NODO
  // --------------------------------------------------------------------------
  handleSearchInput() {
    const q = this.dom.searchInput.value.trim().toLowerCase();
    if (!q) {
      this.dom.searchResults.hidden = true;
      return;
    }

    const matches = this.state.allNodes
      .filter(
        (n) =>
          Number(n.nivel_jerarquico) !== 0 &&
          ((n.nombre || '').toLowerCase().includes(q) || (n.sigla || '').toLowerCase().includes(q))
      )
      .slice(0, 10);

    if (matches.length === 0) {
      this.dom.searchResults.innerHTML = `<div style="padding:10px 12px;color:#64748b;font-size:0.78rem;">Sin resultados para "${escapeHtml(q)}"</div>`;
    } else {
      this.dom.searchResults.innerHTML = matches
        .map(
          (n) => `
          <button type="button" class="search-result-btn" data-search-jump="${n.id}">
            <span>
              <span class="search-result-name">${escapeHtml(n.nombre)}</span>
              <span class="search-result-meta">${escapeHtml(n.sigla || '')} · ${escapeHtml(TIPO_LABELS[n.tipo] || n.tipo)}</span>
            </span>
            <span class="search-result-go">Ir →</span>
          </button>`
        )
        .join('');

      this.dom.searchResults.querySelectorAll('[data-search-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.dom.searchResults.hidden = true;
          this.dom.searchInput.value = '';
          this.jumpToNode(Number(btn.dataset.searchJump));
        });
      });
    }

    this.dom.searchResults.hidden = false;
  }

  async jumpToNode(nodeId) {
    const node = this.state.nodesById.get(Number(nodeId));
    if (!node) return;

    const alreadyVisible = this.simNodes.some((n) => n.id === Number(nodeId));
    if (!alreadyVisible) {
      if (node.nodo_padre_id !== null && node.nodo_padre_id !== undefined) {
        await this.enterContainer(Number(node.nodo_padre_id), { inspectContainer: false });
      } else {
        this.showFlatView();
      }
    }

    this.state.selectedNodeId = Number(nodeId);
    this.state.selectedEdgeId = null;
    this.applyVisualState();
    if (this.state.mode === 'exploracion') {
      this.renderInspectorForNode(Number(nodeId));
    }

    const found = this.simNodes.find((n) => n.id === Number(nodeId));
    if (found) this.fitToNodes([found], 280);
  }

  // --------------------------------------------------------------------------
  // TOOLTIPS FLOTANTES
  // --------------------------------------------------------------------------
  showNodeTooltip(event, d) {
    this.dom.tooltip.innerHTML = `
      <div class="tooltip-title">${escapeHtml(d.nombre)}</div>
      <div class="tooltip-sub">
        ${escapeHtml(TIPO_LABELS[d.tipo] || d.tipo)}
        ${d.childCount > 0 ? ` · <strong style="color:#38bdf8">${d.childCount} suborganismos (doble clic)</strong>` : ''}
      </div>
    `;
    this.dom.tooltip.hidden = false;
    this.moveTooltip(event);
  }

  showEdgeTooltip(event, d) {
    const cfg = LAYER_META[d.capa] || { label: d.capa, color: '#94a3b8', verb: 'se vincula con' };
    const orig = this.state.nodesById.get(Number(d.origen_id));
    const dest = this.state.nodesById.get(Number(d.destino_id));
    this.dom.tooltip.innerHTML = `
      <div class="tooltip-title" style="color:${cfg.color}">${escapeHtml(cfg.label)} · ${escapeHtml(humanizeSubtype(d.subtipo))}</div>
      <div class="tooltip-sub"><strong>${escapeHtml(orig?.sigla || `#${d.origen_id}`)}</strong> ${escapeHtml(cfg.verb)} <strong>${escapeHtml(dest?.sigla || `#${d.destino_id}`)}</strong></div>
      ${d.descripcion ? `<div class="tooltip-sub">${escapeHtml(d.descripcion)}</div>` : ''}
      ${d.fuente_normativa ? `<div class="tooltip-norm">Norma: ${escapeHtml(d.fuente_normativa)}</div>` : ''}
    `;
    this.dom.tooltip.hidden = false;
    this.moveTooltip(event);
  }

  moveTooltip(event) {
    this.dom.tooltip.style.left = `${Math.min(event.clientX + 14, window.innerWidth - 330)}px`;
    this.dom.tooltip.style.top = `${Math.min(event.clientY + 14, window.innerHeight - 150)}px`;
  }

  hideTooltip() {
    this.dom.tooltip.hidden = true;
  }

  // --------------------------------------------------------------------------
  // MODAL DE CARGA RÁPIDA (POST /api/organismos y POST /api/relaciones)
  // --------------------------------------------------------------------------
  populateModalSelects() {
    const sorted = [...this.state.allNodes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const optionsHtml = sorted
      .map(
        (n) =>
          `<option value="${n.id}">${escapeHtml(n.sigla ? `${n.sigla} — ${n.nombre}` : n.nombre)} (N${n.nivel_jerarquico})</option>`
      )
      .join('');

    this.dom.orgPadre.innerHTML = `<option value="">Sin padre (raíz / externo)</option>${optionsHtml}`;
    this.dom.relOrigen.innerHTML = optionsHtml;
    this.dom.relDestino.innerHTML = optionsHtml;

    if (this.state.currentContainerId) {
      this.dom.orgPadre.value = String(this.state.currentContainerId);
    }
    if (sorted.length >= 2) {
      this.dom.relOrigen.value = String(sorted[0].id);
      this.dom.relDestino.value = String(sorted[1].id);
    }
  }

  openModal(tab = 'organismo') {
    this.populateModalSelects();
    this.switchModalTab(tab);
    this.hideModalFeedback();
    this.dom.modalBackdrop.hidden = false;
  }

  closeModal() {
    this.dom.modalBackdrop.hidden = true;
    this.hideModalFeedback();
  }

  switchModalTab(tab) {
    const isOrg = tab === 'organismo';
    this.dom.tabOrganismo.classList.toggle('is-active', isOrg);
    this.dom.tabOrganismo.setAttribute('aria-selected', String(isOrg));
    this.dom.tabRelacion.classList.toggle('is-active', !isOrg);
    this.dom.tabRelacion.setAttribute('aria-selected', String(!isOrg));
    this.dom.formOrganismo.hidden = !isOrg;
    this.dom.formRelacion.hidden = isOrg;
    this.hideModalFeedback();
  }

  showModalFeedback(msg) {
    this.dom.modalFeedback.textContent = msg;
    this.dom.modalFeedback.hidden = false;
  }

  hideModalFeedback() {
    this.dom.modalFeedback.hidden = true;
    this.dom.modalFeedback.textContent = '';
  }

  async handleOrganismoSubmit(evt) {
    evt.preventDefault();
    this.hideModalFeedback();

    const fd = new FormData(this.dom.formOrganismo);
    const payload = {
      nombre: String(fd.get('nombre') || '').trim(),
      sigla: String(fd.get('sigla') || '').trim() || null,
      nivel_jerarquico: Number(fd.get('nivel_jerarquico')),
      tipo: String(fd.get('tipo') || ''),
      nodo_padre_id: fd.get('nodo_padre_id') ? Number(fd.get('nodo_padre_id')) : null,
      descripcion: String(fd.get('descripcion') || '').trim() || null,
      crear_relacion_jerarquia: Boolean(fd.get('crear_relacion_jerarquia')),
      fuente_normativa: String(fd.get('fuente_normativa') || '').trim() || null,
      fuente_url: String(fd.get('fuente_url') || '').trim() || null,
      fuente_datos: String(fd.get('fuente_datos') || '').trim() || null,
    };

    const btn = document.getElementById('btn-submit-org');
    btn.disabled = true;
    try {
      const res = await this.apiRequest('/api/organismos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.dom.formOrganismo.reset();
      this.closeModal();
      await this.reloadAfterMutation(res.organismo.id);
      this.showToast(`Organismo "${res.organismo.sigla || res.organismo.nombre}" creado.`);
    } catch (err) {
      this.showModalFeedback(err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async handleRelacionSubmit(evt) {
    evt.preventDefault();
    this.hideModalFeedback();

    const fd = new FormData(this.dom.formRelacion);
    const payload = {
      origen_id: Number(fd.get('origen_id')),
      destino_id: Number(fd.get('destino_id')),
      capa: String(fd.get('capa') || ''),
      subtipo: String(fd.get('subtipo') || '').trim(),
      peso_influencia: Number(fd.get('peso_influencia')),
      descripcion: String(fd.get('descripcion') || '').trim() || null,
      fuente_normativa: String(fd.get('fuente_normativa') || '').trim(),
      fuente_url: String(fd.get('fuente_url') || '').trim() || null,
      fuente_datos: String(fd.get('fuente_datos') || '').trim() || null,
    };

    const btn = document.getElementById('btn-submit-rel');
    btn.disabled = true;
    try {
      await this.apiRequest('/api/relaciones', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.dom.formRelacion.reset();
      this.closeModal();
      await this.reloadAfterMutation();
      this.showToast(`Relación de ${LAYER_META[payload.capa]?.label || payload.capa} agregada.`);
    } catch (err) {
      this.showModalFeedback(err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async reloadAfterMutation(newNodeId = null) {
    await this.refreshFullGraph();
    this.setConnectionStatus(
      'ok',
      `API · ${this.state.allNodes.length} organismos · ${this.state.allEdges.length} relaciones`
    );
    if (this.state.viewType === 'container' && this.state.currentContainerId) {
      await this.enterContainer(this.state.currentContainerId, { inspectContainer: false });
    } else {
      this.renderCurrentGraph();
    }
    await this.loadAuditReport({ force: true, silent: this.state.mode !== 'auditoria' });
    if (newNodeId && this.state.mode === 'exploracion') {
      this.renderInspectorForNode(newNodeId);
    }
  }

  setConnectionStatus(kind, text) {
    this.dom.connectionStatus.className = `status-pill status-${kind}`;
    this.dom.connectionStatus.textContent = text;
  }

  showStageError(msg) {
    this.dom.stageBannerText.textContent = msg;
    this.dom.stageBanner.hidden = false;
  }

  hideStageError() {
    this.dom.stageBanner.hidden = true;
    this.dom.stageBannerText.textContent = '';
  }

  showToast(msg) {
    this.dom.toast.textContent = msg;
    this.dom.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.dom.toast.hidden = true;
    }, 3200);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const app = new MapaEstadoD3App();
    window.__mapaEstadoApp = app;
    app.init();
  });
}
