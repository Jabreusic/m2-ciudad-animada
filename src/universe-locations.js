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
   {id:'carta_cris',type:'paper',label:'Carta para Cris',world:'casaCrisExt',x:3.4,y:1.21,z:-1.83,color:'#fff0bd'},
   {id:'cajon_cris',type:'drawerCabinet',label:'Cómoda de Cris',world:'casaCrisInt',x:-5.65,y:.14,z:-.65,yaw:90,color:'#33685e'},
   {id:'llaves_cris',type:'keys',label:'Llaves de la casa',world:'casaCrisInt',containerId:'cajon_cris'},
   {id: 'mancuerna_cris_1', type: 'dumbbell', label: 'Mancuerna 1', world: 'casaCrisInt', x: 2.75, y: 0.92, z: -3.35, color: '#2d3640'},
   {id: 'mancuerna_cris_2', type: 'dumbbell', label: 'Mancuerna 2', world: 'casaCrisInt', x: 3.25, y: 0.92, z: -3.35, color: '#2d3640'},
   {id: 'mancuerna_cris_suelo', type: 'dumbbell', label: 'Mancuerna lista', world: 'casaCrisInt', x: 3.7, y: 0.14, z: -1.45, color: '#2d3640'},
   {id: 'medicamentos_cris', type: 'medicine', label: 'Medicamentos de Cris', world: 'casaCrisInt', x: -3.7, y: 1.08, z: -3.45, color: '#e04343'},
   {id: 'botiquin_cris', type: 'medkit', label: 'Botiquín ordenado', world: 'casaCrisInt', x: -3.05, y: 1.08, z: -3.45, color: '#f2f6fa'},
   {id: 'batido_cris', type: 'cup', label: 'Batido / Taza', world: 'casaCrisInt', x: -0.75, y: 0.56, z: -1.15, color: '#3ea38e'},
   {id: 'celular_cris', type: 'phone', label: 'Celular de Cris', world: 'casaCrisInt', x: 0.1, y: 0.56, z: -1.15, color: '#26323d'},
   {id: 'ventilador_cris', type: 'fan', label: 'Ventilador de sala', world: 'casaCrisInt', x: -3.35, y: 0.14, z: -.55, scale:.8, powered: true}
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
   {id: 'caja_porche_ciwa', type: 'box', label: 'Caja olvidada en porche', world: 'casaCiwaExt', x: -1.16, y: 0.19, z: -1.55, color: '#b58450'},
   {id: 'cuenta_buzon_ciwa', type: 'paper', label: 'Aviso de cobro', world: 'casaCiwaExt', x: 2.3, y: 1.16, z: -2.05, color: '#ffebd6'},
   {id: 'cuentas_ciwa_1', type: 'document', label: 'Recibo de luz', world: 'casaCiwaInt', x: 2.1, y: 0.8, z: -2.0, color: '#fff4d6'},
   {id: 'cuentas_ciwa_2', type: 'paper', label: 'Factura vencida', world: 'casaCiwaInt', x: 2.85, y: 0.8, z: -1.88, color: '#ffd9cc'},
   {id: 'billetera_ciwa', type: 'wallet', label: 'Billetera de Ciwa', world: 'casaCiwaInt', x: 2.5, y: 0.8, z: -2.28, color: '#593822'},
   {id: 'llaves_perdidas_ciwa', type: 'keys', label: 'Llaves perdidas', world: 'casaCiwaInt', x: -2.65, y: 0.14, z: -1.25, color: '#f2c94c'},
   {id: 'ropa_tirada_ciwa', type: 'clothes', label: 'Ropa tirada', world: 'casaCiwaInt', x: -0.4, y: 0.14, z: -1.1, color: '#e0663c'},
   {id:'vaso_ciwa',type:'glass',label:'Vaso de Ciwa',world:'casaCiwaInt',containerId:'gaveta_ciwa'},
   {id:'gaveta_ciwa',type:'drawerCabinet',label:'Gaveta de Ciwa',world:'casaCiwaInt',x:-4.55,y:.14,z:-.8,yaw:90,color:'#985932',collider:{w:1.12,d:1.14},anchor:{mode:'stand',dx:.96,dz:0,yaw:-Math.PI/2}},
   {id: 'caja_ciwa_1', type: 'box', label: 'Caja de trastos', world: 'casaCiwaInt', x: -3.7, y: 0.14, z: -2.5, color: '#b58450'},
   {id: 'caja_ciwa_2', type: 'box', label: 'Caja sin abrir', world: 'casaCiwaInt', x: 4.35, y: 0.14, z: -2.15, color: '#a37544'},
   {id: 'plato_ciwa', type: 'plate', label: 'Plato de ayer', world: 'casaCiwaInt', x: 1.75, y: 0.8, z: -1.85, color: '#ffffff'},
   {id: 'silla_ciwa', type: 'chair', label: 'Silla movible', world: 'casaCiwaInt', x: 2.5, y: 0.14, z: -0.62, yaw: 165, color: '#8f5534'},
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
   {id:'jugo_terraza',type:'glass',label:'Jugo de tamarindo',world:'restauranteExt',x:3.4,y:.91,z:-1.62},
   {id:'menu_terraza',type:'document',label:'Menu de la terraza',world:'restauranteExt',x:3.18,y:.91,z:-2.18,color:'#efd39a'},
   {id:'registradora_rest',type:'cashRegister',label:'Caja del comedor',world:'restauranteComedor',x:3.8,y:1.16,z:-2.53,yaw:180,powered:true,state:'closed'},
   {id:'cambio_rest',type:'money',label:'Cambio de caja',world:'restauranteComedor',containerId:'registradora_rest',color:'#76bb7c'},
   {id: 'dinero_caja', type: 'money', label: 'Efectivo de caja', world: 'restauranteComedor', x: 3.2, y: 1.16, z: -2.35, color: '#43a047'},
   {id: 'comanda_caja', type: 'clipboard', label: 'Comandas pendientes', world: 'restauranteComedor', x: 4.35, y: 1.16, z: -2.35, color: '#8c5a34'},
   {id: 'plato_comedor_1', type: 'plate', label: 'Plato servido', world: 'restauranteComedor', x: -3.85, y: 0.885, z: -1.7, color: '#ffffff'},
   {id: 'comida_comedor_1', type: 'food', label: 'Plato del día', world: 'restauranteComedor', x: -3.35, y: 0.885, z: -1.7, color: '#d97a36'},
   {id: 'vaso_comedor_1', type: 'glass', label: 'Jugo natural', world: 'restauranteComedor', x: 0.3, y: 0.885, z: -1.4, color: '#f2b744'},
   {id: 'menu_comedor', type: 'document', label: 'Carta del menú', world: 'restauranteComedor', x: -0.15, y: 0.885, z: -1.4, color: '#fff5e0'},
   {id: 'estufa_rest', type: 'stove', label: 'Estufa industrial', world: 'restauranteCocina', x: 2.2, y: 0.14, z: -3.45, powered: true},
   {id: 'olla_rest', type: 'pot', label: 'Olla de guiso', world: 'restauranteCocina', x: 2.0, y: 1.72, z: -3.15},
   {id: 'nevera_rest', type: 'fridge', label: 'Nevera cocina', world: 'restauranteCocina', x: -3.2, y: 0.14, z: -3.45},
   {id: 'licuadora_rest', type: 'blender', label: 'Licuadora de jugos', world: 'restauranteCocina', x: -1.3, y: 1.18, z: -3.35},
   {id: 'sarten_cocina', type: 'pan', label: 'Sartén caliente', world: 'restauranteCocina', x: 0.35, y: 1.18, z: -1.4, color: '#2c323b'},
   {id: 'plato_cocina', type: 'plate', label: 'Plato para montar', world: 'restauranteCocina', x: -0.45, y: 1.18, z: -1.4, color: '#ffffff'},
   {id: 'comida_cocina', type: 'food', label: 'Orden lista', world: 'restauranteCocina', x: -0.45, y: 1.21, z: -1.4, color: '#d97a36'},
   {id: 'escoba_cocina', type: 'broom', label: 'Escoba de turno', world: 'restauranteCocina', x: 3.9, y: 0.14, z: -2.9, color: '#b87c4b'},
   {id: 'caja_almacen_1', type: 'crate', label: 'Caja de provisiones', world: 'restauranteAlmacen', x: -1.8, y: 0.24, z: -1.6, color: '#8c6239'},
   {id: 'caja_almacen_2', type: 'box', label: 'Caja de salsas', world: 'restauranteAlmacen', x: -0.8, y: 0.24, z: -1.7, color: '#b8864b'},
   {id: 'barril_almacen', type: 'barrel', label: 'Barril de aceite', world: 'restauranteAlmacen', x: 2.55, y: 0.24, z: -2.0, color: '#2d6b8a'},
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
  name: 'Casa y Estudio de Jabreu',
  shortName: 'Estudio Jabreu',
  status: 'ready',
  priority: 'upcoming',
  identity: 'Casa moderna de barrio y estudio casero con cabina vocal de cristal, DAW doble monitor, guitarra y sofá del coro.',
  narrativeUse: 'Grabaciones improvisadas, sesiones nocturnas, beats, llegadas al porche y colaboraciones musicales del coro.',
  defaultSpace: 'interior',
  dayNight: {
   day: {light: 'day', ambience: 'indoor', extAmbience: 'city'},
   night: {light: 'neon', ambience: 'indoor', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Exterior / Casa de Jabreu', world: 'casaJabreuExt', inside: false},
   {id: 'interior', label: 'Estudio Casero y Cabina', world: 'estudioJabreuInt', inside: true}
  ],
  doors: [
   {id: 'puerta_jabreu_ext', label: 'CASA DE JABREU', world: 'casaJabreuExt', x: 0, y: 0.14, z: -3.6, yaw: 0, color: '#243c52', state: 'closed', locked: false},
   {id: 'puerta_estudio_jabreu', label: 'SALIDA · PORCHE', world: 'estudioJabreuInt', x: -6.1, y: 0.14, z: -3.95, yaw: 0, color: '#243c52', state: 'closed', locked: false}
  ],
  props: [
   {id: 'audifonos_jabreu', type: 'headphones', label: 'Audífonos de estudio', world: 'estudioJabreuInt', x: -0.95, y: 0.83, z: -2.95, color: '#e0533c'},
   {id: 'taza_estudio', type: 'cup', label: 'Café de sesión', world: 'estudioJabreuInt', x: 0.88, y: 0.83, z: -2.98, color: '#f2e8d5'},
   {id: 'letras_jabreu', type: 'sheetMusic', label: 'Hoja de letras', world: 'estudioJabreuInt', x: -4.15, y: 0.51, z: -1.35, color: '#fffbf0'},
   {id: 'mic_mano_jabreu', type: 'mic', label: 'Micrófono portátil', world: 'estudioJabreuInt', x: -3.62, y: 0.51, z: -1.3, color: '#2d3748'},
   {id: 'guitarra_jabreu', type: 'guitar', label: 'Guitarra acústica de Jabreu', world: 'estudioJabreuInt', x: 2.22, y: 0.16, z: -2.95, color: '#c77b38'},
   {id: 'cables_jabreu', type: 'cables', label: 'Cables de audio', world: 'estudioJabreuInt', x: 1.32, y: 0.16, z: -3.05, color: '#1e242c'}
  ],
  anchors: [
   'casaJabreuExt_banco', 'jabreu_porch', 'jabreu_intercom', 'jabreu_sidewalk',
   'jabreu_desk_seat', 'jabreu_vocal_booth', 'jabreu_sofa_left', 'jabreu_sofa_right', 'jabreu_sofa_lie', 'jabreu_coffee_table', 'jabreu_guitar_corner'
  ]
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
  name: 'Parque, Cancha y Avenida',
  shortName: 'Parque / Cancha',
  status: 'ready',
  priority: 'upcoming',
  identity: 'Coro de amigos, media cancha de baloncesto, glorieta, paseo peatonal y avenida del barrio para escenas de desplazamiento.',
  narrativeUse: 'Retas deportivas, caminatas largas de diálogo, persecuciones, reuniones del grupo completo y presentación de personajes nuevos.',
  defaultSpace: 'exterior',
  dayNight: {
   day: {light: 'day', ambience: 'city', extAmbience: 'city'},
   night: {light: 'night', ambience: 'night', extAmbience: 'night'}
  },
  spaces: [
   {id: 'exterior', label: 'Parque y Cancha', world: 'parqueCancha', inside: false},
   {id: 'avenida', label: 'Avenida del Barrio (Desplazamiento)', world: 'paseoBarrio', inside: false}
  ],
  doors: [],
  props: [
   {id: 'pelota_cancha', type: 'ball', label: 'Pelota de baloncesto', world: 'parqueCancha', x: 5.2, y: 0.22, z: -3.5, color: '#e06b2b'},
   {id: 'agua_cancha', type: 'waterBottle', label: 'Botella de agua', world: 'parqueCancha', x: 5.85, y: 0.66, z: -1.16, color: '#3db8e0'},
   {id: 'mochila_parque', type: 'backpack', label: 'Mochila en banca', world: 'parqueCancha', x: -0.15, y: 0.66, z: -1.62, color: '#355c8a'},
   {id: 'radio_parque', type: 'radio', label: 'Bocina portátil', world: 'parqueCancha', x: -4.75, y: 0.66, z: -1.62, color: '#2a3440'}
  ],
  anchors: [
   'parque_banca_izq', 'parque_banca_centro', 'parque_banca_der', 'parque_glorieta', 'parque_cancha_tiro', 'parque_paseo_oeste', 'parque_paseo_este',
   'paseo_parada_banca', 'paseo_banca_izq', 'paseo_banca_der', 'paseo_cruce', 'paseo_acera_oeste', 'paseo_acera_este'
  ]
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
