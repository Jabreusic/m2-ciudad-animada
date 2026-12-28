// M2 Universo · Catálogo canónico de locaciones recurrentes, reconocibles y reutilizables.
// Prioridad Capítulo 2: Casa de Cris, Casa de Ciwa y Restaurante de Joan y Alex (completas:
// exterior, interior/subespacios, accesos funcionales, variantes día/noche y objetos movibles).
// Resto del universo: registradas y listas para estrenar según las historias.

import {normalizeObject} from './world-state.js';

export const UNIVERSE_LOCATIONS = [
 {
  id: 'casa_cris',
  name: 'Casa de Cris',
  shortName: 'Casa de Cris',
  status: 'ready',
  priority: 'cap2',
  identity: 'Ordenada, pesas, medicamentos y sala. Su refugio del coro.',
  narrativeUse: 'Descanso, rutina saludable, conversaciones privadas y escapes del coro.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'night', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Fachada', world: 'casaCrisExt', inside: false},
   {id: 'interior', label: 'Interior · Sala y Pesas', world: 'casaCrisInt', inside: true}
  ],
  doors: [
   {id: 'puerta_cris_ext', label: 'CASA CRIS', world: 'casaCrisExt', x: 0, y: 0.14, z: -3.5, yaw: 0, color: '#2d6d66', state: 'closed', locked: false},
   {id: 'puerta_cris_int', label: 'SALIDA · CALLE', world: 'casaCrisInt', x: -5.4, y: 0.14, z: -3.7, yaw: 0, color: '#2d6d66', state: 'closed', locked: false}
  ],
  props: [
   {id: 'mancuerna_cris_1', type: 'dumbbell', label: 'Mancuerna 1', world: 'casaCrisInt', x: 2.75, y: 0.92, z: -3.35, color: '#2d3640'},
   {id: 'mancuerna_cris_2', type: 'dumbbell', label: 'Mancuerna 2', world: 'casaCrisInt', x: 3.25, y: 0.92, z: -3.35, color: '#2d3640'},
   {id: 'mancuerna_cris_suelo', type: 'dumbbell', label: 'Mancuerna lista', world: 'casaCrisInt', x: 3.7, y: 0.14, z: -1.45, color: '#2d3640'},
   {id: 'medicamentos_cris', type: 'medicine', label: 'Medicamentos de Cris', world: 'casaCrisInt', x: -3.7, y: 1.08, z: -3.45, color: '#e04343'},
   {id: 'botiquin_cris', type: 'medkit', label: 'Botiquín ordenado', world: 'casaCrisInt', x: -3.05, y: 1.08, z: -3.45, color: '#f2f6fa'},
   {id: 'batido_cris', type: 'cup', label: 'Batido / Taza', world: 'casaCrisInt', x: -0.75, y: 0.56, z: -1.15, color: '#3ea38e'},
   {id: 'celular_cris', type: 'phone', label: 'Celular de Cris', world: 'casaCrisInt', x: 0.1, y: 0.56, z: -1.15, color: '#26323d'},
   {id: 'ventilador_cris', type: 'fan', label: 'Ventilador de sala', world: 'casaCrisInt', x: -4.4, y: 0.14, z: -1.8, powered: true}
  ],
  anchors: ['cris_porch', 'cris_sidewalk', 'cris_sofa_left', 'cris_sofa_center', 'cris_sofa_right', 'cris_sofa_lie', 'cris_meds_cabinet', 'cris_gym_bench', 'cris_weights_rack']
 },
 {
  id: 'casa_ciwa',
  name: 'Casa de Ciwa',
  shortName: 'Casa de Ciwa',
  status: 'ready',
  priority: 'cap2',
  identity: 'Desordenada, objetos perdidos, muebles y cuentas pendientes.',
  narrativeUse: 'Enredos cotidianos, búsqueda de objetos perdidos, apuros económicos y visitas sorpresa.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'night', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Porche', world: 'casaCiwaExt', inside: false},
   {id: 'interior', label: 'Interior · Sala Desordenada', world: 'casaCiwaInt', inside: true}
  ],
  doors: [
   {id: 'puerta_ciwa_ext', label: 'CASA CIWA', world: 'casaCiwaExt', x: 0, y: 0.14, z: -3.5, yaw: 0, color: '#9c4e32', state: 'closed', locked: false},
   {id: 'puerta_ciwa_int', label: 'SALIDA · CALLE', world: 'casaCiwaInt', x: -5.4, y: 0.14, z: -3.7, yaw: 0, color: '#9c4e32', state: 'closed', locked: false}
  ],
  props: [
   {id: 'caja_porche_ciwa', type: 'box', label: 'Caja olvidada en porche', world: 'casaCiwaExt', x: -2.1, y: 0.14, z: -2.45, color: '#b58450'},
   {id: 'cuenta_buzon_ciwa', type: 'paper', label: 'Aviso de cobro', world: 'casaCiwaExt', x: 2.3, y: 1.12, z: -2.05, color: '#ffebd6'},
   {id: 'cuentas_ciwa_1', type: 'document', label: 'Recibo de luz', world: 'casaCiwaInt', x: 2.1, y: 0.8, z: -2.0, color: '#fff4d6'},
   {id: 'cuentas_ciwa_2', type: 'paper', label: 'Factura vencida', world: 'casaCiwaInt', x: 2.85, y: 0.8, z: -1.88, color: '#ffd9cc'},
   {id: 'billetera_ciwa', type: 'wallet', label: 'Billetera de Ciwa', world: 'casaCiwaInt', x: 2.5, y: 0.8, z: -2.28, color: '#593822'},
   {id: 'llaves_perdidas_ciwa', type: 'keys', label: 'Llaves perdidas', world: 'casaCiwaInt', x: -2.65, y: 0.14, z: -1.25, color: '#f2c94c'},
   {id: 'ropa_tirada_ciwa', type: 'clothes', label: 'Ropa tirada', world: 'casaCiwaInt', x: -0.4, y: 0.14, z: -1.1, color: '#e0663c'},
   {id: 'caja_ciwa_1', type: 'box', label: 'Caja de trastos', world: 'casaCiwaInt', x: -3.2, y: 0.14, z: -1.55, color: '#b58450'},
   {id: 'caja_ciwa_2', type: 'box', label: 'Caja sin abrir', world: 'casaCiwaInt', x: 4.35, y: 0.14, z: -2.15, color: '#a37544'},
   {id: 'plato_ciwa', type: 'plate', label: 'Plato de ayer', world: 'casaCiwaInt', x: 1.75, y: 0.8, z: -1.85, color: '#ffffff'},
   {id: 'silla_ciwa', type: 'chair', label: 'Silla movible', world: 'casaCiwaInt', x: 2.5, y: 0.14, z: -0.95, yaw: 165, color: '#8f5534'},
   {id: 'nevera_ciwa', type: 'fridge', label: 'Nevera de Ciwa', world: 'casaCiwaInt', x: 5.2, y: 0.14, z: -3.3, color: '#d9dfe6'}
  ],
  anchors: ['ciwa_porch', 'ciwa_mailbox', 'ciwa_sofa_left', 'ciwa_sofa_center', 'ciwa_sofa_right', 'ciwa_sofa_lie', 'ciwa_bills_table', 'ciwa_shelf', 'silla_ciwa']
 },
 {
  id: 'restaurante_joan_alex',
  name: 'Restaurante de Joan y Alex',
  shortName: 'Restaurante Joan y Alex',
  status: 'ready',
  priority: 'cap2',
  identity: 'Comedor, cocina, caja y almacén. Conflictos laborales.',
  narrativeUse: 'Turnos caóticos, discusiones de socios/empleados, clientes exigentes y misterios en el almacén.',
  defaultSpace: 'comedor',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'night', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Fachada', world: 'restauranteExt', inside: false},
   {id: 'comedor', label: 'Comedor y Caja', world: 'restauranteComedor', inside: true},
   {id: 'cocina', label: 'Cocina', world: 'restauranteCocina', inside: true},
   {id: 'almacen', label: 'Almacén', world: 'restauranteAlmacen', inside: true}
  ],
  doors: [
   {id: 'puerta_rest_ext', label: 'JOAN & ALEX', world: 'restauranteExt', x: 0, y: 0.14, z: -3.6, yaw: 0, color: '#8f2932', state: 'closed', locked: false},
   {id: 'puerta_rest_entrada', label: 'ENTRADA · CALLE', world: 'restauranteComedor', x: -5.8, y: 0.14, z: -3.7, yaw: 0, color: '#8f2932', state: 'closed', locked: false},
   {id: 'puerta_rest_cocina', label: 'COCINA', world: 'restauranteComedor', x: -1.6, y: 0.14, z: -3.7, yaw: 0, color: '#593824', state: 'closed', locked: false},
   {id: 'puerta_rest_almacen', label: 'ALMACÉN', world: 'restauranteComedor', x: 1.3, y: 0.14, z: -3.7, yaw: 0, color: '#47525e', state: 'closed', locked: true},
   {id: 'puerta_cocina_comedor', label: 'COMEDOR', world: 'restauranteCocina', x: -5.2, y: 0.14, z: -3.7, yaw: 0, color: '#593824', state: 'closed', locked: false},
   {id: 'puerta_cocina_almacen', label: 'ALMACÉN', world: 'restauranteCocina', x: 5.2, y: 0.14, z: -3.7, yaw: 0, color: '#47525e', state: 'closed', locked: false},
   {id: 'puerta_almacen_salida', label: 'COCINA / SALIDA', world: 'restauranteAlmacen', x: -5.2, y: 0.14, z: -3.7, yaw: 0, color: '#47525e', state: 'closed', locked: false}
  ],
  props: [
   {id: 'dinero_caja', type: 'money', label: 'Efectivo de caja', world: 'restauranteComedor', x: 3.2, y: 1.16, z: -2.35, color: '#43a047'},
   {id: 'comanda_caja', type: 'clipboard', label: 'Comandas pendientes', world: 'restauranteComedor', x: 4.35, y: 1.16, z: -2.35, color: '#8c5a34'},
   {id: 'plato_comedor_1', type: 'plate', label: 'Plato servido', world: 'restauranteComedor', x: -3.85, y: 0.88, z: -1.7, color: '#ffffff'},
   {id: 'comida_comedor_1', type: 'food', label: 'Plato del día', world: 'restauranteComedor', x: -3.35, y: 0.88, z: -1.7, color: '#d97a36'},
   {id: 'vaso_comedor_1', type: 'glass', label: 'Jugo natural', world: 'restauranteComedor', x: 0.3, y: 0.88, z: -1.4, color: '#f2b744'},
   {id: 'menu_comedor', type: 'document', label: 'Carta del menú', world: 'restauranteComedor', x: -0.15, y: 0.88, z: -1.4, color: '#fff5e0'},
   {id: 'estufa_rest', type: 'stove', label: 'Estufa industrial', world: 'restauranteCocina', x: 2.2, y: 0.14, z: -3.45, powered: true},
   {id: 'olla_rest', type: 'pot', label: 'Olla de guiso', world: 'restauranteCocina', x: 2.0, y: 1.72, z: -3.15},
   {id: 'nevera_rest', type: 'fridge', label: 'Nevera cocina', world: 'restauranteCocina', x: -3.2, y: 0.14, z: -3.45},
   {id: 'licuadora_rest', type: 'blender', label: 'Licuadora de jugos', world: 'restauranteCocina', x: -1.3, y: 1.18, z: -3.35},
   {id: 'sarten_cocina', type: 'pan', label: 'Sartén caliente', world: 'restauranteCocina', x: 0.35, y: 1.18, z: -1.4, color: '#2c323b'},
   {id: 'plato_cocina', type: 'plate', label: 'Plato para montar', world: 'restauranteCocina', x: -0.45, y: 1.18, z: -1.4, color: '#ffffff'},
   {id: 'comida_cocina', type: 'food', label: 'Orden lista', world: 'restauranteCocina', x: -0.45, y: 1.21, z: -1.4, color: '#d97a36'},
   {id: 'escoba_cocina', type: 'broom', label: 'Escoba de turno', world: 'restauranteCocina', x: 3.9, y: 0.14, z: -2.9, color: '#b87c4b'},
   {id: 'caja_almacen_1', type: 'crate', label: 'Caja de provisiones', world: 'restauranteAlmacen', x: -1.8, y: 0.14, z: -1.6, color: '#8c6239'},
   {id: 'caja_almacen_2', type: 'box', label: 'Caja de salsas', world: 'restauranteAlmacen', x: -0.8, y: 0.14, z: -1.7, color: '#b8864b'},
   {id: 'barril_almacen', type: 'barrel', label: 'Barril de aceite', world: 'restauranteAlmacen', x: 2.4, y: 0.14, z: -2.0, color: '#2d6b8a'},
   {id: 'inventario_almacen', type: 'clipboard', label: 'Lista de inventario', world: 'restauranteAlmacen', x: 0.8, y: 0.92, z: -2.4, color: '#7a4f2d'},
   {id: 'botella_almacen', type: 'bottle', label: 'Botella de reserva', world: 'restauranteAlmacen', x: 1.25, y: 0.92, z: -2.4, color: '#2c7a4b'}
  ],
  anchors: [
   'rest_ext_door', 'rest_ext_table',
   'rest_mesa1_izq', 'rest_mesa1_der', 'rest_mesa2_izq', 'rest_mesa2_der', 'rest_caja_staff', 'rest_caja_cliente',
   'rest_cocina_isla', 'rest_cocina_estufa', 'rest_cocina_pase',
   'rest_almacen_mesa', 'rest_almacen_estante'
  ]
 },
 {
  id: 'estudio_jabreu',
  name: 'Estudio de Jabreu',
  shortName: 'Estudio Jabreu',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Cabina, computadora, micrófono y sofá. Aventuras musicales.',
  narrativeUse: 'Grabaciones improvisadas, sesiones nocturnas, beats y colaboraciones del coro.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'neon', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Entrada', world: 'street', inside: false},
   {id: 'interior', label: 'Estudio y Cabina', world: 'library', inside: true}
  ],
  plannedFeatures: ['Cabina vocal con cristal', 'Computadora / interfaz', 'Micrófono movible', 'Sofá del coro', 'Variante neón nocturna'],
  doors: [],
  props: [],
  anchors: []
 },
 {
  id: 'casa_joan',
  name: 'Casa de Joan',
  shortName: 'Casa de Joan',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Pequeño rincón para escribir y ensayar canciones.',
  narrativeUse: 'Composición íntima, ensayos con guitarra/cuaderno y pausas emocionales.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'warm', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Entrada', world: 'street', inside: false},
   {id: 'interior', label: 'Rincón musical', world: 'bedroom', inside: true}
  ],
  plannedFeatures: ['Escritorio con libreta de letras', 'Guitarra movible', 'Lámpara cálida de noche', 'Acceso funcional'],
  doors: [],
  props: [],
  anchors: []
 },
 {
  id: 'callejon_barrio',
  name: 'Callejón del barrio',
  shortName: 'Callejón',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Encuentros, vecinos, chismes y problemas inesperados.',
  narrativeUse: 'Cruces incómodos, atajos, chismes de vecinos y giros de comedia o suspenso.',
  defaultSpace: 'exterior',
  dayNight: {
   day: {light: 'day', ambience: 'city', extAmbience: 'city'},
   night: {light: 'night', ambience: 'night', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Callejón principal', world: 'alley', inside: false}
  ],
  plannedFeatures: ['Puertas laterales de vecinos', 'Farol parpadeante nocturno', 'Zafacones y cajas movibles'],
  doors: [],
  props: [],
  anchors: []
 },
 {
  id: 'barberia_barrio',
  name: 'Barbería',
  shortName: 'Barbería',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Conversaciones, debates y el pobre cabello de Ciwa.',
  narrativeUse: 'Debates encendidos del barrio, opiniones sin filtro y cortes arriesgados.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'night', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Poste barbero', world: 'street', inside: false},
   {id: 'interior', label: 'Interior · Sillas y Espejos', world: 'shop', inside: true}
  ],
  plannedFeatures: ['Sillas de barbero con anclajes', 'Espejos iluminados', 'Poste giratorio exterior', 'Puerta de vidrio funcional'],
  doors: [],
  props: [],
  anchors: []
 },
 {
  id: 'parque_cancha',
  name: 'Parque o cancha',
  shortName: 'Parque / Cancha',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Coro de amigos, deportes y nuevos personajes.',
  narrativeUse: 'Retas deportivas, reuniones del grupo completo y presentación de personajes nuevos.',
  defaultSpace: 'exterior',
  dayNight: {
   day: {light: 'day', ambience: 'park', extAmbience: 'park'},
   night: {light: 'night', ambience: 'night', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Cancha y Bancas', world: 'patio', inside: false}
  ],
  plannedFeatures: ['Aros y pelota movible', 'Bancas con anclajes', 'Postes de luz nocturna para juegos de noche'],
  doors: [],
  props: [],
  anchors: []
 },
 {
  id: 'discoteca_barrio',
  name: 'Discoteca',
  shortName: 'Discoteca',
  status: 'planned',
  priority: 'upcoming',
  identity: 'Aventuras nocturnas y situaciones románticas.',
  narrativeUse: 'Salidas de noche, malentendidos románticos, baile y encuentros en la fila o VIP.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'warm', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'neon', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Entrada / Fila VIP', world: 'street', inside: false},
   {id: 'interior', label: 'Pista, Barra y VIP', world: 'club', inside: true}
  ],
  plannedFeatures: ['Entrada con cuerda y puerta funcional', 'Pista iluminada y barra', 'Copas y botellas movibles', 'Sofá VIP con anclajes'],
  doors: [],
  props: [],
  anchors: []
 }
];

export const universeLocationMap = Object.fromEntries(UNIVERSE_LOCATIONS.map(loc => [loc.id, loc]));

export function getUniverseLocation(id){
 return universeLocationMap[id] ?? null;
}

export function listUniverseLocations(filter = {}){
 return UNIVERSE_LOCATIONS.filter(loc => {
  if(filter.status && loc.status !== filter.status) return false;
  if(filter.priority && loc.priority !== filter.priority) return false;
  return true;
 });
}

// Build a clean reusable set of normalized doors + movable props + lighting metadata for a location.
export function buildLocationBundle(locationId, options = {}){
 const loc = getUniverseLocation(locationId);
 if(!loc) return null;
 const timeOfDay = options.timeOfDay === 'night' ? 'night' : 'day';
 const includeProps = options.includeProps !== false;
 const includeDoors = options.includeDoors !== false;
 const characters = Array.isArray(options.characters) ? options.characters : [];
 const rawObjects = [
  ...(includeDoors ? loc.doors.map(d => ({type: 'door', space: 'any', zone: -1, owner: -1, ...d})) : []),
  ...(includeProps ? loc.props.map(p => ({space: 'any', zone: -1, owner: -1, ...p})) : [])
 ];
 const objects = rawObjects.map((o, idx) => normalizeObject(o, idx, characters));
 const defaultSpaceEntry = loc.spaces.find(s => s.id === loc.defaultSpace) || loc.spaces[0];
 return {
  location: loc,
  timeOfDay,
  defaultWorld: defaultSpaceEntry?.world || 'custom',
  light: loc.dayNight[timeOfDay]?.light || timeOfDay,
  ambience: loc.dayNight[timeOfDay]?.ambience || 'indoor',
  extAmbience: loc.dayNight[timeOfDay]?.extAmbience || (timeOfDay === 'night' ? 'night' : 'city'),
  spaces: loc.spaces.map(s => ({...s})),
  objects
 };
}

// Idempotently merges a universe location's functional doors & movable props into a project.
export function applyUniverseLocationToProject(project, locationId, options = {}){
 const bundle = buildLocationBundle(locationId, {
  timeOfDay: options.timeOfDay,
  includeProps: options.includeProps,
  includeDoors: options.includeDoors,
  characters: project?.characters
 });
 if(!bundle) return {added: 0, skipped: 0, bundle: null};
 if(!Array.isArray(project.objects)) project.objects = [];
 const existingIds = new Set(project.objects.map(o => o.id));
 let added = 0, skipped = 0;
 for(const obj of bundle.objects){
  if(existingIds.has(obj.id)){
   skipped++;
  }else{
   project.objects.push(obj);
   existingIds.add(obj.id);
   added++;
  }
 }
 return {added, skipped, bundle};
}
