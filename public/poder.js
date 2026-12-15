/**
 * MAPA DEL PODER REAL DEL ESTADO ARGENTINO — EXPLORADOR D3.JS INDEPENDIENTE
 * Comparte la tabla canónica `organismos` (296 nodos) y consume `/api/poder/*`.
 */

function resolveDefaultApiBase(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return 'http://localhost:3001';
  if (win.MAPA_ESTADO_API_URL !== undefined && win.MAPA_ESTADO_API_URL !== null) {
    return win.MAPA_ESTADO_API_URL;
  }
  return win.location?.protocol?.startsWith('http') ? '' : 'http://localhost:3001';
}

const DEFAULT_API_BASE = resolveDefaultApiBase();

export const DIMENSION_META = Object.freeze({
  normativa: { label: 'Normativa y Códigos', color: '#38bdf8', verb: 'dicta normas sobre' },
  designacion_remocion: {
    label: 'Designación / Remoción',
    color: '#f59e0b',
    verb: 'designa o remueve en',
  },
  contrapeso_veto: {
    label: 'Contrapesos y Veto',
    color: '#fb7185',
    verb: 'frena, veta o controla a',
  },
  coercion_fiscal: { label: 'Palanca Fiscal', color: '#34d399', verb: 'condiciona caja/fondos de' },
  influencia_externa: {
    label: 'Presión Externa',
    color: '#e879f9',
    verb: 'impone estándares o metas sobre',
  },
});

const POWER_SUBTYPE_LABELS = Object.freeze({
  codigo_de_fondo: 'Códigos de fondo (Penal, Civil…)',
  ley_convenio_adhesion: 'Ley-convenio (requiere adhesión)',
  ley_organica_presupuesto: 'Presupuesto y leyes orgánicas',
  ley_organica_judicial: 'Organización judicial federal',
  carta_organica: 'Carta Orgánica del BCRA',
  ley_organica_mpn: 'Leyes orgánicas del Ministerio Público',
  dnu_delegacion_legislativa: 'DNU y decretos delegados',
  reglamentacion_y_decretos: 'Decretos reglamentarios',
  direccion_administracion: 'Conducción de la administración',
  decretos_federales_vigencia: 'Decretos federales vigentes',
  regulacion_bancaria: 'Regulación prudencial bancaria',
  regulacion_mercado_capitales: 'Regulación mercado de capitales',
  coordinacion_tributaria_federal: 'Convenios tributarios federales',
  desregulacion_administrativa: 'Reforma y desregulación estatal',
  autonomia_constitucional_local: 'Autonomía constitucional (Art. 129)',
  poderes_no_delegados: 'Poderes provinciales no delegados',
  propuesta_acuerdo_senado: 'Propuesta PEN + acuerdo 2/3 Senado',
  acuerdo_dos_tercios: 'Acuerdo obligatorio 2/3 Senado',
  concurso_terna_acusacion: 'Concursos, ternas y acusación',
  nombramiento_jueces_federales: 'Nombramiento jueces federales',
  propuesta_procurador_defensor: 'Propuesta Procurador y Defensor',
  acuerdo_senado_mpn: 'Acuerdo 2/3 del Senado',
  nombramiento_directorio_bcra: 'Designación directorio BCRA',
  acuerdo_directorio_bcra: 'Acuerdo del Senado (estabilidad 6 años)',
  nombramiento_remocion_directa: 'Designación y remoción directa',
  nombramiento_ejecutivo: 'Designación directa por el PEN',
  comandancia_fuerzas_armadas: 'Comandancia FF.AA. + ascensos Senado',
  designacion_oposicion: 'Designación a propuesta de oposición',
  designacion_dos_tercios_congreso: 'Requiere 2/3 en ambas Cámaras',
  control_constitucionalidad: 'Control de constitucionalidad',
  control_constitucionalidad_federal: 'Control constitucional sobre provincias',
  veto_legislativo: 'Veto presidencial (insistencia 2/3)',
  insistencia_y_rechazo_dnu: 'Insistencia 2/3 y rechazo de DNU',
  acusacion_juicio_politico: 'Acusación juicio político (2/3)',
  fallo_juicio_politico: 'Juzgamiento y destitución (2/3)',
  mocion_censura: 'Moción de censura y remoción',
  intervencion_federal: 'Intervención federal',
  garantia_intervencion_receso: 'Intervención en receso del Congreso',
  accion_penal_corrupcion: 'Persecución penal federal',
  control_externo_cuenta_inversion: 'Control externo Cuenta de Inversión',
  atn_y_autorizacion_deuda: 'ATN y autorizaciones de deuda',
  piso_coparticipacion_automatica: 'Coparticipación automática blindada',
  reasignacion_partidas_presupuestarias: 'Reasignación de partidas (Art. 37)',
  obra_publica_y_subsidios: 'Obra pública y subsidios discrecionales',
  necesidades_financiamiento_tesoro: 'Financiamiento y deuda del Tesoro',
  politica_cambiaria_reservas: 'Tasas, reservas y política cambiaria',
  colocacion_deuda_fgs: 'Financiamiento con liquidez del FGS',
  bloqueo_senado_gobernadores: 'Peso de gobernadores en el Senado',
  condicionalidad_macroeconomica: 'Metas fiscales y revisiones FMI',
  metas_reservas_monetarias: 'Metas de reservas y emisión',
  estandares_basilea: 'Estándares Basilea III',
  evaluaciones_mutuas_lista_gris: 'Evaluaciones antilavado / lista gris',
  estandares_bursatiles: 'Estándares bursátiles IOSCO',
  credito_subnacional_condicionado: 'Crédito provincial con aval Nación',
  condicionalidad_sectorial: 'Créditos con hitos de reforma',
});

function humanizePowerSubtype(subtipo) {
  if (!subtipo) return '';
  if (POWER_SUBTYPE_LABELS[subtipo]) return POWER_SUBTYPE_LABELS[subtipo];
  const clean = String(subtipo).replaceAll('_', ' ').trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

const SHORT_HUMAN_NAMES = Object.freeze({
  PEN: 'Poder Ejecutivo',
  PLN: 'Congreso Nacional',
  PJN: 'Poder Judicial',
  MPN: 'Ministerio Público',
  BCRA: 'Banco Central',
  PROVINCIAS: 'Provincias y CABA',
  CSJN: 'Corte Suprema',
  HSN: 'Senado Nacional',
  HCDN: 'Diputados',
  CMN: 'Consejo Magistratura',
  MPF: 'Fiscalía General',
  MECON: 'Min. de Economía',
  JGM: 'Jef. de Gabinete',
  MDTE: 'Desregulación',
  SIGEN: 'Control Interno',
  AGN: 'Auditoría Externa',
  DPN: 'Defensor del Pueblo',
  EMCO: 'Fuerzas Armadas',
  SIDE: 'Inteligencia',
  PTN: 'Procuración Tesoro',
  OA: 'Of. Anticorrupción',
  UIF: 'Antilavado (UIF)',
  ARCA: 'Recaudación (ARCA)',
  BNA: 'Banco Nación',
  CNV: 'Mercado Capitales',
  PBA: 'Buenos Aires',
  CABA: 'Ciudad Bs. As.',
  FMI: 'Fondo Monetario',
  BIS: 'Bco. Pagos Int.',
  BID: 'Banco Interam.',
  BM: 'Banco Mundial',
  GAFI: 'Antilavado Global',
  IOSCO: 'Reguladores Burs.',
});

function humanSubtitle(node) {
  if (node.sigla && SHORT_HUMAN_NAMES[node.sigla]) return SHORT_HUMAN_NAMES[node.sigla];
  const name = node.nombre || '';
  return name.length > 21 ? `${name.slice(0, 19)}…` : name;
}

export const TIPO_STYLES = Object.freeze({
  centralizado: { fill: '#111827', stroke: '#f59e0b' },
  descentralizado: { fill: '#0b2220', stroke: '#34d399' },
  desconcentrado: { fill: '#1e293b', stroke: '#94a3b8' },
  autarquico: { fill: '#172554', stroke: '#60a5fa' },
  fondo_fiduciario: { fill: '#064e3b', stroke: '#34d399' },
  organo_control: { fill: '#2a1d07', stroke: '#fbbf24' },
  fuente_recursos: { fill: '#052e16', stroke: '#4ade80' },
  jurisdiccion_provincial: { fill: '#0c2438', stroke: '#22d3ee' },
  organismo_provincial: { fill: '#112233', stroke: '#38bdf8' },
  municipio: { fill: '#172a24', stroke: '#2dd4bf' },
  externo: { fill: '#2d1226', stroke: '#e879f9' },
});

const TIPO_LABELS = Object.freeze({
  centralizado: 'Centralizado',
  descentralizado: 'Descentralizado',
  desconcentrado: 'Desconcentrado',
  autarquico: 'Autárquico',
  fondo_fiduciario: 'Fondo fiduciario',
  organo_control: 'Órgano de control',
  fuente_recursos: 'Fuente de recursos',
  jurisdiccion_provincial: 'Sistema Federal / Provincia',
  organismo_provincial: 'Organismo provincial',
  municipio: 'Municipio / Ciudad',
  externo: 'Actor externo / Multilateral',
});

const FINDING_RULE_LABELS = Object.freeze({
  CONCENTRACION_NOMBRAMIENTO_Y_CONTROL: 'Designación Unilateral Concentrada',
  ASIMETRIA_LEGISLATIVA_EJECUTIVA: 'Asimetría Ejecutivo–Legislativo',
  TENSION_FEDERAL_NACION_PROVINCIAS: 'Doble Régimen Federal (Directo vs. Ratificación)',
  BLOQUEO_SUPERMAYORIAS: 'Zona de Bloqueo por Supermayoría (2/3)',
  CONDICIONALIDAD_EXTERNA: 'Condicionalidad Supranacional',
});

const SEVERIDAD_LABELS = Object.freeze({
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
});

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeHttpUrl(rawUrl) {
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

function renderSourceLinkHtml(fuenteUrl, label = 'Abrir norma oficial') {
  const safeUrl = sanitizeHttpUrl(fuenteUrl);
  if (!safeUrl) return '';
  return `<a class="source-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`;
}

function renderRegimeBadge(requiereRatificacion) {
  if (requiereRatificacion) {
    return '<span class="badge-regime-ratif">Requiere ratificación / acuerdo</span>';
  }
  return '<span class="badge-regime-directo">Aplica directo</span>';
}

function selectMacroPowerNodes(allNodes) {
  const root = allNodes.find((n) => Number(n.nivel_jerarquico) === 0);
  const rootId = root ? Number(root.id) : null;
  return allNodes.filter((n) => {
    if (n.tipo === 'fuente_recursos') return false;
    if (Number(n.nivel_jerarquico) === 1) return true;
    if (rootId !== null && Number(n.nodo_padre_id) === rootId && n.tipo === 'autarquico') {
      return true;
    }
    return false;
  });
}

function shortLabel(node) {
  if (node.sigla && node.sigla.trim()) return node.sigla.trim();
  return node.nombre.length > 16 ? `${node.nombre.slice(0, 14)}…` : node.nombre;
}

class PowerMapApp {
  constructor() {
    this.apiBase = DEFAULT_API_BASE.replace(/\/$/, '');
    this.mode = 'mapa'; // 'mapa' | 'analisis'
    this.networkMode = false; // false = Mamushka tablero macro/drill-down, true = red completa de poder (todos los nodos con relaciones_poder)
    this.regimeFilter = 'all'; // 'all' | 'directo' | 'ratificacion'
    this.activeDimensions = new Set(Object.keys(DIMENSION_META));

    this.allNodes = [];
    this.allEdges = [];
    this.nodesById = new Map();
    this.edgesById = new Map();

    this.currentContainerId = null;
    this.currentBreadcrumb = [];
    this.visibleNodes = [];
    this.visibleEdges = [];

    this.selectedNodeId = null;
    this.selectedEdgeId = null;
    this.analysisReport = null;
    this.rankingById = new Map();
    this.selectedFindingId = null;

    this.svg = null;
    this.rootG = null;
    this.zoomBehavior = null;
    this.simulation = null;
    this.toastTimer = null;

    this.el = this.cacheDom();
  }

  cacheDom() {
    return {
      body: document.body,
      connectionStatus: document.getElementById('connection-status'),
      breadcrumbList: document.getElementById('breadcrumb-list'),
      btnModeMapa: document.getElementById('btn-mode-mapa'),
      btnModeAnalisis: document.getElementById('btn-mode-analisis'),
      findingsBadge: document.getElementById('findings-badge'),
      btnUpLevel: document.getElementById('btn-up-level'),
      searchInput: document.getElementById('search-input'),
      searchResults: document.getElementById('search-results'),
      btnOpenModal: document.getElementById('btn-open-modal'),
      btnZoomIn: document.getElementById('btn-zoom-in'),
      btnZoomOut: document.getElementById('btn-zoom-out'),
      btnFit: document.getElementById('btn-fit'),
      btnToggleNetwork: document.getElementById('btn-toggle-network'),
      labelToggleNetwork: document.getElementById('label-toggle-network'),
      viewStats: document.getElementById('view-stats'),
      stageBanner: document.getElementById('stage-banner'),
      stageBannerText: document.getElementById('stage-banner-text'),
      btnRetryLoad: document.getElementById('btn-retry-load'),
      tooltip: document.getElementById('graph-tooltip'),
      svgEl: document.getElementById('graph-svg'),
      panelMapa: document.getElementById('panel-mapa'),
      panelAnalisis: document.getElementById('panel-analisis'),
      currentLevelTag: document.getElementById('current-level-tag'),
      inspectorContent: document.getElementById('inspector-content'),
      analysisSummary: document.getElementById('analysis-summary'),
      findingDetail: document.getElementById('finding-detail'),
      analysisBody: document.getElementById('analysis-body'),
      btnClearFinding: document.getElementById('btn-clear-finding'),
      btnRefreshAnalysis: document.getElementById('btn-refresh-analysis'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      btnCloseModal: document.getElementById('btn-close-modal'),
      tabPoder: document.getElementById('tab-poder'),
      tabOrganismo: document.getElementById('tab-organismo'),
      modalFeedback: document.getElementById('modal-feedback'),
      formPoder: document.getElementById('form-poder'),
      formOrganismo: document.getElementById('form-organismo'),
      powOrigen: document.getElementById('pow-origen'),
      powDestino: document.getElementById('pow-destino'),
      orgPadre: document.getElementById('org-padre'),
      orgNivel: document.getElementById('org-nivel'),
      orgTipo: document.getElementById('org-tipo'),
      toast: document.getElementById('toast'),
      dimCheckboxes: Array.from(document.querySelectorAll('.power-layers input[type="checkbox"]')),
      regimePills: Array.from(document.querySelectorAll('.regime-pill')),
    };
  }

  async init() {
    this.initSvg();
    this.bindEvents();
    await this.loadFullPowerData({ preserveView: false });
  }

  async fetchJson(endpoint, options = {}) {
    const res = await fetch(`${this.apiBase}${endpoint}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { error: text };
    }
    if (!res.ok) {
      const err = new Error(data?.error || `Error HTTP ${res.status}`);
      err.status = res.status;
      err.detalles = data?.detalles || [];
      throw err;
    }
    return data;
  }

  setConnectionStatus(kind, text) {
    this.el.connectionStatus.className = `status-pill status-${kind}`;
    this.el.connectionStatus.textContent = text;
  }

  showStageBanner(msg) {
    this.el.stageBannerText.textContent = msg;
    this.el.stageBanner.hidden = false;
  }

  hideStageBanner() {
    this.el.stageBanner.hidden = true;
  }

  showToast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.hidden = true;
    }, 3400);
  }

  initSvg() {
    if (typeof window.d3 === 'undefined') {
      throw new Error('No se pudo cargar D3.js v7 desde CDN.');
    }
    const d3 = window.d3;
    this.svg = d3.select(this.el.svgEl);
    this.svg.selectAll('*').remove();

    const defs = this.svg.append('defs');
    const markerDefs = [
      ...Object.entries(DIMENSION_META).map(([k, v]) => ({ id: k, color: v.color })),
      { id: 'focus', color: '#fde68a' },
    ];
    for (const m of markerDefs) {
      defs
        .append('marker')
        .attr('id', `pow-arrow-${m.id}`)
        .attr('viewBox', '0 -4.5 9.5 9')
        .attr('refX', 0.5)
        .attr('refY', 0)
        .attr('markerWidth', 9)
        .attr('markerHeight', 8)
        .attr('markerUnits', 'userSpaceOnUse')
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-3.8 L8.5,0 L0,3.8 Z')
        .attr('fill', m.color);
    }

    this.rootG = this.svg.append('g').attr('class', 'graph-root');
    this.edgesG = this.rootG.append('g').attr('class', 'edges-layer');
    this.nodesG = this.rootG.append('g').attr('class', 'nodes-layer');

    this.zoomBehavior = d3
      .zoom()
      .scaleExtent([0.2, 3.2])
      .on('zoom', (event) => {
        this.rootG.attr('transform', event.transform);
      });

    this.svg.call(this.zoomBehavior);
    this.svg.on('dblclick.zoom', null);
    this.svg.on('click', (event) => {
      if (event.target === this.el.svgEl) {
        this.clearSelection();
      }
    });
  }

  bindEvents() {
    this.el.btnModeMapa.addEventListener('click', () => this.setMode('mapa'));
    this.el.btnModeAnalisis.addEventListener('click', () => this.setMode('analisis'));
    this.el.btnUpLevel.addEventListener('click', () => this.goUpLevel());
    this.el.btnRetryLoad.addEventListener('click', () => this.loadFullPowerData({ preserveView: true }));

    this.el.btnZoomIn.addEventListener('click', () => this.zoomBy(1.26));
    this.el.btnZoomOut.addEventListener('click', () => this.zoomBy(0.78));
    this.el.btnFit.addEventListener('click', () => this.fitToView());
    this.el.btnToggleNetwork.addEventListener('click', () => {
      this.networkMode = !this.networkMode;
      this.selectedFindingId = null;
      this.updateNetworkToggleUi();
      if (this.networkMode) {
        this.renderPowerNetworkView();
      } else {
        this.openMacroView();
      }
    });

    for (const cb of this.el.dimCheckboxes) {
      cb.addEventListener('change', () => {
        if (cb.checked) this.activeDimensions.add(cb.value);
        else this.activeDimensions.delete(cb.value);
        this.applyVisualState();
      });
    }

    for (const pill of this.el.regimePills) {
      pill.addEventListener('click', () => {
        this.regimeFilter = pill.dataset.regime || 'all';
        for (const p of this.el.regimePills) {
          p.classList.toggle('is-active', p === pill);
        }
        this.applyVisualState();
      });
    }

    this.el.btnClearFinding.addEventListener('click', () => {
      this.selectedFindingId = null;
      this.el.findingDetail.hidden = true;
      this.el.btnClearFinding.hidden = true;
      this.renderAnalysisSidebar();
      this.applyVisualState();
    });

    this.el.btnRefreshAnalysis.addEventListener('click', async () => {
      await this.loadAnalysis({ silent: false });
      this.applyVisualState();
    });

    // Buscador
    this.el.searchInput.addEventListener('input', () => this.handleSearchInput());
    this.el.searchInput.addEventListener('focus', () => this.handleSearchInput());
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box')) {
        this.el.searchResults.hidden = true;
      }
    });

    // Modal
    this.el.btnOpenModal.addEventListener('click', () => this.openModal('poder'));
    this.el.btnCloseModal.addEventListener('click', () => this.closeModal());
    this.el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.el.modalBackdrop || e.target.closest('[data-close-modal]')) {
        this.closeModal();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.el.modalBackdrop.hidden) this.closeModal();
    });

    this.el.tabPoder.addEventListener('click', () => this.switchModalTab('poder'));
    this.el.tabOrganismo.addEventListener('click', () => this.switchModalTab('organismo'));
    this.el.formPoder.addEventListener('submit', (e) => this.handleCreatePowerRelation(e));
    this.el.formOrganismo.addEventListener('submit', (e) => this.handleCreateOrganismo(e));

    this.el.orgTipo.addEventListener('change', () => {
      if (this.el.orgTipo.value === 'externo') {
        this.el.orgNivel.value = '99';
        this.el.orgPadre.value = '';
      }
    });
  }

  updateNetworkToggleUi() {
    this.el.labelToggleNetwork.textContent = this.networkMode
      ? 'Volver a Mamushka'
      : 'Red completa de poder';
  }

  async loadFullPowerData({ preserveView = false } = {}) {
    this.hideStageBanner();
    this.setConnectionStatus('loading', 'Cargando...');
    try {
      const [grafo, analisis] = await Promise.all([
        this.fetchJson('/api/poder/grafo'),
        this.fetchJson('/api/poder/analisis'),
      ]);

      this.allNodes = grafo.nodos || [];
      this.allEdges = grafo.aristas || [];
      this.nodesById = new Map(this.allNodes.map((n) => [Number(n.id), n]));
      this.edgesById = new Map(this.allEdges.map((e) => [Number(e.id), e]));

      this.analysisReport = analisis;
      this.rankingById = new Map((analisis.ranking_poder || []).map((r) => [Number(r.id), r]));
      this.updateFindingsBadge();
      this.populateModalSelects();

      this.setConnectionStatus(
        'ok',
        `${this.allNodes.length} nodos · ${this.allEdges.length} poder`
      );

      if (preserveView && this.networkMode) {
        this.renderPowerNetworkView();
      } else if (preserveView && this.currentContainerId !== null) {
        await this.openSubgraph(this.currentContainerId);
      } else {
        this.openMacroView();
      }

      if (this.mode === 'analisis') {
        this.renderAnalysisSidebar();
        this.applyVisualState();
      }
    } catch (err) {
      this.setConnectionStatus('error', 'Sin conexión');
      this.showStageBanner(`No se pudo conectar con /api/poder/grafo: ${err.message}`);
    }
  }

  async loadAnalysis({ silent = true } = {}) {
    try {
      const report = await this.fetchJson('/api/poder/analisis');
      this.analysisReport = report;
      this.rankingById = new Map((report.ranking_poder || []).map((r) => [Number(r.id), r]));
      this.updateFindingsBadge();
      this.renderAnalysisSidebar();
      if (!silent) this.showToast('Análisis de Poder Real recalculado.');
    } catch (err) {
      this.showToast(`Error al recalcular análisis: ${err.message}`);
    }
  }

  updateFindingsBadge() {
    const count = this.analysisReport?.hallazgos?.length ?? 0;
    this.el.findingsBadge.textContent = String(count);
    this.el.findingsBadge.hidden = count === 0;
  }

  setMode(newMode) {
    this.mode = newMode;
    this.el.body.dataset.mode = newMode;
    this.el.btnModeMapa.classList.toggle('is-active', newMode === 'mapa');
    this.el.btnModeMapa.setAttribute('aria-pressed', String(newMode === 'mapa'));
    this.el.btnModeAnalisis.classList.toggle('is-active', newMode === 'analisis');
    this.el.btnModeAnalisis.setAttribute('aria-pressed', String(newMode === 'analisis'));

    this.el.panelMapa.hidden = newMode !== 'mapa';
    this.el.panelAnalisis.hidden = newMode !== 'analisis';

    if (newMode === 'analisis') {
      this.renderAnalysisSidebar();
    } else {
      this.selectedFindingId = null;
      this.el.findingDetail.hidden = true;
      this.el.btnClearFinding.hidden = true;
    }
    this.applyVisualState();
  }

  isStrictDescendantOf(nodeId, ancestorId) {
    let cursor = this.nodesById.get(Number(nodeId));
    const visited = new Set();
    while (cursor && cursor.nodo_padre_id !== null && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (Number(cursor.nodo_padre_id) === Number(ancestorId)) return true;
      cursor = this.nodesById.get(Number(cursor.nodo_padre_id));
    }
    return false;
  }

  /**
   * Vista inicial Mamushka: los 6 macro-actores constitucionales (PEN, PLN, PJN, MPN, BCRA, PROVINCIAS)
   * en el anillo interior + sus contrapartes clave de borde (CSJN, HSN, HCDN, MECON, FMI, etc.)
   * o en modo Red Completa, todos los actores que tienen al menos una relación de poder real.
   */
  openMacroView() {
    this.networkMode = false;
    this.updateNetworkToggleUi();
    this.currentContainerId = null;
    this.selectedNodeId = null;
    this.selectedEdgeId = null;

    const root = this.allNodes.find((n) => Number(n.nivel_jerarquico) === 0);
    this.currentBreadcrumb = root
      ? [{ id: null, label: root.nombre }]
      : [{ id: null, label: 'Estado Nacional Argentino' }];
    this.el.currentLevelTag.textContent = 'Tablero macro constitucional';
    this.el.btnUpLevel.disabled = true;

    const macroNodes = selectMacroPowerNodes(this.allNodes);
    const macroIds = new Set(macroNodes.map((n) => Number(n.id)));

    const visibleEdgeList = [];
    const borderNodeMap = new Map();

    for (const e of this.allEdges) {
      const origIn = macroIds.has(Number(e.origen_id));
      const destIn = macroIds.has(Number(e.destino_id));
      if (origIn && destIn) {
        visibleEdgeList.push({ ...e, _isBorder: false });
      } else if (origIn !== destIn) {
        const extId = origIn ? Number(e.destino_id) : Number(e.origen_id);
        const extNode = this.nodesById.get(extId);
        if (!extNode) continue;
        // Mostrar actores externos clave y órganos constitucionales clave (CSJN, HSN, HCDN, MECON, AGN, SIGEN, FMI, BIS...)
        visibleEdgeList.push({ ...e, _isBorder: true });
        if (!borderNodeMap.has(extId)) {
          borderNodeMap.set(extId, { ...extNode, _isExternalBorder: true });
        }
      }
    }

    const combinedNodes = [
      ...macroNodes.map((n) => ({ ...n, _isExternalBorder: false })),
      ...Array.from(borderNodeMap.values()),
    ];

    this.visibleNodes = combinedNodes;
    this.visibleEdges = visibleEdgeList;

    this.renderBreadcrumb();
    this.renderGraph(combinedNodes, visibleEdgeList);
    this.renderEmptyInspector();
  }

  renderPowerNetworkView() {
    this.networkMode = true;
    this.updateNetworkToggleUi();
    this.currentContainerId = null;
    this.selectedNodeId = null;
    this.selectedEdgeId = null;
    this.currentBreadcrumb = [{ id: null, label: 'Red completa del Poder Real' }];
    this.el.currentLevelTag.textContent = 'Red completa de poder';
    this.el.btnUpLevel.disabled = true;

    const activePowerNodeIds = new Set();
    for (const e of this.allEdges) {
      activePowerNodeIds.add(Number(e.origen_id));
      activePowerNodeIds.add(Number(e.destino_id));
    }

    const powerNodes = this.allNodes
      .filter((n) => activePowerNodeIds.has(Number(n.id)))
      .map((n) => ({ ...n, _isExternalBorder: Number(n.nivel_jerarquico) === 99 }));

    const powerEdges = this.allEdges.map((e) => ({ ...e, _isBorder: false }));

    this.visibleNodes = powerNodes;
    this.visibleEdges = powerEdges;

    this.renderBreadcrumb();
    this.renderGraph(powerNodes, powerEdges);
    this.renderEmptyInspector();
  }

  async openSubgraph(organismoId) {
    try {
      this.networkMode = false;
      this.updateNetworkToggleUi();
      const sub = await this.fetchJson(`/api/poder/organismos/${organismoId}/subgrafo`);
      this.currentContainerId = Number(organismoId);
      this.selectedNodeId = null;
      this.selectedEdgeId = null;

      this.currentBreadcrumb = (sub.breadcrumb || []).map((b) => ({
        id: Number(b.nivel_jerarquico) === 0 ? null : Number(b.id),
        label: b.sigla || b.nombre,
      }));
      this.el.currentLevelTag.textContent = `Dentro de ${sub.contenedor.sigla || sub.contenedor.nombre}`;
      this.el.btnUpLevel.disabled = false;

      const innerNodes = (sub.nodos || []).map((n) => ({ ...n, _isExternalBorder: false }));
      const innerIds = new Set(innerNodes.map((n) => Number(n.id)));

      const borderMap = new Map();
      const edgeList = (sub.aristas_internas || []).map((e) => ({ ...e, _isBorder: false }));

      for (const b of sub.aristas_borde || []) {
        edgeList.push({ ...b, _isBorder: true });
        const ext = b.nodo_externo;
        if (ext && !innerIds.has(Number(ext.id)) && !borderMap.has(Number(ext.id))) {
          const fullExt = this.nodesById.get(Number(ext.id)) || ext;
          borderMap.set(Number(ext.id), { ...fullExt, _isExternalBorder: true });
        }
      }

      const combined = [...innerNodes, ...Array.from(borderMap.values())];
      this.visibleNodes = combined;
      this.visibleEdges = edgeList;

      this.renderBreadcrumb();
      this.renderGraph(combined, edgeList);
      this.renderNodeInspector(sub.contenedor);
    } catch (err) {
      this.showToast(`No se pudo abrir subgrafo: ${err.message}`);
    }
  }

  goUpLevel() {
    if (this.currentBreadcrumb.length <= 1) {
      this.openMacroView();
      return;
    }
    const parentCrumb = this.currentBreadcrumb[this.currentBreadcrumb.length - 2];
    if (!parentCrumb || parentCrumb.id === null) {
      this.openMacroView();
    } else {
      this.openSubgraph(parentCrumb.id);
    }
  }

  renderBreadcrumb() {
    this.el.breadcrumbList.innerHTML = this.currentBreadcrumb
      .map((item, idx) => {
        const isLast = idx === this.currentBreadcrumb.length - 1;
        return `
          <li class="breadcrumb-item">
            <button type="button" class="breadcrumb-btn ${isLast ? 'is-current' : ''}" data-crumb-id="${item.id ?? ''}">
              ${escapeHtml(item.label)}
            </button>
          </li>
        `;
      })
      .join('');

    for (const btn of this.el.breadcrumbList.querySelectorAll('.breadcrumb-btn')) {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.crumbId;
        if (!raw) this.openMacroView();
        else this.openSubgraph(Number(raw));
      });
    }
  }

  updateDimensionCounters(edges) {
    const counts = {};
    for (const dim of Object.keys(DIMENSION_META)) counts[dim] = 0;
    for (const e of edges) {
      if (counts[e.dimension] !== undefined) counts[e.dimension] += 1;
    }
    for (const span of document.querySelectorAll('[data-count-dim]')) {
      const dim = span.dataset.countDim;
      span.textContent = String(counts[dim] ?? 0);
    }
  }

  renderGraph(rawNodes, rawEdges) {
    const d3 = window.d3;
    if (this.simulation) {
      this.simulation.stop();
      this.simulation = null;
    }

    const rect = this.el.svgEl.getBoundingClientRect();
    const width = rect.width || 900;
    const height = rect.height || 640;
    const cx = width / 2;
    const cy = height / 2;

    const innerNodes = rawNodes.filter((n) => !n._isExternalBorder);
    const outerNodes = rawNodes.filter((n) => n._isExternalBorder);

    const innerRadius = Math.min(width, height) * (innerNodes.length > 10 ? 0.3 : 0.22);
    const outerRadius = Math.min(width, height) * 0.43;

    const simNodes = rawNodes.map((n) => {
      const stat = this.rankingById.get(Number(n.id));
      const powerScore = stat ? stat.poder_saliente : 0;
      const baseR = n._isExternalBorder ? 21 : Math.min(34, Math.max(24, 22 + Math.sqrt(powerScore) * 1.4));

      let x = cx;
      let y = cy;
      if (!n._isExternalBorder) {
        const idx = innerNodes.indexOf(n);
        const angle = (2 * Math.PI * idx) / Math.max(1, innerNodes.length) - Math.PI / 2;
        x = cx + Math.cos(angle) * innerRadius;
        y = cy + Math.sin(angle) * innerRadius;
      } else {
        const idx = outerNodes.indexOf(n);
        const angle = (2 * Math.PI * idx) / Math.max(1, outerNodes.length) - Math.PI / 2;
        x = cx + Math.cos(angle) * outerRadius;
        y = cy + Math.sin(angle) * outerRadius;
      }

      return { ...n, _r: baseR, _powerScore: powerScore, x, y };
    });

    const simNodeById = new Map(simNodes.map((n) => [Number(n.id), n]));

    // Carriles paralelos tipo "highway" agrupando por par canónico (minId -> maxId)
    const pairGroups = new Map();
    for (const e of rawEdges) {
      const s = simNodeById.get(Number(e.origen_id));
      const t = simNodeById.get(Number(e.destino_id));
      if (!s || !t) continue;
      const pairKey = [Math.min(s.id, t.id), Math.max(s.id, t.id)].join(':');
      if (!pairGroups.has(pairKey)) pairGroups.set(pairKey, []);
      pairGroups.get(pairKey).push({ ...e, source: s, target: t, _pairKey: pairKey });
    }

    const simEdges = [];
    for (const group of pairGroups.values()) {
      group.sort(
        (a, b) =>
          (Number(a.source.id) < Number(a.target.id) ? 0 : 1) -
            (Number(b.source.id) < Number(b.target.id) ? 0 : 1) ||
          String(a.dimension).localeCompare(String(b.dimension)) ||
          Number(a.id) - Number(b.id)
      );
      group.forEach((edge, i) => {
        edge._parallelTotal = group.length;
        edge._parallelIndex = i;
        simEdges.push(edge);
      });
    }

    this.edgesG.selectAll('*').remove();
    this.nodesG.selectAll('*').remove();

    const edgeSel = this.edgesG
      .selectAll('g.edge-item')
      .data(simEdges, (d) => d.id)
      .enter()
      .append('g')
      .attr('class', 'edge-item');

    // Hitbox invisible para hover/click cómodo
    edgeSel
      .append('path')
      .attr('class', 'edge-hit')
      .attr('fill', 'none')
      .attr('stroke', 'transparent')
      .attr('stroke-width', 14)
      .style('cursor', 'pointer');

    edgeSel
      .append('path')
      .attr('class', 'edge-path')
      .attr('fill', 'none')
      .attr('stroke', (d) => DIMENSION_META[d.dimension]?.color || '#94a3b8')
      .attr('stroke-width', (d) => 1.4 + Number(d.peso_poder || 3) * 0.35)
      .attr('stroke-dasharray', (d) => (d.requiere_ratificacion ? '6 4' : null))
      .attr('marker-end', (d) => `url(#pow-arrow-${d.dimension})`)
      .style('pointer-events', 'none');

    edgeSel
      .on('mouseenter', (event, d) => this.showEdgeTooltip(event, d))
      .on('mousemove', (event) => this.moveTooltip(event))
      .on('mouseleave', () => this.hideTooltip())
      .on('click', (event, d) => {
        event.stopPropagation();
        this.selectedEdgeId = Number(d.id);
        this.selectedNodeId = null;
        this.renderEdgeInspector(d);
        this.applyVisualState();
      });

    const nodeSel = this.nodesG
      .selectAll('g.node-item')
      .data(simNodes, (d) => d.id)
      .enter()
      .append('g')
      .attr('class', (d) => `node-item ${d._isExternalBorder ? 'is-border-node' : 'is-inner-node'}`)
      .style('cursor', 'pointer');

    // Anillo exterior Mamushka si tiene hijos
    nodeSel
      .filter((d) => d.tiene_hijos)
      .append('circle')
      .attr('class', 'node-mamushka-ring')
      .attr('r', (d) => d._r + 5)
      .attr('fill', 'none')
      .attr('stroke', (d) => (TIPO_STYLES[d.tipo]?.stroke || '#f59e0b'))
      .attr('stroke-width', 1.3)
      .attr('stroke-dasharray', '3 3')
      .attr('stroke-opacity', 0.65);

    nodeSel
      .append('circle')
      .attr('class', 'node-core')
      .attr('r', (d) => d._r)
      .attr('fill', (d) => TIPO_STYLES[d.tipo]?.fill || '#111827')
      .attr('stroke', (d) => TIPO_STYLES[d.tipo]?.stroke || '#f59e0b')
      .attr('stroke-width', (d) => (d._isExternalBorder ? 1.6 : 2.3));

    nodeSel
      .append('text')
      .attr('class', 'node-sigla-text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('fill', '#f8fafc')
      .attr('font-size', (d) => {
        const s = shortLabel(d);
        if (s.length >= 10) return '8.6px';
        if (s.length >= 8) return '9.2px';
        return d._isExternalBorder ? '9.8px' : '11px';
      })
      .attr('font-weight', '700')
      .style('pointer-events', 'none')
      .text((d) => shortLabel(d));

    // Subtítulo humano claro debajo del círculo (con halo oscuro anti-superposición)
    nodeSel
      .append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => d._r + 16)
      .attr('fill', (d) => (d._isExternalBorder ? '#cbd5e1' : '#f1f5f9'))
      .attr('font-size', '11px')
      .attr('font-weight', (d) => (d._isExternalBorder ? '500' : '600'))
      .style('pointer-events', 'none')
      .text((d) => humanSubtitle(d));

    // Badge +N hijos
    const badgeG = nodeSel
      .filter((d) => d.tiene_hijos && Number(d.cantidad_hijos) > 0)
      .append('g')
      .attr('class', 'node-badge')
      .attr('transform', (d) => `translate(${d._r * 0.72}, ${-d._r * 0.72})`);

    badgeG
      .append('circle')
      .attr('r', 9.5)
      .attr('fill', '#0f172a')
      .attr('stroke', '#f59e0b')
      .attr('stroke-width', 1.2);

    badgeG
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('fill', '#fde68a')
      .attr('font-size', '9px')
      .attr('font-family', 'var(--font-mono)')
      .attr('font-weight', '600')
      .text((d) => `+${d.cantidad_hijos}`);

    nodeSel
      .on('mouseenter', (event, d) => this.showNodeTooltip(event, d))
      .on('mousemove', (event) => this.moveTooltip(event))
      .on('mouseleave', () => this.hideTooltip())
      .on('click', (event, d) => {
        event.stopPropagation();
        this.selectedNodeId = Number(d.id);
        this.selectedEdgeId = null;
        this.renderNodeInspector(d);
        this.applyVisualState();
      })
      .on('dblclick', (event, d) => {
        event.stopPropagation();
        if (d.tiene_hijos) {
          this.openSubgraph(d.id);
        } else {
          this.showToast(`${d.sigla || d.nombre} no contiene suborganismos internos.`);
        }
      });

    // Drag interactivo
    nodeSel.call(
      d3
        .drag()
        .on('start', (event, d) => {
          if (!event.active && this.simulation) this.simulation.alphaTarget(0.25).restart();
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
    );

    const computeEdgePath = (d) => {
      const s = d.source;
      const t = d.target;
      const sx = s.x;
      const sy = s.y;
      const tx = t.x;
      const ty = t.y;
      const rS = s._r || 24;
      const rT = t._r || 24;

      // Eje canónico (menor ID -> mayor ID): evita que aristas en sentido opuesto se superpongan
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

      const total = d._parallelTotal || 1;
      const idx = d._parallelIndex || 0;
      const centered = idx - (total - 1) / 2;

      const maxSafeOffset = Math.max(7, Math.min(rS, rT) * 0.72);
      const idealStep = total <= 2 ? 12 : total <= 4 ? 10 : 8;
      const lane = Math.max(-maxSafeOffset, Math.min(maxSafeOffset, centered * idealStep));

      const chordS = Math.sqrt(Math.max(9, rS * rS - lane * lane));
      const chordT = Math.sqrt(Math.max(9, rT * rT - lane * lane));
      const x1 = sx + nx * lane + ux * (chordS + 3);
      const y1 = sy + ny * lane + uy * (chordS + 3);
      const x2 = tx + nx * lane - ux * (chordT + 10);
      const y2 = ty + ny * lane - uy * (chordT + 10);

      if (total <= 3) {
        return `M${x1},${y1}L${x2},${y2}`;
      }
      const extraBow = centered * 12;
      const mx = (x1 + x2) / 2 + nx * extraBow;
      const my = (y1 + y2) / 2 + ny * extraBow;
      return `M${x1},${y1}Q${mx},${my} ${x2},${y2}`;
    };

    const tick = () => {
      edgeSel.select('.edge-hit').attr('d', computeEdgePath);
      edgeSel.select('.edge-path').attr('d', computeEdgePath);
      nodeSel.attr('transform', (d) => `translate(${d.x},${d.y})`);
    };

    this.simulation = d3
      .forceSimulation(simNodes)
      .force(
        'link',
        d3
          .forceLink(simEdges)
          .id((d) => d.id)
          .distance(this.networkMode ? 215 : 235)
          .strength(0.24)
      )
      .force('charge', d3.forceManyBody().strength(this.networkMode ? -820 : -920))
      .force('collide', d3.forceCollide().radius((d) => d._r + 52).iterations(3))
      .force('center', d3.forceCenter(cx, cy))
      .on('tick', tick);

    for (let i = 0; i < 110; i++) this.simulation.tick();
    tick();

    this.simNodes = simNodes;
    this.simEdges = simEdges;
    this.updateDimensionCounters(simEdges);
    this.applyVisualState();
    this.fitToView(false);
  }

  edgeMatchesFilters(edge) {
    if (!this.activeDimensions.has(edge.dimension)) return false;
    if (this.regimeFilter === 'directo' && edge.requiere_ratificacion) return false;
    if (this.regimeFilter === 'ratificacion' && !edge.requiere_ratificacion) return false;
    return true;
  }

  applyVisualState() {
    if (!this.edgesG || !this.nodesG) return;

    const activeFinding =
      this.mode === 'analisis' && this.selectedFindingId
        ? (this.analysisReport?.hallazgos || []).find((h) => h.id === this.selectedFindingId)
        : null;

    const findingNodeIds = activeFinding
      ? new Set(activeFinding.nodos_involucrados.map(Number))
      : null;
    const findingEdgeIds = activeFinding
      ? new Set(activeFinding.aristas_involucradas.map(Number))
      : null;

    let shownEdgesCount = 0;

    this.edgesG.selectAll('g.edge-item').each((d, idx, nodes) => {
      const el = nodes[idx];
      const visible = this.edgeMatchesFilters(d);
      el.style.display = visible ? '' : 'none';
      if (visible) shownEdgesCount += 1;

      const pathEl = el.querySelector('.edge-path');
      if (!pathEl) return;

      let opacity = 0.52;
      let width = 1.25 + Number(d.peso_poder || 3) * 0.26;

      if (findingEdgeIds) {
        const hit = findingEdgeIds.has(Number(d.id));
        opacity = hit ? 1 : 0.1;
        width = hit ? width + 1.2 : 1.1;
      } else if (this.selectedEdgeId !== null) {
        const hit = Number(d.id) === this.selectedEdgeId;
        opacity = hit ? 1 : 0.14;
        width = hit ? width + 1.3 : 1.1;
      } else if (this.selectedNodeId !== null) {
        const connected =
          Number(d.origen_id) === this.selectedNodeId ||
          Number(d.destino_id) === this.selectedNodeId;
        opacity = connected ? 0.98 : 0.12;
        width = connected ? width + 0.8 : 1.0;
      }

      pathEl.setAttribute('stroke-opacity', String(opacity));
      pathEl.setAttribute('stroke-width', String(width));
    });

    this.nodesG.selectAll('g.node-item').each((d, idx, nodes) => {
      const el = nodes[idx];
      let opacity = 1;
      let strokeW = d._isExternalBorder ? 1.6 : 2.3;

      if (findingNodeIds) {
        const hit = findingNodeIds.has(Number(d.id));
        opacity = hit ? 1 : 0.18;
        strokeW = hit ? 3.5 : 1.4;
      } else if (this.selectedNodeId !== null) {
        const isSel = Number(d.id) === this.selectedNodeId;
        const isNeighbor = (this.simEdges || []).some(
          (e) =>
            this.edgeMatchesFilters(e) &&
            ((Number(e.origen_id) === this.selectedNodeId && Number(e.destino_id) === Number(d.id)) ||
              (Number(e.destino_id) === this.selectedNodeId && Number(e.origen_id) === Number(d.id)))
        );
        opacity = isSel || isNeighbor ? 1 : 0.22;
        strokeW = isSel ? 3.8 : strokeW;
      } else if (this.selectedEdgeId !== null) {
        const edge = this.edgesById.get(this.selectedEdgeId);
        const isEnd =
          edge &&
          (Number(edge.origen_id) === Number(d.id) || Number(edge.destino_id) === Number(d.id));
        opacity = isEnd ? 1 : 0.22;
        strokeW = isEnd ? 3.5 : strokeW;
      }

      el.style.opacity = String(opacity);
      const core = el.querySelector('.node-core');
      if (core) core.setAttribute('stroke-width', String(strokeW));
    });

    this.el.viewStats.textContent = `${(this.simNodes || []).length} nodos · ${shownEdgesCount} vínculos`;
  }

  clearSelection() {
    this.selectedNodeId = null;
    this.selectedEdgeId = null;
    if (this.mode === 'mapa') {
      this.renderEmptyInspector();
    }
    this.applyVisualState();
  }

  zoomBy(factor) {
    if (!this.svg || !this.zoomBehavior) return;
    this.svg.transition().duration(240).call(this.zoomBehavior.scaleBy, factor);
  }

  fitToView(animate = true) {
    if (!this.svg || !this.zoomBehavior || !this.simNodes || this.simNodes.length === 0) return;
    const d3 = window.d3;
    const rect = this.el.svgEl.getBoundingClientRect();
    const width = rect.width || 900;
    const height = rect.height || 640;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of this.simNodes) {
      minX = Math.min(minX, n.x - n._r - 20);
      maxX = Math.max(maxX, n.x + n._r + 20);
      minY = Math.min(minY, n.y - n._r - 20);
      maxY = Math.max(maxY, n.y + n._r + 20);
    }

    const bw = Math.max(120, maxX - minX);
    const bh = Math.max(120, maxY - minY);
    const padLeft = width > 720 ? 245 : 48;
    const padRight = 36;
    const padTop = 36;
    const padBottom = 60;
    const availW = Math.max(220, width - padLeft - padRight);
    const availH = Math.max(220, height - padTop - padBottom);
    const scale = Math.min(1.2, Math.max(0.28, Math.min(availW / bw, availH / bh)));
    const centerX = padLeft + availW / 2;
    const centerY = padTop + availH / 2;
    const tx = centerX - ((minX + maxX) / 2) * scale;
    const ty = centerY - ((minY + maxY) / 2) * scale;
    const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);

    if (animate) {
      this.svg.transition().duration(360).call(this.zoomBehavior.transform, transform);
    } else {
      this.svg.call(this.zoomBehavior.transform, transform);
    }
  }

  showNodeTooltip(event, node) {
    const stat = this.rankingById.get(Number(node.id));
    const powerLine = stat
      ? `<div class="tooltip-meta">Poder saliente: <strong>${stat.poder_saliente}</strong> · Contrapesos: <strong>${stat.contrapesos_entrantes}</strong></div>`
      : '<div class="tooltip-meta">Organismo compartido de la base del Estado</div>';
    this.el.tooltip.innerHTML = `
      <div class="tooltip-title">${escapeHtml(node.nombre)}</div>
      <div class="tooltip-sub">${escapeHtml(TIPO_LABELS[node.tipo] || node.tipo)} ${node.tiene_hijos ? `· Doble clic (+${node.cantidad_hijos} internos)` : ''}</div>
      ${powerLine}
    `;
    this.el.tooltip.hidden = false;
    this.moveTooltip(event);
  }

  showEdgeTooltip(event, edge) {
    const orig = this.nodesById.get(Number(edge.origen_id));
    const dest = this.nodesById.get(Number(edge.destino_id));
    const dim = DIMENSION_META[edge.dimension] || { label: edge.dimension, color: '#94a3b8', verb: 'actúa sobre' };
    this.el.tooltip.innerHTML = `
      <div class="tooltip-title" style="color:${dim.color}">${escapeHtml(dim.label)} · ${escapeHtml(humanizePowerSubtype(edge.subtipo))}</div>
      <div class="tooltip-sub"><strong>${escapeHtml(orig?.sigla || orig?.nombre || edge.origen_id)}</strong> ${escapeHtml(dim.verb)} <strong>${escapeHtml(dest?.sigla || dest?.nombre || edge.destino_id)}</strong> (peso ${edge.peso_poder}/5)</div>
      <div style="margin:5px 0">${renderRegimeBadge(edge.requiere_ratificacion)}</div>
      ${edge.mecanismo_constitucional ? `<div class="tooltip-meta">${escapeHtml(edge.mecanismo_constitucional)}</div>` : ''}
      <div class="tooltip-meta" style="margin-top:4px;opacity:0.85">${escapeHtml(edge.fuente_normativa)}</div>
    `;
    this.el.tooltip.hidden = false;
    this.moveTooltip(event);
  }

  moveTooltip(event) {
    const stageRect = this.el.svgEl.getBoundingClientRect();
    const x = Math.min(stageRect.width - 290, Math.max(12, event.clientX - stageRect.left + 14));
    const y = Math.min(stageRect.height - 130, Math.max(12, event.clientY - stageRect.top + 14));
    this.el.tooltip.style.left = `${x}px`;
    this.el.tooltip.style.top = `${y}px`;
  }

  hideTooltip() {
    this.el.tooltip.hidden = true;
  }

  renderEmptyInspector() {
    const summary = this.analysisReport?.resumen;
    const topActors = (this.analysisReport?.ranking_poder || []).slice(0, 6);
    const quickButtons = topActors
      .map(
        (a) => `
          <button type="button" class="quick-chip" data-focus-actor="${a.id}">
            <strong>${escapeHtml(a.sigla)}</strong>
            <span>${a.poder_saliente} pts</span>
          </button>
        `
      )
      .join('');

    this.el.inspectorContent.innerHTML = `
      <div class="empty-state">
        <h3>Mapa del Poder Real del Estado</h3>
        <p>
          Esta vista analiza <strong>quién dicta normas</strong>, <strong>quién nombra y remueve</strong>,
          <strong>quién veta o frena</strong> y <strong>quién maneja la palanca fiscal</strong> sobre los mismos
          <strong>${this.allNodes.length} organismos</strong> de la base de datos.
        </p>
        ${
          summary
            ? `
          <div class="power-kpi-grid">
            <div class="power-kpi">
              <span class="power-kpi-val">${summary.total_relaciones_poder}</span>
              <span class="power-kpi-lbl">Vínculos</span>
            </div>
            <div class="power-kpi">
              <span class="power-kpi-val" style="color:#fbbf24">${summary.aplicacion_directa}</span>
              <span class="power-kpi-lbl">Directos</span>
            </div>
            <div class="power-kpi">
              <span class="power-kpi-val" style="color:#7dd3fc">${summary.requieren_ratificacion}</span>
              <span class="power-kpi-lbl">Ratificación</span>
            </div>
          </div>
        `
            : ''
        }
        <p class="hint-box">
          <strong>Línea sólida:</strong> aplica directo sin ratificación (ej. Código Penal, nombramiento unilateral).<br />
          <strong>Línea punteada:</strong> requiere ratificación provincial, acuerdo 2/3 del Senado o rechazo bicameral.
        </p>
        <div style="margin-top:12px;">
          <div class="ranking-title"><span>Polos de mayor poder real</span></div>
          <div class="quick-chip-grid">${quickButtons}</div>
        </div>
      </div>
    `;

    for (const btn of this.el.inspectorContent.querySelectorAll('[data-focus-actor]')) {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.focusActor);
        this.focusActorById(id);
      });
    }
  }

  renderNodeInspector(node) {
    const full = this.nodesById.get(Number(node.id)) || node;
    const stat = this.rankingById.get(Number(full.id));
    const salientes = this.allEdges.filter((e) => Number(e.origen_id) === Number(full.id));
    const entrantes = this.allEdges.filter((e) => Number(e.destino_id) === Number(full.id));

    const renderEdgeRows = (edges, direction) => {
      if (edges.length === 0) {
        return '<p class="inspector-muted">Sin vínculos de poder registrados en esta dirección.</p>';
      }
      return edges
        .map((e) => {
          const otherId = direction === 'out' ? e.destino_id : e.origen_id;
          const other = this.nodesById.get(Number(otherId));
          const dim = DIMENSION_META[e.dimension] || { label: e.dimension, color: '#94a3b8' };
          return `
            <div class="relation-card" data-inspect-edge="${e.id}" style="cursor:pointer;">
              <div class="relation-card-top">
                <span class="relation-badge" style="color:${dim.color};border-color:${dim.color}55">${escapeHtml(dim.label)}</span>
                ${renderRegimeBadge(e.requiere_ratificacion)}
              </div>
              <div class="relation-target">
                ${direction === 'out' ? '→' : '←'} <strong>${escapeHtml(other?.sigla || other?.nombre || `#${otherId}`)}</strong>
                <span class="meta-mono">(${escapeHtml(humanizePowerSubtype(e.subtipo))} · peso ${e.peso_poder}/5)</span>
              </div>
              ${e.mecanismo_constitucional ? `<p class="mechanism-note">${escapeHtml(e.mecanismo_constitucional)}</p>` : ''}
              <div class="relation-source">
                <span>${escapeHtml(e.fuente_normativa)}</span>
                ${renderSourceLinkHtml(e.fuente_url, 'Norma')}
              </div>
            </div>
          `;
        })
        .join('');
    };

    this.el.inspectorContent.innerHTML = `
      <div class="inspector-card">
        <div class="inspector-title-row">
          <div>
            <h3>${escapeHtml(full.nombre)}</h3>
            <div class="inspector-badges">
              ${full.sigla ? `<span class="meta-mono">${escapeHtml(full.sigla)}</span>` : ''}
              <span class="meta-mono">${escapeHtml(TIPO_LABELS[full.tipo] || full.tipo)}</span>
            </div>
          </div>
          ${
            full.tiene_hijos
              ? `<button type="button" class="btn btn-power-primary btn-sm" id="btn-drill-selected">Entrar (+${full.cantidad_hijos})</button>`
              : ''
          }
        </div>

        ${full.descripcion ? `<p class="inspector-desc">${escapeHtml(full.descripcion)}</p>` : ''}

        ${
          stat
            ? `
          <div class="power-kpi-grid">
            <div class="power-kpi">
              <span class="power-kpi-val" style="color:#fbbf24">${stat.poder_saliente}</span>
              <span class="power-kpi-lbl">Poder saliente</span>
            </div>
            <div class="power-kpi">
              <span class="power-kpi-val" style="color:#fb7185">${stat.contrapesos_entrantes}</span>
              <span class="power-kpi-lbl">Contrapesos</span>
            </div>
            <div class="power-kpi">
              <span class="power-kpi-val" style="color:${stat.balance_neto >= 0 ? '#34d399' : '#94a3b8'}">${stat.balance_neto >= 0 ? '+' : ''}${stat.balance_neto}</span>
              <span class="power-kpi-lbl">Balance neto</span>
            </div>
          </div>
        `
            : ''
        }

        ${
          full.fuente_normativa
            ? `<div class="inspector-source-box">
                <strong>Respaldo orgánico:</strong> ${escapeHtml(full.fuente_normativa)}
                ${renderSourceLinkHtml(full.fuente_url, 'Abrir en InfoLEG')}
              </div>`
            : ''
        }

        <div class="inspector-section">
          <h4>Poder que ejerce (${salientes.length})</h4>
          <div class="relation-list">${renderEdgeRows(salientes, 'out')}</div>
        </div>

        <div class="inspector-section">
          <h4>Contrapesos, designación y límites entrantes (${entrantes.length})</h4>
          <div class="relation-list">${renderEdgeRows(entrantes, 'in')}</div>
        </div>
      </div>
    `;

    const drillBtn = document.getElementById('btn-drill-selected');
    if (drillBtn) {
      drillBtn.addEventListener('click', () => this.openSubgraph(full.id));
    }
    for (const card of this.el.inspectorContent.querySelectorAll('[data-inspect-edge]')) {
      card.addEventListener('click', (ev) => {
        if (ev.target.closest('a')) return;
        const edge = this.edgesById.get(Number(card.dataset.inspectEdge));
        if (edge) {
          this.selectedEdgeId = Number(edge.id);
          this.selectedNodeId = null;
          this.renderEdgeInspector(edge);
          this.applyVisualState();
        }
      });
    }
  }

  renderEdgeInspector(edge) {
    const orig = this.nodesById.get(Number(edge.origen_id));
    const dest = this.nodesById.get(Number(edge.destino_id));
    const dim = DIMENSION_META[edge.dimension] || { label: edge.dimension, color: '#94a3b8' };

    this.el.inspectorContent.innerHTML = `
      <div class="inspector-card">
        <div class="inspector-badges" style="margin-bottom:8px;">
          <span class="relation-badge" style="color:${dim.color};border-color:${dim.color}55">${escapeHtml(dim.label)}</span>
          ${renderRegimeBadge(edge.requiere_ratificacion)}
          <span class="meta-mono">Peso ${edge.peso_poder}/5</span>
        </div>
        <h3>${escapeHtml(orig?.sigla || orig?.nombre || edge.origen_id)} → ${escapeHtml(dest?.sigla || dest?.nombre || edge.destino_id)}</h3>
        <div class="meta-mono" style="margin:4px 0 10px;color:#94a3b8;">Tipo: ${escapeHtml(humanizePowerSubtype(edge.subtipo))}</div>

        ${
          edge.mecanismo_constitucional
            ? `<div class="inspector-source-box" style="margin-bottom:10px;">
                <strong>Mecanismo constitucional:</strong><br />
                ${escapeHtml(edge.mecanismo_constitucional)}
              </div>`
            : ''
        }

        ${edge.descripcion ? `<p class="inspector-desc">${escapeHtml(edge.descripcion)}</p>` : ''}

        <div class="inspector-source-box">
          <strong>Fuente normativa:</strong> ${escapeHtml(edge.fuente_normativa)}
          ${renderSourceLinkHtml(edge.fuente_url, 'Abrir norma oficial')}
          ${edge.fuente_datos ? `<div class="meta-mono" style="margin-top:4px;opacity:0.75;">Origen: ${escapeHtml(edge.fuente_datos)}</div>` : ''}
        </div>
      </div>
    `;
  }

  renderAnalysisSidebar() {
    if (!this.analysisReport) {
      this.el.analysisBody.innerHTML = '<p class="inspector-muted">Cargando análisis de poder...</p>';
      return;
    }

    const { resumen, hallazgos = [], ranking_poder = [] } = this.analysisReport;
    this.el.analysisSummary.innerHTML = `
      <div class="power-kpi-grid" style="margin:0;">
        <div class="power-kpi">
          <span class="power-kpi-val" style="color:#fbbf24">${resumen.aplicacion_directa}</span>
          <span class="power-kpi-lbl">Directos</span>
        </div>
        <div class="power-kpi">
          <span class="power-kpi-val" style="color:#7dd3fc">${resumen.requieren_ratificacion}</span>
          <span class="power-kpi-lbl">Con ratif.</span>
        </div>
        <div class="power-kpi">
          <span class="power-kpi-val" style="color:#fb7185">${resumen.total_hallazgos}</span>
          <span class="power-kpi-lbl">Hallazgos</span>
        </div>
      </div>
    `;

    const maxScore = Math.max(1, ...ranking_poder.map((r) => Math.max(r.poder_saliente, r.contrapesos_entrantes)));

    const findingsHtml = hallazgos
      .map(
        (h) => `
        <button type="button" class="finding-card sev-${escapeHtml(h.severidad)} ${this.selectedFindingId === h.id ? 'is-selected' : ''}" data-finding-id="${escapeHtml(h.id)}">
          <div class="relation-card-top">
            <span class="meta-mono">${escapeHtml(FINDING_RULE_LABELS[h.tipo_regla] || h.tipo_regla)}</span>
            <span class="meta-mono">${escapeHtml(SEVERIDAD_LABELS[h.severidad] || h.severidad)}</span>
          </div>
          <div class="finding-card-title">${escapeHtml(h.titulo)}</div>
          <div class="finding-card-meta">${h.nodos_involucrados.length} actores · ${h.aristas_involucradas.length} vínculos</div>
        </button>
      `
      )
      .join('');

    const rankingHtml = ranking_poder
      .slice(0, 12)
      .map((r, i) => {
        const wOut = Math.round((r.poder_saliente / maxScore) * 100);
        const wIn = Math.round((r.contrapesos_entrantes / maxScore) * 100);
        return `
          <button type="button" class="ranking-row" data-rank-actor="${r.id}">
            <div class="ranking-row-head">
              <div class="ranking-actor">
                <span class="ranking-pos">#${i + 1}</span>
                <span class="ranking-sigla">${escapeHtml(r.sigla)}</span>
                <span class="ranking-name">${escapeHtml(r.nombre)}</span>
              </div>
              <div class="ranking-metrics">
                <span class="metric-out" title="Poder saliente">▲${r.poder_saliente}</span>
                <span class="metric-in" title="Contrapesos entrantes">▼${r.contrapesos_entrantes}</span>
                <span class="${r.balance_neto >= 0 ? 'metric-net-pos' : 'metric-net-neg'}" title="Balance neto">${r.balance_neto >= 0 ? '+' : ''}${r.balance_neto}</span>
              </div>
            </div>
            <div class="ranking-bars">
              <div class="bar-track" title="Poder saliente"><div class="bar-fill-out" style="width:${wOut}%"></div></div>
              <div class="bar-track" title="Contrapesos entrantes"><div class="bar-fill-in" style="width:${wIn}%"></div></div>
            </div>
          </button>
        `;
      })
      .join('');

    this.el.analysisBody.innerHTML = `
      <div class="ranking-section">
        <div class="ranking-title"><span>Hallazgos estructurales de poder</span><span>${hallazgos.length}</span></div>
        <div class="ranking-list">${findingsHtml}</div>
      </div>
      <div class="ranking-section">
        <div class="ranking-title"><span>Índice de Poder Real (Top 12)</span><span>▲ Saliente · ▼ Frenos</span></div>
        <div class="ranking-list">${rankingHtml}</div>
      </div>
    `;

    for (const btn of this.el.analysisBody.querySelectorAll('[data-finding-id]')) {
      btn.addEventListener('click', () => this.focusFinding(btn.dataset.findingId));
    }
    for (const btn of this.el.analysisBody.querySelectorAll('[data-rank-actor]')) {
      btn.addEventListener('click', () => this.focusActorById(Number(btn.dataset.rankActor)));
    }
  }

  focusFinding(findingId) {
    const h = (this.analysisReport?.hallazgos || []).find((x) => x.id === findingId);
    if (!h) return;

    this.selectedFindingId = h.id;
    this.el.btnClearFinding.hidden = false;

    const fuentesHtml = (h.fuentes_normativas || [])
      .slice(0, 4)
      .map(
        (f) =>
          `<div class="relation-source"><span>${escapeHtml(f.fuente_normativa)}</span>${renderSourceLinkHtml(f.fuente_url, 'Norma')}</div>`
      )
      .join('');

    this.el.findingDetail.innerHTML = `
      <div class="audit-detail-title">${escapeHtml(h.titulo)}</div>
      <p class="audit-detail-text">${escapeHtml(h.explicacion)}</p>
      ${fuentesHtml ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">${fuentesHtml}</div>` : ''}
    `;
    this.el.findingDetail.hidden = false;

    // Asegurar vista que contenga los nodos involucrados (red completa de poder si abarca múltiples ramas)
    const currentIds = new Set((this.simNodes || []).map((n) => Number(n.id)));
    const allVisible = h.nodos_involucrados.every((id) => currentIds.has(Number(id)));
    if (!allVisible) {
      this.renderPowerNetworkView();
    }

    this.renderAnalysisSidebar();
    this.applyVisualState();
  }

  async focusActorById(actorId) {
    const node = this.nodesById.get(Number(actorId));
    if (!node) return;

    const inCurrent = (this.simNodes || []).some((n) => Number(n.id) === Number(actorId));
    if (!inCurrent) {
      const hasPower = this.allEdges.some(
        (e) => Number(e.origen_id) === Number(actorId) || Number(e.destino_id) === Number(actorId)
      );
      if (hasPower) {
        this.renderPowerNetworkView();
      } else if (node.nodo_padre_id !== null) {
        await this.openSubgraph(node.nodo_padre_id);
      }
    }

    this.selectedNodeId = Number(actorId);
    this.selectedEdgeId = null;
    if (this.mode === 'analisis') {
      this.setMode('mapa');
    }
    this.renderNodeInspector(node);
    this.applyVisualState();
  }

  handleSearchInput() {
    const q = this.el.searchInput.value.trim().toLowerCase();
    if (!q) {
      this.el.searchResults.hidden = true;
      return;
    }
    const matches = this.allNodes
      .filter(
        (n) =>
          (n.nombre && n.nombre.toLowerCase().includes(q)) ||
          (n.sigla && n.sigla.toLowerCase().includes(q))
      )
      .slice(0, 10);

    if (matches.length === 0) {
      this.el.searchResults.innerHTML = '<div class="search-empty">Sin resultados</div>';
    } else {
      this.el.searchResults.innerHTML = matches
        .map(
          (n) => `
          <button type="button" class="search-item" data-search-id="${n.id}">
            <strong>${escapeHtml(n.sigla || n.nombre)}</strong>
            <span>${escapeHtml(n.nombre)}</span>
          </button>
        `
        )
        .join('');
    }
    this.el.searchResults.hidden = false;

    for (const item of this.el.searchResults.querySelectorAll('[data-search-id]')) {
      item.addEventListener('click', () => {
        const id = Number(item.dataset.searchId);
        this.el.searchInput.value = '';
        this.el.searchResults.hidden = true;
        this.focusActorById(id);
      });
    }
  }

  populateModalSelects() {
    const sorted = [...this.allNodes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const options = sorted
      .map(
        (n) =>
          `<option value="${n.id}">${escapeHtml(n.sigla ? `${n.sigla} — ${n.nombre}` : n.nombre)}</option>`
      )
      .join('');

    this.el.powOrigen.innerHTML = options;
    this.el.powDestino.innerHTML = options;
    this.el.orgPadre.innerHTML = `<option value="">Sin padre (raíz / externo)</option>${options}`;
  }

  openModal(tab = 'poder') {
    this.el.modalBackdrop.hidden = false;
    this.el.modalFeedback.hidden = true;
    this.switchModalTab(tab);
  }

  closeModal() {
    this.el.modalBackdrop.hidden = true;
  }

  switchModalTab(tab) {
    const isPoder = tab === 'poder';
    this.el.tabPoder.classList.toggle('is-active', isPoder);
    this.el.tabPoder.setAttribute('aria-selected', String(isPoder));
    this.el.tabOrganismo.classList.toggle('is-active', !isPoder);
    this.el.tabOrganismo.setAttribute('aria-selected', String(!isPoder));
    this.el.formPoder.hidden = !isPoder;
    this.el.formOrganismo.hidden = isPoder;
    this.el.modalFeedback.hidden = true;
  }

  showModalFeedback(msg, isError = true) {
    this.el.modalFeedback.textContent = msg;
    this.el.modalFeedback.className = `modal-feedback ${isError ? 'is-error' : 'is-ok'}`;
    this.el.modalFeedback.hidden = false;
  }

  async handleCreatePowerRelation(event) {
    event.preventDefault();
    const fd = new FormData(this.el.formPoder);
    const payload = {
      origen_id: Number(fd.get('origen_id')),
      destino_id: Number(fd.get('destino_id')),
      dimension: String(fd.get('dimension') || '').trim(),
      subtipo: String(fd.get('subtipo') || '').trim(),
      requiere_ratificacion: Boolean(fd.get('requiere_ratificacion')),
      mecanismo_constitucional: String(fd.get('mecanismo_constitucional') || '').trim() || null,
      peso_poder: Number(fd.get('peso_poder')),
      fuente_normativa: String(fd.get('fuente_normativa') || '').trim(),
      fuente_url: String(fd.get('fuente_url') || '').trim() || null,
      descripcion: String(fd.get('descripcion') || '').trim() || null,
      fuente_datos: 'Carga manual — Mapa del Poder Real',
    };

    try {
      await this.fetchJson('/api/poder/relaciones', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.el.formPoder.reset();
      this.closeModal();
      await this.loadFullPowerData({ preserveView: true });
      this.showToast('Relación de poder guardada y grafo actualizado.');
    } catch (err) {
      const detail = err.detalles?.length ? ` ${err.detalles.join(' ')}` : '';
      this.showModalFeedback(`${err.message}${detail}`);
    }
  }

  async handleCreateOrganismo(event) {
    event.preventDefault();
    const fd = new FormData(this.el.formOrganismo);
    const padreRaw = String(fd.get('nodo_padre_id') || '').trim();
    const payload = {
      nombre: String(fd.get('nombre') || '').trim(),
      sigla: String(fd.get('sigla') || '').trim() || null,
      nivel_jerarquico: Number(fd.get('nivel_jerarquico')),
      tipo: String(fd.get('tipo') || '').trim(),
      nodo_padre_id: padreRaw ? Number(padreRaw) : null,
      descripcion: String(fd.get('descripcion') || '').trim() || null,
      fuente_normativa: String(fd.get('fuente_normativa') || '').trim() || null,
      fuente_url: String(fd.get('fuente_url') || '').trim() || null,
      fuente_datos: 'Carga manual — Base compartida organismos',
    };

    try {
      await this.fetchJson('/api/organismos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.el.formOrganismo.reset();
      this.closeModal();
      await this.loadFullPowerData({ preserveView: true });
      this.showToast('Organismo guardado en la base compartida (disponible en ambos mapas).');
    } catch (err) {
      const detail = err.detalles?.length ? ` ${err.detalles.join(' ')}` : '';
      this.showModalFeedback(`${err.message}${detail}`);
    }
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    const app = new PowerMapApp();
    window.__powerMapApp = app;
    app.init();
  });
}
