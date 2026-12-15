-- ============================================================================
-- MAPA DEL PODER REAL DEL ESTADO ARGENTINO — DATASET CONSTITUCIONAL (04-seed-poder.sql)
-- Comparte el 100% de la tabla canónica `organismos` (296 nodos) sin duplicación.
-- Dimensiones:
--   1. normativa            (supremacía constitucional, códigos de fondo, leyes-convenio, DNUs, regulación)
--   2. designacion_remocion (nombramiento directo, acuerdo 2/3 Senado, ternas CMN, oposición AGN)
--   3. contrapeso_veto      (control constitucionalidad CSJN, veto, juicio político, intervención federal)
--   4. coercion_fiscal      (ATN discrecionales, coparticipación automática, reasignación partidas, deuda)
--   5. influencia_externa   (FMI, BIS, GAFI, IOSCO, BID, Banco Mundial)
-- Incluye `requiere_ratificacion` para distinguir vigencia directa vs. adhesión/acuerdo obligatorio.
-- ============================================================================

BEGIN;

INSERT INTO relaciones_poder (
  id, origen_id, destino_id, dimension, subtipo, requiere_ratificacion,
  mecanismo_constitucional, peso_poder, descripcion,
  fuente_normativa, fuente_url, fuente_datos
)
VALUES
  -- ==========================================================================
  -- 1. DIMENSIÓN NORMATIVA (Supremacía, Códigos, Leyes-Convenio, DNUs, Regulación)
  -- ==========================================================================
  (1, 3, 200, 'normativa', 'codigo_de_fondo', FALSE,
   'Aplicación directa en las 24 jurisdicciones sin ratificación provincial', 5,
   'El Congreso dicta Códigos de Fondo únicos (Penal, Civil y Comercial, Minería, Trabajo y Seguridad Social) obligatorios en todas las provincias y CABA; las provincias solo conservan códigos procesales y tribunales locales.',
   'Constitución Nacional, Arts. 31 y 75 inc. 12',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (2, 3, 200, 'normativa', 'ley_convenio_adhesion', TRUE,
   'Requiere ratificación expresa de cada Legislatura provincial', 5,
   'Leyes-convenio (como Coparticipación Federal) y leyes nacionales con invitación a adherir (Responsabilidad Fiscal, Tránsito) solo rigen localmente cuando cada Legislatura provincial las ratifica.',
   'Constitución Nacional, Arts. 75 inc. 2 y 121; Ley 23.548',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/20000-24999/21108/texact.htm',
   'InfoLEG / Constitución Nacional'),

  (3, 3, 2, 'normativa', 'ley_organica_presupuesto', FALSE,
   'Sanción bicameral obligatoria; fija Presupuesto y marco legal del Ejecutivo', 5,
   'El Congreso sanciona la Ley de Presupuesto General, la Ley de Ministerios y el marco legal al que debe ajustarse el Poder Ejecutivo.',
   'Constitución Nacional, Art. 75 incs. 8 y 32',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (4, 3, 14, 'normativa', 'ley_organica_judicial', FALSE,
   'Sanción bicameral; reformas del Consejo de la Magistratura exigen mayoría absoluta', 4,
   'El Congreso establece tribunales federales inferiores y regula la organización del Consejo de la Magistratura y el Jurado de Enjuiciamiento.',
   'Constitución Nacional, Arts. 75 inc. 20 y 114',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (5, 3, 11, 'normativa', 'carta_organica', FALSE,
   'Sanción bicameral de la Carta Orgánica y topes de financiamiento al Tesoro', 5,
   'El Congreso fija el mandato, competencias y límites legales de asistencia monetaria del Banco Central de la República Argentina.',
   'Constitución Nacional, Art. 75 incs. 6 y 11; Ley 24.144',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (6, 3, 15, 'normativa', 'ley_organica_mpn', FALSE,
   'Sanción bicameral garantizando autonomía funcional y autarquía financiera', 4,
   'El Congreso dicta las leyes orgánicas del Ministerio Público Fiscal y del Ministerio Público de la Defensa.',
   'Constitución Nacional, Art. 120; Ley 27.148',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/245000-249999/247833/norma.htm',
   'InfoLEG / Ley 27.148'),

  (7, 2, 3, 'normativa', 'dnu_delegacion_legislativa', TRUE,
   'Rige desde publicación; solo se deroga si AMBAS Cámaras del Congreso lo rechazan', 5,
   'El Presidente emite Decretos de Necesidad y Urgencia (DNU) y decretos delegados con fuerza de ley; la asimetría bicameral permite que sigan vigentes con el apoyo de una sola Cámara.',
   'Constitución Nacional, Arts. 76 y 99 inc. 3; Ley 26.122 [VERIFICAR NORMATIVA]',
   NULL,
   'InfoLEG / Constitución Nacional'),

  (8, 2, 4, 'normativa', 'reglamentacion_y_decretos', FALSE,
   'Decretos reglamentarios y directivas ejecutivas de aplicación inmediata', 5,
   'El Presidente expide instrucciones y reglamentos necesarios para la ejecución de las leyes en materia económica, fiscal y energética.',
   'Constitución Nacional, Art. 99 inc. 2; Ley 22.520',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/45000-49999/48853/norma.htm',
   'InfoLEG / Ley de Ministerios'),

  (9, 2, 17, 'normativa', 'direccion_administracion', FALSE,
   'Instrucciones presidenciales directas al Jefe de Gabinete de Ministros', 5,
   'El Presidente es responsable político de la administración general del país y dirige el accionar del Jefe de Gabinete.',
   'Constitución Nacional, Arts. 99 inc. 1 y 100',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (10, 2, 200, 'normativa', 'decretos_federales_vigencia', FALSE,
   'Decretos reglamentarios en materias federales delegadas rigen en todo el país', 4,
   'Los decretos reglamentarios de leyes federales y DNUs en competencias delegadas a la Nación rigen sobre todo el territorio sin ratificación provincial.',
   'Constitución Nacional, Arts. 31 y 99 incs. 2 y 3',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (11, 11, 39, 'normativa', 'regulacion_bancaria', FALSE,
   'Comunicaciones vinculantes de encajes, capitales mínimos y supervisión', 5,
   'El BCRA regula y supervisa al Banco Nación y a todo el sistema financiero mediante normativa prudencial obligatoria.',
   'Ley 24.144, Art. 4 — Carta Orgánica del BCRA',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (12, 36, 4, 'normativa', 'regulacion_mercado_capitales', FALSE,
   'Resoluciones generales de oferta pública, transparencia y emisión bursátil', 3,
   'La CNV dicta normas obligatorias sobre emisores, agentes y mercados de capitales bajo tutela ministerial.',
   'Ley 26.831, Art. 6 — Ley de Mercado de Capitales',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/205000-209999/206592/texact.htm',
   'InfoLEG / Ley 26.831'),

  (13, 35, 200, 'normativa', 'coordinacion_tributaria_federal', TRUE,
   'Convenios interjurisdiccionales de intercambio fiscal y recaudación', 4,
   'ARCA articula padrones, retenciones y convenios tributarios con las agencias fiscales provinciales y CABA.',
   'Decreto 953/2024; Ley 23.548',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/405000-409999/405666/norma.htm',
   'InfoLEG / Boletín Oficial'),

  (14, 24, 17, 'normativa', 'desregulacion_administrativa', FALSE,
   'Impulso de decretos de reforma estructural y simplificación normativa en la APN', 4,
   'El Ministerio de Desregulación formula reformas normativas y de dotaciones que redefinen competencias administrativas en la APN.',
   'Decreto 585/2024 — Modificación Ley de Ministerios',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/400000-404999/401752/norma.htm',
   'InfoLEG / Boletín Oficial'),

  (15, 200, 202, 'normativa', 'autonomia_constitucional_local', FALSE,
   'Constitución local y códigos procesales propios de CABA (Art. 129 CN)', 4,
   'CABA dicta su propia legislación local y procesal, subordinada únicamente a la Constitución Nacional y leyes federales.',
   'Constitución Nacional, Art. 129',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (16, 200, 203, 'normativa', 'poderes_no_delegados', FALSE,
   'Constitución provincial, justicia ordinaria y régimen municipal propios', 4,
   'La Provincia de Buenos Aires conserva todo poder no delegado a la Nación y dicta sus leyes procesales, fiscales locales y régimen municipal.',
   'Constitución Nacional, Arts. 5, 121, 122 y 123',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  -- ==========================================================================
  -- 2. DIMENSIÓN DESIGNACIÓN Y REMOCIÓN (Quién nombra y saca a las autoridades)
  -- ==========================================================================
  (17, 2, 69, 'designacion_remocion', 'propuesta_acuerdo_senado', TRUE,
   'Propuesta del Presidente + acuerdo de 2/3 del Senado en sesión pública', 5,
   'El Presidente propone a los jueces de la Corte Suprema de Justicia de la Nación, pero requiere acuerdo calificado del Senado.',
   'Constitución Nacional, Art. 99 inc. 4',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (18, 66, 69, 'designacion_remocion', 'acuerdo_dos_tercios', TRUE,
   'Acuerdo obligatorio de 2/3 de senadores presentes para integrar la CSJN', 5,
   'El Senado tiene poder de veto absoluto sobre cualquier postulante a la Corte Suprema si no reúne dos tercios de los votos.',
   'Constitución Nacional, Art. 99 inc. 4',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (19, 29, 14, 'designacion_remocion', 'concurso_terna_acusacion', TRUE,
   'Selecciona ternas vinculantes de jueces inferiores y promueve su remoción', 5,
   'El Consejo de la Magistratura conduce concursos públicos, eleva ternas vinculantes al PEN y decide la apertura de juicios de remoción de jueces federales.',
   'Constitución Nacional, Art. 114; Ley 24.937',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/45000-49999/47101/norma.htm',
   'InfoLEG / Ley 24.937'),

  (20, 2, 14, 'designacion_remocion', 'nombramiento_jueces_federales', TRUE,
   'Elige un candidato de la terna del CMN con acuerdo del Senado', 4,
   'El Poder Ejecutivo nombra a los jueces de tribunales federales inferiores seleccionando de ternas vinculantes y con acuerdo senatorial.',
   'Constitución Nacional, Art. 99 inc. 4',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (21, 2, 15, 'designacion_remocion', 'propuesta_procurador_defensor', TRUE,
   'Propuesta del Ejecutivo con acuerdo de 2/3 del Senado', 5,
   'El Presidente propone al Procurador General de la Nación (MPF) y al Defensor General de la Nación (MPD).',
   'Constitución Nacional, Art. 120; Ley 27.148',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/245000-249999/247833/norma.htm',
   'InfoLEG / Ley 27.148'),

  (22, 66, 15, 'designacion_remocion', 'acuerdo_senado_mpn', TRUE,
   'Acuerdo calificado de 2/3 del Senado para jefaturas del Ministerio Público', 5,
   'Sin mayoría de dos tercios en el Senado no puede designarse titular efectivo de la Procuración General ni de la Defensoría General.',
   'Constitución Nacional, Art. 120; Ley 27.148',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/245000-249999/247833/norma.htm',
   'InfoLEG / Ley 27.148'),

  (23, 2, 11, 'designacion_remocion', 'nombramiento_directorio_bcra', TRUE,
   'Designación por el PEN con acuerdo del Senado (posible designación en comisión)', 5,
   'El Poder Ejecutivo designa al Presidente, Vicepresidente y Directores del BCRA y puede promover su remoción con intervención de comisión bicameral.',
   'Ley 24.144, Arts. 7 y 9 — Carta Orgánica del BCRA',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (24, 66, 11, 'designacion_remocion', 'acuerdo_directorio_bcra', TRUE,
   'Acuerdo del Senado que otorga estabilidad por 6 años al directorio del BCRA', 4,
   'El acuerdo del Senado perfecciona el mandato de seis años del directorio del Banco Central frente a remociones discrecionales.',
   'Ley 24.144, Art. 7 — Carta Orgánica del BCRA',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (25, 2, 17, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Designación y remoción unilateral por el Presidente sin intervención del Congreso', 5,
   'El Presidente nombra y remueve por sí solo al Jefe de Gabinete de Ministros.',
   'Constitución Nacional, Art. 99 inc. 7',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (26, 2, 4, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Designación y remoción unilateral por el Presidente de la Nación', 5,
   'El Presidente nombra y remueve discrecionalmente al Ministro de Economía y demás ministros del gabinete.',
   'Constitución Nacional, Art. 99 inc. 7',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (27, 2, 9, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'El Presidente designa y remueve directamente al Síndico General de la Nación', 5,
   'El titular de SIGEN depende directamente del Presidente, generando subordinación del órgano de control interno al propio auditado.',
   'Ley 24.156, Art. 108',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm',
   'InfoLEG / Ley 24.156'),

  (28, 2, 44, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Designación y remoción directa por el Poder Ejecutivo sin acuerdo legislativo', 5,
   'El titular de la Oficina Anticorrupción es designado y removible por el Poder Ejecutivo al que debe monitorear en ética pública.',
   'Ley 25.233, Art. 13; Decreto 102/1999',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/60458/norma.htm',
   'InfoLEG / Ley 25.233'),

  (29, 2, 45, 'designacion_remocion', 'nombramiento_ejecutivo', FALSE,
   'Designación por el PEN tras audiencia/impugnaciones públicas sin acuerdo del Senado', 4,
   'El Poder Ejecutivo designa a las autoridades de la UIF mediante decreto sin requerir aprobación parlamentaria.',
   'Ley 25.246, Art. 9; Ley 27.739; Decreto 891/2024',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/62977/texact.htm',
   'InfoLEG / Ley 25.246'),

  (30, 2, 35, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Director Ejecutivo de ARCA designado y removible directamente por el PEN', 5,
   'El Ejecutivo controla la conducción de la recaudación impositiva y aduanera mediante designación directa del titular de ARCA.',
   'Decreto 953/2024',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/405000-409999/405666/norma.htm',
   'InfoLEG / Boletín Oficial'),

  (31, 2, 116, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Procurador del Tesoro designado directamente por el Presidente', 4,
   'El jefe del Cuerpo de Abogados del Estado y máxima instancia de dictamen jurídico del Ejecutivo es designado y removido por el PEN.',
   'Constitución Nacional, Art. 99 inc. 7; Ley 12.954 [VERIFICAR NORMATIVA]',
   NULL,
   'InfoLEG / Constitución Nacional'),

  (32, 2, 72, 'designacion_remocion', 'nombramiento_remocion_directa', FALSE,
   'Secretario de Inteligencia designado y removido unilateralmente por el Presidente', 5,
   'El Presidente nombra directamente al jefe de la SIDE y dispone sobre el sistema de inteligencia y sus partidas reservadas.',
   'Constitución Nacional, Art. 99 inc. 7; Ley 25.520 [VERIFICAR NORMATIVA]',
   NULL,
   'InfoLEG / Constitución Nacional'),

  (33, 2, 106, 'designacion_remocion', 'comandancia_fuerzas_armadas', TRUE,
   'Comandante en Jefe designa cúpula; ascensos superiores exigen acuerdo del Senado', 5,
   'El Presidente ejerce la comandancia en jefe de todas las Fuerzas Armadas y provee empleos militares superiores con acuerdo del Senado.',
   'Constitución Nacional, Art. 99 incs. 12 y 13; Ley 23.554',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/20000-24999/23554/norma.htm',
   'InfoLEG / Ley 23.554'),

  (34, 3, 10, 'designacion_remocion', 'designacion_oposicion', FALSE,
   'Presidente de la AGN designado a propuesta del principal partido opositor', 5,
   'Garantía constitucional contramayoritaria: el presidente de la Auditoría General de la Nación surge de la oposición parlamentaria.',
   'Constitución Nacional, Art. 85',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (35, 3, 67, 'designacion_remocion', 'designacion_dos_tercios_congreso', TRUE,
   'Requiere 2/3 de votos de los miembros presentes en Diputados y Senado', 4,
   'La exigencia de supermayoría de 2/3 en ambas Cámaras explica los prolongados bloqueos políticos para cubrir la Defensoría del Pueblo.',
   'Constitución Nacional, Art. 86; Ley 24.284',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/839/norma.htm',
   'InfoLEG / Ley 24.284'),

  -- ==========================================================================
  -- 3. DIMENSIÓN CONTRAPESOS Y VETO (Control constitucional, veto, juicio político)
  -- ==========================================================================
  (36, 69, 3, 'contrapeso_veto', 'control_constitucionalidad', FALSE,
   'Declaración de inconstitucionalidad de leyes del Congreso en casos concretos', 5,
   'La Corte Suprema ejerce el control último de constitucionalidad sobre las leyes sancionadas por el Congreso Nacional.',
   'Constitución Nacional, Arts. 31 y 116',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (37, 69, 2, 'contrapeso_veto', 'control_constitucionalidad', FALSE,
   'Anulación judicial de DNUs, decretos delegados y actos del Ejecutivo', 5,
   'La Corte Suprema y el Poder Judicial pueden declarar nulos e inconstitucionales decretos y DNUs del Poder Ejecutivo.',
   'Constitución Nacional, Arts. 31, 99 inc. 3 y 116',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (38, 69, 200, 'contrapeso_veto', 'control_constitucionalidad_federal', FALSE,
   'Recurso Extraordinario Federal sobre constituciones, leyes y fallos provinciales', 5,
   'La Corte Suprema garantiza la supremacía de la Constitución Nacional sobre normas y sentencias de todas las provincias y CABA.',
   'Constitución Nacional, Arts. 31 y 116; Ley 48, Art. 14 [VERIFICAR NORMATIVA]',
   NULL,
   'InfoLEG / Constitución Nacional'),

  (39, 2, 3, 'contrapeso_veto', 'veto_legislativo', FALSE,
   'Veto total o parcial de leyes; el Congreso necesita 2/3 en ambas Cámaras para insistir', 5,
   'El poder de veto presidencial permite al Ejecutivo bloquear leyes aprobadas por mayoría simple del Congreso salvo insistencia con dos tercios.',
   'Constitución Nacional, Art. 83',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (40, 3, 2, 'contrapeso_veto', 'insistencia_y_rechazo_dnu', TRUE,
   'Insistencia con 2/3 ante veto y rechazo bicameral de DNUs', 5,
   'El Congreso puede revertir un veto presidencial con dos tercios de ambas Cámaras o derogar DNUs mediante rechazo de Diputados y Senado.',
   'Constitución Nacional, Arts. 83 y 99 inc. 3',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (41, 65, 2, 'contrapeso_veto', 'acusacion_juicio_politico', TRUE,
   'Acusación por mayoría de 2/3 de Diputados contra Presidente, Vice, JGM y Ministros', 4,
   'La Cámara de Diputados ejerce el derecho exclusivo de acusar ante el Senado a la cúpula del Poder Ejecutivo por mal desempeño o delito.',
   'Constitución Nacional, Art. 53',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (42, 66, 2, 'contrapeso_veto', 'fallo_juicio_politico', TRUE,
   'Juzgamiento y destitución con voto de 2/3 de senadores presentes', 5,
   'El Senado juzga en juicio público a los acusados por Diputados y puede destituir e inhabilitar al titular del Ejecutivo.',
   'Constitución Nacional, Arts. 59 y 60',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (43, 65, 69, 'contrapeso_veto', 'acusacion_juicio_politico', TRUE,
   'Acusación por 2/3 de Diputados contra magistrados de la Corte Suprema', 4,
   'Diputados detenta la potestad exclusiva de impulsar juicio político contra los miembros de la Corte Suprema.',
   'Constitución Nacional, Art. 53',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (44, 66, 69, 'contrapeso_veto', 'fallo_juicio_politico', TRUE,
   'Destitución de jueces de la Corte Suprema por mayoría agravada de 2/3 del Senado', 5,
   'El Senado es el único órgano constitucional capaz de remover a un ministro de la Corte Suprema.',
   'Constitución Nacional, Arts. 59 y 60',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (45, 3, 17, 'contrapeso_veto', 'mocion_censura', TRUE,
   'Interpelación y remoción del Jefe de Gabinete por mayoría absoluta de cada Cámara', 4,
   'El Congreso puede interpelar y remover al Jefe de Gabinete mediante moción de censura aprobada por mayoría absoluta de ambas Cámaras.',
   'Constitución Nacional, Art. 101',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (46, 3, 200, 'contrapeso_veto', 'intervencion_federal', FALSE,
   'El Congreso dispone intervención federal de provincias o CABA', 5,
   'Facultad federal extraordinaria para garantizar la forma republicana de gobierno o repeler sedición/invasión.',
   'Constitución Nacional, Arts. 6 y 75 inc. 31',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (47, 2, 200, 'contrapeso_veto', 'garantia_intervencion_receso', TRUE,
   'Solo en receso del Congreso, con convocatoria inmediata para aprobación o revocación', 4,
   'El Presidente puede decretar una intervención federal únicamente durante el receso parlamentario, sujeta a revisión del Congreso.',
   'Constitución Nacional, Arts. 6 y 99 inc. 20',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  (48, 30, 2, 'contrapeso_veto', 'accion_penal_corrupcion', FALSE,
   'Persecución penal federal de delitos contra la administración pública', 4,
   'El Ministerio Público Fiscal investiga y acusa hechos de corrupción y delitos federales cometidos por funcionarios del Ejecutivo.',
   'Constitución Nacional, Art. 120; Ley 27.148',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/245000-249999/247833/norma.htm',
   'InfoLEG / Ley 27.148'),

  (49, 10, 2, 'contrapeso_veto', 'control_externo_cuenta_inversion', FALSE,
   'Dictámenes técnicos al Congreso para aprobar o rechazar la Cuenta de Inversión', 4,
   'La AGN audita la gestión patrimonial, presupuestaria y legal del Ejecutivo y sustenta el control parlamentario de la Cuenta de Inversión.',
   'Constitución Nacional, Art. 85; Ley 24.156, Art. 117',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm',
   'InfoLEG / Ley 24.156'),

  -- ==========================================================================
  -- 4. DIMENSIÓN COERCIÓN Y PALANCA FISCAL (ATN, deuda, partidas, caja real)
  -- ==========================================================================
  (50, 4, 200, 'coercion_fiscal', 'atn_y_autorizacion_deuda', FALSE,
   'Discrecionalidad sobre ATN, transferencias no automáticas y avales de deuda provincial', 5,
   'El Ministerio de Economía administra los Aportes del Tesoro Nacional (ATN) y las autorizaciones de endeudamiento provincial, principal palanca fáctica Nación–Provincias.',
   'Ley 23.548, Art. 5 (ATN); Ley 25.917 [VERIFICAR NORMATIVA]',
   NULL,
   'InfoLEG / Secretaría de Hacienda'),

  (51, 3, 200, 'coercion_fiscal', 'piso_coparticipacion_automatica', TRUE,
   'Goteo diario automático; reformarla requiere ley-convenio aprobada por TODAS las provincias', 5,
   'La Coparticipación Federal asegura recursos automáticos a las provincias y blinda su distribución mediante el requisito de unanimidad provincial para modificarla.',
   'Constitución Nacional, Art. 75 inc. 2; Ley 23.548',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/20000-24999/21108/texact.htm',
   'InfoLEG / Ley 23.548'),

  (52, 17, 4, 'coercion_fiscal', 'reasignacion_partidas_presupuestarias', FALSE,
   'Reestructuración administrativa de partidas dentro de topes legales (Art. 37 Ley 24.156)', 5,
   'La Jefatura de Gabinete puede reasignar créditos presupuestarios entre jurisdicciones y programas sin sanción de una nueva ley del Congreso dentro de los límites vigentes.',
   'Ley 24.156, Art. 37',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm',
   'InfoLEG / Ley 24.156'),

  (53, 2, 200, 'coercion_fiscal', 'obra_publica_y_subsidios', FALSE,
   'Asignación discrecional de transferencias de capital, subsidios y convenios bilaterales', 5,
   'El Ejecutivo Nacional controla la distribución de transferencias no automáticas, obra pública nacional y subsidios que inciden directamente en las finanzas provinciales.',
   'Ley 24.156 — Administración Financiera del Sector Público',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/408/norma.htm',
   'InfoLEG / Presupuesto Abierto'),

  (54, 4, 11, 'coercion_fiscal', 'necesidades_financiamiento_tesoro', FALSE,
   'Coordinación de deuda pública, letras del Tesoro y límites de adelantos transitorios', 4,
   'Las necesidades fiscales y colocaciones de deuda del Ministerio de Economía condicionan el balance y la hoja de ruta del Banco Central.',
   'Ley 24.144, Art. 20 — Carta Orgánica del BCRA',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (55, 11, 4, 'coercion_fiscal', 'politica_cambiaria_reservas', FALSE,
   'Control de tasa de interés, reservas internacionales y régimen cambiario', 5,
   'El Banco Central regula liquidez, tasas de referencia y acceso al mercado de cambios con impacto directo sobre recaudación, deuda y precios.',
   'Ley 24.144, Arts. 3 y 4 — Carta Orgánica del BCRA',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/542/norma.htm',
   'InfoLEG / Ley 24.144'),

  (56, 4, 43, 'coercion_fiscal', 'colocacion_deuda_fgs', FALSE,
   'Financiamiento intra-sector público con liquidez previsional y activos del FGS', 4,
   'La cartera económica articula licitaciones y colocaciones de títulos públicos que absorben parte de la liquidez del Fondo de Garantía de Sustentabilidad.',
   'Ley 26.425; Ley 24.156',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/145000-149999/147044/texact.htm',
   'InfoLEG / Ley 26.425'),

  (57, 200, 3, 'coercion_fiscal', 'bloqueo_senado_gobernadores', FALSE,
   'Poder político-federal de las provincias sobre el Senado y pactos fiscales', 5,
   'Los gobernadores ejercen influencia determinante sobre sus representaciones legislativas, condicionando leyes fiscales, presupuesto y acuerdos del Senado.',
   'Constitución Nacional, Arts. 54 y 75 inc. 2',
   'https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/804/norma.htm',
   'InfoLEG / Constitución Nacional'),

  -- ==========================================================================
  -- 5. DIMENSIÓN INFLUENCIA EXTERNA (Condicionalidad supranacional real)
  -- ==========================================================================
  (58, 13, 4, 'influencia_externa', 'condicionalidad_macroeconomica', TRUE,
   'Revisiones trimestrales de metas fiscales; nuevos acuerdos de deuda exigen ley del Congreso', 5,
   'El FMI establece metas fiscales, de gasto y reformas estructurales condicionando desembolsos y acceso a financiamiento externo.',
   'Convenio Constitutivo del FMI; Ley 27.612 [VERIFICAR NORMATIVA]',
   NULL,
   'Portal institucional FMI / InfoLEG'),

  (59, 13, 11, 'influencia_externa', 'metas_reservas_monetarias', FALSE,
   'Metas cuantitativas de reservas internacionales netas, emisión y régimen cambiario', 5,
   'Los acuerdos con el FMI fijan metas estrictas sobre reservas netas del BCRA y límites al financiamiento monetario del déficit.',
   'Acuerdos EFF del Fondo Monetario Internacional',
   'https://www.imf.org/',
   'Portal institucional FMI'),

  (60, 12, 11, 'influencia_externa', 'estandares_basilea', FALSE,
   'Adopción técnica de estándares prudenciales Basilea III en regulación bancaria', 4,
   'El BIS y el Comité de Basilea moldean los requisitos de capital, liquidez y gestión de riesgo que el BCRA traslada a los bancos argentinos.',
   'Estatutos del BIS y Marco de Basilea III (BCBS)',
   'https://www.bis.org/',
   'Portal institucional BIS'),

  (61, 62, 45, 'influencia_externa', 'evaluaciones_mutuas_lista_gris', FALSE,
   'Evaluaciones mutuas ALA/CFT con impacto directo en riesgo país y corresponsalía bancaria', 5,
   'El GAFI evalúa el cumplimiento penal y regulatorio antilavado; el riesgo de ingresar en lista gris presiona reformas legales y operativas en UIF y Congreso.',
   '40 Recomendaciones del GAFI (FATF)',
   'https://www.fatf-gafi.org/',
   'Portal institucional GAFI'),

  (62, 63, 36, 'influencia_externa', 'estandares_bursatiles', FALSE,
   'Principios y memorandos multilaterales de supervisión de mercados de capitales', 3,
   'IOSCO fija estándares internacionales de transparencia bursátil que orientan la normativa emitida por la CNV.',
   'Principios y MMoU de IOSCO',
   'https://www.iosco.org/',
   'Portal institucional IOSCO'),

  (63, 60, 200, 'influencia_externa', 'credito_subnacional_condicionado', TRUE,
   'Préstamos de infraestructura provincial con aval soberano nacional y metas técnicas', 4,
   'El BID financia obras y reformas en provincias con cláusulas técnicas y requerimiento de garantía soberana del Estado Nacional.',
   'Convenio Constitutivo del BID',
   'https://www.iadb.org/',
   'Portal institucional BID'),

  (64, 61, 4, 'influencia_externa', 'condicionalidad_sectorial', FALSE,
   'Créditos de desarrollo con hitos de gestión fiscal, protección social y transparencia', 4,
   'El Banco Mundial otorga financiamiento programático sujeto a cumplimiento de metas sectoriales y auditorías fiduciarias.',
   'Convenio Constitutivo del BIRF (Banco Mundial)',
   'https://www.worldbank.org/',
   'Portal institucional Banco Mundial')
ON CONFLICT (id) DO NOTHING;

SELECT setval(
  pg_get_serial_sequence('relaciones_poder', 'id'),
  (SELECT COALESCE(MAX(id), 1) FROM relaciones_poder),
  TRUE
);

COMMIT;
