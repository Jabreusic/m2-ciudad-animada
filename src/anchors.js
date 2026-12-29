import {streets,terraceSeats} from './exteriores.js';
// M2 Physical Stage Anchors & Modular Furniture Registry.
// Provides exact non-clipping anchor points (sit, lie, lean, stand) for beds,
// sofas, chairs, stools, benches, tables, counters, and vehicles across all sets.

function furniturePose(def,x,y,z,yaw,scale=1){
 const {dx,dz}=def.anchor,c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:x+(dx*c+dz*s)*scale,z:z+(dz*c-dx*s)*scale,
  y:y+def.anchor.y*scale,yaw:yaw+def.anchor.yaw};
}

export const anchorModes={
 sit:'Sentarse (ajuste de altura y rodillas)',
 lie:'Acostarse (sobre cama o sofá)',
 lean:'Apoyarse (en mesa, mostrador o pared)',
 stand:'De pie junto al mueble'
};

// Modular furniture catalog with coherent real-world dimensions (meters) and anchor offsets.
// Note: sprite feet sit at y = 0.15 + anchor.y, while seated hips sit ~0.68m above feet.
// Physical bounds, seat tops and the two backrest grip positions of movable
// chairs. Local meters; +Z is the seated actor's forward direction.
export const movableChairs=Object.freeze({
 chair:Object.freeze({w:.52,h:1.02,d:.52,seatHeight:.515,grip:Object.freeze({y:.99,z:-.22,halfSpan:.18})}),
 plasticChair:Object.freeze({w:.60,h:.91,d:.60,seatHeight:.46,grip:Object.freeze({y:.88,z:-.255,halfSpan:.17})})
});
export const modularFurniture={
 bed:{label:'Cama',w:2.2,h:.78,d:1.6,anchor:{mode:'lie',dx:0,y:.52,dz:.05,yaw:0}},
 sofa:{label:'Sofá',w:2.6,h:.95,d:1.05,anchor:{mode:'sit',dx:0,y:.04,dz:.36,yaw:0}},
 chair:{label:'Silla',w:.56,h:.95,d:.56,anchor:{mode:'sit',dx:0,y:.02,dz:.18,yaw:0}},
 plasticChair:{label:'Silla plástica blanca',...movableChairs.plasticChair,anchor:{mode:'sit',dx:0,y:.02,dz:0,yaw:0}},
 stool:{label:'Taburete / Banco',w:.44,h:.65,d:.44,anchor:{mode:'sit',dx:0,y:.08,dz:.12,yaw:0}},
 bench:{label:'Banca de parque',w:1.5,h:.85,d:.52,anchor:{mode:'sit',dx:0,y:.02,dz:.18,yaw:0}},
 table:{label:'Mesa',w:1.4,h:.78,d:.85,anchor:{mode:'lean',dx:0,y:0,dz:.68,yaw:Math.PI}},
 desk:{label:'Escritorio',w:1.8,h:.78,d:.9,anchor:{mode:'sit',dx:0,y:.02,dz:.65,yaw:Math.PI}},
 counter:{label:'Mostrador',w:2.4,h:1.12,d:.8,anchor:{mode:'lean',dx:0,y:0,dz:.65,yaw:Math.PI}},
 workbench:{label:'Banco de taller',w:2.2,h:.92,d:.85,anchor:{mode:'lean',dx:0,y:0,dz:.68,yaw:Math.PI}},
 stretcher:{label:'Camilla médica',w:2.1,h:.78,d:.88,anchor:{mode:'lie',dx:0,y:.56,dz:.04,yaw:0}},
 wheelchair:{label:'Silla de ruedas',w:.72,h:1.05,d:.64,anchor:{mode:'sit',dx:0,y:.06,dz:.18,yaw:0}},
 weightBench:{label:'Banco de ejercicio',w:1.55,h:.56,d:.5,anchor:{mode:'lie',dx:0,y:.44,dz:.04,yaw:0}}
};

// Built-in physical anchors matching exact coordinates in interiors.js & world-builder.js.
export const diningTables=[{n:1,x:-3.6,z:-1.7},{n:2,x:.1,z:-1.4}];
export const diningSeats=diningTables.flatMap(({n,x,z})=>[-1,1].map(side=>({
 id:'rest_mesa'+n+(side<0?'_izq':'_der'),label:'Mesa '+n+(side<0?' izq.':' der.'),
 mode:'sit',x:x+side*1.28,y:.04,z,yaw:-side*Math.PI/2
})));
export function getSetAnchors(set,worldState){
 const list=[];
 if(set?.world){
  const w=set.world;
  const street=streets[w];
  if(street?.bench)list.push({id:w+'_banco',label:'Banco del porche',mode:'sit',x:street.bench,y:.04,z:-2.54,yaw:0});
  if(w==='casaCrisExt'){
   list.push({id:'cris_mailbox',label:'Correo de Cris',mode:'stand',x:3.4,y:0,z:-1.08,yaw:Math.PI});
   list.push({id:'cris_porch',label:'Porche Casa de Cris',mode:'stand',x:0,y:0,z:-1.8,yaw:0});
   list.push({id:'cris_sidewalk',label:'Acera Casa de Cris',mode:'stand',x:-2.2,y:0,z:-.2,yaw:0});
  }else if(w==='casaCrisInt'){
   list.push({id:'cris_coffee_table',label:'Mesa de centro',mode:'lean',x:-.4,y:0,z:-.26,yaw:Math.PI});
   list.push({id:'cris_sofa_left',label:'Sofá Cris izq.',mode:'sit',x:-1.5,y:.06,z:-2.32,yaw:0});
   list.push({id:'cris_sofa_center',label:'Sofá Cris centro',mode:'sit',x:-.4,y:.06,z:-2.32,yaw:0});
   list.push({id:'cris_sofa_right',label:'Sofá Cris der.',mode:'sit',x:.7,y:.06,z:-2.32,yaw:0});
   list.push({id:'cris_sofa_lie',label:'Acostado en sofá Cris',mode:'lie',x:-.4,y:.44,z:-2.87,yaw:0});
   list.push({id:'cris_meds_cabinet',label:'Gabinete medicamentos',mode:'stand',x:-3.25,y:0,z:-2.62,yaw:Math.PI});
   list.push({id:'cris_gym_bench',label:'Banco de pesas Cris',mode:'lie',x:4.6,y:.44,z:-2.35,yaw:0});
   list.push({id:'cris_weights_rack',label:'Rack de pesas',mode:'stand',x:3.0,y:0,z:-2.45,yaw:Math.PI});
  }else if(w==='casaCiwaExt'){
   list.push({id:'ciwa_porch',label:'Porche Casa de Ciwa',mode:'stand',x:0,y:0,z:-1.8,yaw:0});
   list.push({id:'ciwa_mailbox',label:'Buzón de cuentas',mode:'stand',x:2.3,y:0,z:-1.3,yaw:Math.PI});
  }else if(w==='casaCiwaInt'){
   list.push({id:'ciwa_sofa_left',label:'Sofá Ciwa izq.',mode:'sit',x:-2.2,y:.06,z:-2.0,yaw:0});
   list.push({id:'ciwa_sofa_center',label:'Sofá Ciwa centro',mode:'sit',x:-1.2,y:.06,z:-2.0,yaw:0});
   list.push({id:'ciwa_sofa_right',label:'Sofá Ciwa der.',mode:'sit',x:-.2,y:.06,z:-2.0,yaw:0});
   list.push({id:'ciwa_sofa_lie',label:'Acostado en sofá Ciwa',mode:'lie',x:-1.2,y:.44,z:-2.55,yaw:0});
   list.push({id:'ciwa_bills_table',label:'Mesa cuentas pendientes',mode:'lean',x:1.55,y:0,z:-1.02,yaw:Math.PI});
   list.push({id:'ciwa_shelf',label:'Estantería desordenada',mode:'stand',x:3.55,y:0,z:-2.94,yaw:Math.PI});
  }else if(w==='casaJabreuExt'){
   list.push({id:'jabreu_porch',label:'Porche Casa de Jabreu',mode:'stand',x:0,y:0,z:-1.85,yaw:0});
   list.push({id:'jabreu_intercom',label:'Timbre / Intercomunicador',mode:'stand',x:2.45,y:0,z:-1.3,yaw:Math.PI});
   list.push({id:'jabreu_sidewalk',label:'Acera Casa de Jabreu',mode:'stand',x:-2.4,y:0,z:-.2,yaw:0});
  }else if(w==='estudioJabreuInt'){
   list.push({id:'jabreu_desk_seat',label:'Silla del productor (DAW)',mode:'sit',x:-.35,y:.04,z:-2.22,yaw:Math.PI});
   list.push({id:'jabreu_vocal_booth',label:'Cabina vocal (micrófono)',mode:'stand',x:4.02,y:.04,z:-2.78,yaw:-.35});
   list.push({id:'jabreu_sofa_left',label:'Sofá del coro izq.',mode:'sit',x:-4.65,y:.06,z:-2.18,yaw:0});
   list.push({id:'jabreu_sofa_right',label:'Sofá del coro der.',mode:'sit',x:-3.45,y:.06,z:-2.18,yaw:0});
   list.push({id:'jabreu_sofa_lie',label:'Acostado en sofá estudio',mode:'lie',x:-4.05,y:.44,z:-2.78,yaw:0});
   list.push({id:'jabreu_coffee_table',label:'Mesa baja del coro',mode:'lean',x:-4.05,y:0,z:-.62,yaw:Math.PI});
   list.push({id:'jabreu_guitar_corner',label:'Rincón de guitarra',mode:'stand',x:1.75,y:0,z:-2.45,yaw:Math.PI});
  }else if(w==='parqueCancha'){
   list.push({id:'parque_banca_izq',label:'Banca glorieta',mode:'sit',x:-5.2,y:.04,z:-1.55,yaw:0});
   list.push({id:'parque_banca_centro',label:'Banca central',mode:'sit',x:-.6,y:.04,z:-1.55,yaw:0});
   list.push({id:'parque_banca_der',label:'Banca cancha',mode:'sit',x:5.4,y:.04,z:-1.08,yaw:0});
   list.push({id:'parque_glorieta',label:'Glorieta del parque',mode:'stand',x:-5.6,y:.15,z:-4.2,yaw:0});
   list.push({id:'parque_cancha_tiro',label:'Línea de tiro cancha',mode:'stand',x:5.1,y:.03,z:-4.2,yaw:Math.PI/2});
   list.push({id:'parque_paseo_oeste',label:'Paseo oeste',mode:'stand',x:-7.8,y:.03,z:.55,yaw:Math.PI/2});
   list.push({id:'parque_paseo_este',label:'Paseo este',mode:'stand',x:7.8,y:.03,z:.55,yaw:-Math.PI/2});
  }else if(w==='paseoBarrio'){
   list.push({id:'paseo_parada_banca',label:'Banca parada de guaguas',mode:'sit',x:-5.8,y:.06,z:-2.52,yaw:0});
   list.push({id:'paseo_banca_izq',label:'Banca café',mode:'sit',x:-1.8,y:.06,z:-2.58,yaw:0});
   list.push({id:'paseo_banca_der',label:'Banca avenida este',mode:'sit',x:6.2,y:.06,z:-2.58,yaw:0});
   list.push({id:'paseo_cruce',label:'Paso peatonal',mode:'stand',x:0,y:0,z:.6,yaw:0});
   list.push({id:'paseo_acera_oeste',label:'Acera oeste',mode:'stand',x:-9.5,y:.06,z:-1.4,yaw:Math.PI/2});
   list.push({id:'paseo_acera_este',label:'Acera este',mode:'stand',x:9.5,y:.06,z:-1.4,yaw:-Math.PI/2});
  }else if(w==='street'){
   list.push({id:'street_banca_izq',label:'Banca calle izq.',mode:'sit',x:-5.4,y:.06,z:-2.98,yaw:0});
   list.push({id:'street_banca_der',label:'Banca calle der.',mode:'sit',x:5.4,y:.06,z:-2.98,yaw:0});
   list.push({id:'street_cruce',label:'Cruce peatonal',mode:'stand',x:0,y:0,z:.5,yaw:0});
  }else if(w==='restauranteExt'){
   list.push({id:'rest_ext_door',label:'Entrada Restaurante',mode:'stand',x:0,y:0,z:-2.1,yaw:0});
   for(const seat of terraceSeats)list.push({...seat});
   list.push({id:'rest_ext_service',label:'Servir en terraza',mode:'lean',x:3.4,y:0,z:-.91,yaw:Math.PI});
   list.push({id:'rest_ext_menu',label:'Leer la pizarra',mode:'stand',x:-2.25,y:0,z:-1.35,yaw:Math.PI});
  }else if(w==='restauranteComedor'){
   for(const seat of diningSeats)list.push({...seat});
   for(const {n,x,z} of diningTables)list.push({id:'rest_servir_'+n,label:'Servir mesa '+n,mode:'lean',x,y:0,z:z+1.28,yaw:Math.PI});
   list.push({id:'rest_caja_staff',label:'Detrás de la caja',mode:'stand',x:3.8,y:0,z:-3.42,yaw:0});
   list.push({id:'rest_caja_cliente',label:'Frente a la caja',mode:'lean',x:3.8,y:0,z:-1.48,yaw:Math.PI});
  }else if(w==='restauranteCocina'){
   list.push({id:'rest_cocina_isla',label:'Isla de cocina',mode:'lean',x:0,y:0,z:-.4,yaw:Math.PI});
   list.push({id:'rest_cocina_estufa',label:'Frente a la estufa',mode:'stand',x:2.2,y:0,z:-2.4,yaw:Math.PI});
   list.push({id:'rest_cocina_pase',label:'Ventana de pase',mode:'lean',x:-.3,y:0,z:-2.5,yaw:Math.PI});
  }else if(w==='restauranteAlmacen'){
   list.push({id:'rest_almacen_mesa',label:'Mesa de inventario',mode:'lean',x:1.0,y:0,z:-1.53,yaw:Math.PI});
   list.push({id:'rest_almacen_estante',label:'Estantes almacén',mode:'stand',x:-2.4,y:0,z:-2.65,yaw:Math.PI});
  }else if(w==='hospital'){
   list.push({id:'hospital_bed',label:'Cama de hospital',mode:'lie',x:.2,y:.60,z:-2.55,yaw:0});
   list.push({id:'hospital_bedside',label:'Junto a la cama',mode:'stand',x:-1.9,y:0,z:-1.9,yaw:.8});
  }else if(w==='school'){
   list.push({id:'school_desk_left',label:'Pupitre izq.',mode:'sit',x:-3.2,y:.02,z:-.65,yaw:Math.PI});
   list.push({id:'school_desk_center',label:'Pupitre centro',mode:'sit',x:0,y:.02,z:-.65,yaw:Math.PI});
   list.push({id:'school_desk_right',label:'Pupitre der.',mode:'sit',x:3.2,y:.02,z:-.65,yaw:Math.PI});
  }else if(w==='office'){
   list.push({id:'office_desk_left',label:'Escritorio izq.',mode:'sit',x:-3,y:.02,z:-1.65,yaw:Math.PI});
   list.push({id:'office_desk_right',label:'Escritorio der.',mode:'sit',x:2.8,y:.02,z:-1.65,yaw:Math.PI});
  }else if(w==='police'){
   list.push({id:'police_desk',label:'Mostrador policial',mode:'lean',x:-2.4,y:0,z:-1.45,yaw:Math.PI});
  }else if(w==='bedroom'){
   list.push({id:'bed',label:'Cama',mode:'lie',x:.6,y:.54,z:-2.45,yaw:0});
   list.push({id:'bed_edge',label:'Borde de la cama',mode:'sit',x:.6,y:.04,z:-1.52,yaw:0});
   list.push({id:'desk',label:'Escritorio',mode:'sit',x:-3.2,y:.02,z:-1.65,yaw:Math.PI});
  }else if(w==='workshop'){
   list.push({id:'workbench',label:'Banco de taller',mode:'lean',x:0,y:0,z:-1.65,yaw:Math.PI});
  }else if(w==='bathroom'){
   list.push({id:'bathroom_vanity',label:'Lavamanos / Espejo',mode:'lean',x:.6,y:0,z:-2.35,yaw:Math.PI});
   list.push({id:'bathtub',label:'Bañera',mode:'lie',x:-3.4,y:.46,z:-2.6,yaw:0});
  }else if(w==='gym'){
   list.push({id:'gym_bench',label:'Banco de pesas',mode:'lie',x:0,y:.44,z:-2.15,yaw:0});
   list.push({id:'gym_bag',label:'Saco de boxeo',mode:'stand',x:4.4,y:0,z:-1.8,yaw:Math.PI/2});
  }else if(w==='restaurant'){
   list.push({id:'restaurant_left',label:'Mesa izq.',mode:'sit',x:-5.2,y:.04,z:-2.1,yaw:Math.PI/2});
   list.push({id:'restaurant_center',label:'Mesa centro',mode:'sit',x:-1.05,y:.04,z:-2.1,yaw:Math.PI/2});
   list.push({id:'restaurant_right',label:'Mesa der.',mode:'sit',x:3.15,y:.04,z:-2.1,yaw:Math.PI/2});
   list.push({id:'restaurant_bar',label:'Barra',mode:'lean',x:0,y:0,z:-2.95,yaw:Math.PI});
  }else if(w==='bank'){
   list.push({id:'bank_teller',label:'Ventanilla',mode:'lean',x:-1.4,y:0,z:-1.75,yaw:Math.PI});
   list.push({id:'bank_bench',label:'Banca espera',mode:'sit',x:3.8,y:.04,z:-.55,yaw:0});
  }else if(w==='courtroom'){
   list.push({id:'judge_bench',label:'Estrado del juez',mode:'sit',x:0,y:.52,z:-3.2,yaw:0});
   list.push({id:'witness_stand',label:'Estación de testigo',mode:'sit',x:3.6,y:.14,z:-2.5,yaw:0});
   list.push({id:'court_table_left',label:'Mesa defensa',mode:'sit',x:-3.2,y:.02,z:.1,yaw:Math.PI});
   list.push({id:'court_table_right',label:'Mesa fiscalía',mode:'sit',x:3.2,y:.02,z:.1,yaw:Math.PI});
  }else if(w==='subway'){
   list.push({id:'subway_seat_left',label:'Asiento metro izq.',mode:'sit',x:-2.6,y:.06,z:-2.9,yaw:0});
   list.push({id:'subway_seat_right',label:'Asiento metro der.',mode:'sit',x:2.6,y:.06,z:-2.9,yaw:0});
   list.push({id:'subway_pole',label:'Tubo central',mode:'lean',x:-.2,y:0,z:-1.65,yaw:0});
  }else if(w==='library'){
   list.push({id:'library_desk_left',label:'Mesa lectura izq.',mode:'sit',x:-1.6,y:.02,z:-.45,yaw:Math.PI});
   list.push({id:'library_desk_right',label:'Mesa lectura der.',mode:'sit',x:1.6,y:.02,z:-.45,yaw:Math.PI});
  }else if(w==='cinema'){
   list.push({id:'cinema_seat_left',label:'Butaca izq.',mode:'sit',x:-1.6,y:.06,z:-1.6,yaw:Math.PI});
   list.push({id:'cinema_seat_center',label:'Butaca centro',mode:'sit',x:0,y:.06,z:-1.6,yaw:Math.PI});
   list.push({id:'cinema_seat_right',label:'Butaca der.',mode:'sit',x:1.6,y:.06,z:-1.6,yaw:Math.PI});
  }else if(w==='club'){
   list.push({id:'dj_booth',label:'Cabina DJ',mode:'lean',x:0,y:0,z:-3.45,yaw:0});
   list.push({id:'club_bar',label:'Barra discoteca',mode:'lean',x:-5.0,y:0,z:-1.55,yaw:Math.PI});
   list.push({id:'club_sofa',label:'Sofá VIP',mode:'sit',x:4.8,y:.06,z:-1.8,yaw:0});
  }else if(w==='garage'){
   list.push({id:'garage_bench',label:'Gabinete herramientas',mode:'lean',x:-5.2,y:0,z:-2.1,yaw:Math.PI});
   list.push({id:'garage_stool',label:'Zona de trabajo',mode:'stand',x:0,y:0,z:-1.6,yaw:0});
  }else if(w==='kitchenWorld'){
   list.push({id:'kitchen_counter',label:'Mostrador cocina',mode:'lean',x:-1.2,y:0,z:-2.45,yaw:Math.PI});
   list.push({id:'kitchen_island',label:'Isla de cocina',mode:'lean',x:0,y:0,z:-.35,yaw:Math.PI});
  }else if(w==='livingRoom'){
   list.push({id:'living_sofa_left',label:'Sofá izq.',mode:'sit',x:-1.2,y:.06,z:-2.0,yaw:0});
   list.push({id:'living_sofa_center',label:'Sofá centro',mode:'sit',x:0,y:.06,z:-2.0,yaw:0});
   list.push({id:'living_sofa_right',label:'Sofá der.',mode:'sit',x:1.2,y:.06,z:-2.0,yaw:0});
   list.push({id:'living_sofa_lie',label:'Acostado en sofá',mode:'lie',x:0,y:.44,z:-2.45,yaw:0});
  }else if(w==='patio'){
   list.push({id:'patio_bench',label:'Mesa picnic',mode:'sit',x:-2.4,y:.04,z:-1.2,yaw:Math.PI});
   list.push({id:'patio_grill',label:'Parrilla',mode:'stand',x:2.6,y:0,z:-2.4,yaw:Math.PI/2});
  }else if(w==='prison'){
   list.push({id:'prison_bed',label:'Litera celda',mode:'lie',x:-4.2,y:.44,z:-2.1,yaw:0});
   list.push({id:'prison_bars',label:'Rejas',mode:'lean',x:0,y:0,z:-3.1,yaw:Math.PI});
  }else if(w==='hotel'){
   list.push({id:'hotel_desk',label:'Recepción hotel',mode:'lean',x:0,y:0,z:-1.95,yaw:Math.PI});
   list.push({id:'hotel_sofa',label:'Sofá lobby',mode:'sit',x:-5.2,y:.06,z:-1.4,yaw:0});
  }else if(w==='supermarket'){
   list.push({id:'checkout',label:'Caja supermercado',mode:'lean',x:0,y:0,z:-1.2,yaw:Math.PI});
  }else if(w==='carInterior'){
   list.push({id:'car_driver',label:'Asiento conductor',mode:'sit',x:-1.6,y:.06,z:-.65,yaw:0});
   list.push({id:'car_passenger',label:'Asiento copiloto',mode:'sit',x:1.6,y:.06,z:-.65,yaw:0});
  }else if(w==='carroConchoInt'){
   // 1 chofer + 2 pasajeros delante + 4 pasajeros atrás = 7 anclajes reales
   list.push({id:'concho_chofer',label:'Chofer (volante)',mode:'sit',x:-1.55,y:.04,z:-.55,yaw:0});
   list.push({id:'concho_delante_1',label:'Pasajero delante 1 (medio)',mode:'sit',x:-.08,y:.04,z:-.55,yaw:0});
   list.push({id:'concho_delante_2',label:'Pasajero delante 2 (puerta)',mode:'sit',x:1.35,y:.04,z:-.55,yaw:0});
   list.push({id:'concho_atras_1',label:'Pasajero atrás 1 (izq.)',mode:'sit',x:-2.4,y:.26,z:-2.35,yaw:0});
   list.push({id:'concho_atras_2',label:'Pasajero atrás 2 (centro-izq.)',mode:'sit',x:-.8,y:.26,z:-2.35,yaw:0});
   list.push({id:'concho_atras_3',label:'Pasajero atrás 3 (centro-der.)',mode:'sit',x:.8,y:.26,z:-2.35,yaw:0});
   list.push({id:'concho_atras_4',label:'Pasajero atrás 4 (der.)',mode:'sit',x:2.4,y:.26,z:-2.35,yaw:0});
  }else if(w==='guaguaInt'){
   list.push({id:'guagua_chofer',label:'Chofer de la guagua',mode:'sit',x:-5.1,y:.08,z:-1.92,yaw:.35});
   list.push({id:'guagua_asiento_1',label:'Asiento 1 (izq.)',mode:'sit',x:-2.5,y:.06,z:-2.35,yaw:0});
   list.push({id:'guagua_asiento_2',label:'Asiento 2',mode:'sit',x:-.8,y:.06,z:-2.35,yaw:0});
   list.push({id:'guagua_asiento_3',label:'Asiento 3 (centro)',mode:'sit',x:.9,y:.06,z:-2.35,yaw:0});
   list.push({id:'guagua_asiento_4',label:'Asiento 4',mode:'sit',x:2.6,y:.06,z:-2.35,yaw:0});
   list.push({id:'guagua_asiento_5',label:'Asiento 5 (der.)',mode:'sit',x:4.3,y:.06,z:-2.35,yaw:0});
   list.push({id:'guagua_cobrador',label:'Cobrador (puerta lateral)',mode:'stand',x:5.45,y:.04,z:-1.25,yaw:-.35});
   list.push({id:'guagua_pasillo_1',label:'Pasajero de pie izq.',mode:'stand',x:-1.65,y:0,z:-.75,yaw:0});
   list.push({id:'guagua_pasillo_2',label:'Pasajero de pie der.',mode:'stand',x:1.75,y:0,z:-.75,yaw:0});
  }else if(w==='busInterior'){
   list.push({id:'bus_seat_left',label:'Asiento guagua izq.',mode:'sit',x:-3.4,y:.06,z:-2.1,yaw:0});
   list.push({id:'bus_seat_center',label:'Asiento guagua centro',mode:'sit',x:0,y:.06,z:-2.1,yaw:0});
   list.push({id:'bus_seat_right',label:'Asiento guagua der.',mode:'sit',x:3.4,y:.06,z:-2.1,yaw:0});
  }else if(w==='airplane'){
   list.push({id:'plane_seat_left',label:'Asiento avión izq.',mode:'sit',x:-3.2,y:.06,z:-1.85,yaw:0});
   list.push({id:'plane_seat_center',label:'Asiento avión centro',mode:'sit',x:0,y:.06,z:-1.85,yaw:0});
   list.push({id:'plane_seat_right',label:'Asiento avión der.',mode:'sit',x:3.2,y:.06,z:-1.85,yaw:0});
  }else if(w==='ship'){
   list.push({id:'ship_rail',label:'Baranda del barco',mode:'lean',x:0,y:0,z:-3.25,yaw:Math.PI});
  }else if(w==='hell'){
   list.push({id:'hell_door_1',label:'Frente a puerta 1',mode:'stand',x:-3.8,y:0,z:-2.2,yaw:0});
   list.push({id:'hell_door_2',label:'Frente a puerta 2',mode:'stand',x:0,y:0,z:-2.2,yaw:0});
   list.push({id:'hell_door_3',label:'Frente a puerta 3',mode:'stand',x:3.8,y:0,z:-2.2,yaw:0});
  }else if(w==='heaven'){
   list.push({id:'heaven_gate',label:'Puerta dorada',mode:'stand',x:0,y:0,z:-2.5,yaw:0});
  }
  // Custom world furniture anchors (V3)
  if(Array.isArray(set.customWorld?.furniture)){
   set.customWorld.furniture.forEach((f,i)=>{
    const def=modularFurniture[f?.type];
    if(!def)return;
    list.push({
     id:f.id||('furn_'+(i+1)),
     label:f.label||def.label,
     mode:def.anchor.mode,
     ...furniturePose(def,+f.x||0,+f.y||0,Number.isFinite(+f.z)?+f.z:-2.2,+f.yaw||0)
    });
   });
  }
 }else if(set?.inside){
  const p=set.place??0, sp=set.space??'inside';
  if(sp==='bedroom'){
   // Matches interiors.js bedroom bed at (.6, .78, -2.7)
   list.push({id:'bed',label:'Cama',mode:'lie',x:.6,y:.54,z:-2.45,yaw:0});
   list.push({id:'bed_edge',label:'Borde de la cama',mode:'sit',x:.6,y:.04,z:-1.52,yaw:0});
   list.push({id:'nightstand',label:'Mesita de noche',mode:'stand',x:-1.65,y:0,z:-2.25,yaw:.5});
  }else if(sp==='kitchen'){
   list.push({id:'counter',label:'Mostrador cocina',mode:'lean',x:0,y:0,z:-2.35,yaw:Math.PI});
   list.push({id:'stove',label:'Estufa',mode:'stand',x:2.7,y:0,z:-2.35,yaw:Math.PI});
  }else if(p===5){
   // Casa · Sala sofa at (0, .94, -2.83) — feet in front of cushion, hips on seat
   list.push({id:'sofa_left',label:'Sofá izquierda',mode:'sit',x:-1.45,y:.06,z:-2.14,yaw:0});
   list.push({id:'sofa_center',label:'Sofá centro',mode:'sit',x:0,y:.06,z:-2.14,yaw:0});
   list.push({id:'sofa_right',label:'Sofá derecha',mode:'sit',x:1.45,y:.06,z:-2.14,yaw:0});
   list.push({id:'sofa_lie',label:'Acostado en sofá',mode:'lie',x:0,y:.44,z:-2.55,yaw:0});
   list.push({id:'coffee_table',label:'Mesa de centro',mode:'lean',x:0,y:0,z:-1.0,yaw:Math.PI});
  }else if(p===0||p===2){
   list.push({id:'counter',label:'Mostrador',mode:'lean',x:0,y:0,z:-1.45,yaw:Math.PI});
   list.push({id:'counter_behind',label:'Detrás del mostrador',mode:'stand',x:0,y:0,z:-2.95,yaw:0});
  }else if(p===3){
   list.push({id:'domino_left',label:'Mesa dominó izq.',mode:'sit',x:-1.49,y:.04,z:-2.32,yaw:Math.PI/2});
   list.push({id:'domino_right',label:'Mesa dominó der.',mode:'sit',x:1.49,y:.04,z:-2.32,yaw:-Math.PI/2});
  }else if(p===4){
   list.push({id:'table_left',label:'Mesa Kanajo izq.',mode:'sit',x:-2.23,y:.04,z:-2.52,yaw:-Math.PI/2});
   list.push({id:'table_right',label:'Mesa Kanajo der.',mode:'sit',x:2.23,y:.04,z:-2.52,yaw:Math.PI/2});
  }else if(p===7||p===8){
   list.push({id:'chair_left',label:'Silla izq.',mode:'sit',x:-3.6,y:.08,z:-2.15,yaw:0});
   list.push({id:'chair_center',label:'Silla centro',mode:'sit',x:0,y:.08,z:-2.15,yaw:0});
   list.push({id:'chair_right',label:'Silla der.',mode:'sit',x:3.6,y:.08,z:-2.15,yaw:0});
  }else if(p===9){
   list.push({id:'cafe_counter',label:'Barra café',mode:'lean',x:-2.4,y:0,z:-1.55,yaw:Math.PI});
   list.push({id:'cafe_seat_left',label:'Silla café izq.',mode:'sit',x:2.1,y:.04,z:-2.22,yaw:Math.PI/2});
   list.push({id:'cafe_seat_right',label:'Silla café der.',mode:'sit',x:4.7,y:.04,z:-2.22,yaw:-Math.PI/2});
  }else if(p===10){
   list.push({id:'office_chair',label:'Silla de oficina',mode:'sit',x:0,y:.04,z:-1.38,yaw:Math.PI});
  }else if(p===11){
   list.push({id:'studio_sofa',label:'Sofá estudio',mode:'sit',x:0,y:.06,z:-2.28,yaw:0});
  }
 }

 // Also generate dynamic anchors for every placed modular furniture or custom-anchor object in worldState
 if(worldState?.objects){
  for(const obj of worldState.objects.values()){
   if(obj.owner>=0||obj.containerId||['hidden','broken','consumed','stored'].includes(obj.state)||
      obj.world&&obj.world!==set?.world&&obj.world!==set?.customWorld?.id||
      obj.setting&&obj.setting!==set?.setting||obj.zone>=0&&obj.zone!==set?.place||
      obj.space&&obj.space!=='any'&&obj.space!==set?.space)continue;
   const legacyDrawer=obj.id==='gaveta_ciwa'&&obj.anchor?.dx===.96&&obj.anchor?.dz===0;
   if((obj.type==='drawerCabinet'||obj.type==='door')&&(!obj.anchor||legacyDrawer)){
    const angle=(obj.yaw||0)*Math.PI/180,scale=obj.scale??1;
    const front=obj.type==='door' ? .68 : .57*scale+.39;
    const side=obj.type==='door' ? .22*scale : 0;
    list.push({id:obj.id,objectId:obj.id,label:obj.label,mode:'stand',
     x:obj.x+side*Math.cos(angle)+front*Math.sin(angle),
     z:obj.z-side*Math.sin(angle)+front*Math.cos(angle),y:0,yaw:Math.atan2(-Math.sin(angle),-Math.cos(angle))});
    continue;
   }
   if(obj.anchor&&typeof obj.anchor==='object'){
    list.push({
     id:obj.id,
     label:obj.label||'Punto de interacción',
     mode:Object.hasOwn(anchorModes,obj.anchor.mode)?obj.anchor.mode:'stand',
     x:obj.x+(+obj.anchor.dx||0),
     y:obj.y+(+obj.anchor.dy||0),
     z:obj.z+(+obj.anchor.dz||0),
     yaw:Number.isFinite(+obj.anchor.yaw)?+obj.anchor.yaw:0,
     objectId:obj.id
    });
    continue;
   }
   const def=modularFurniture[obj.type];
   if(!def)continue;
   list.push({
    id:obj.id,
    label:obj.label||def.label,
    mode:def.anchor.mode,
    ...furniturePose(def,obj.x,def.anchor.mode==='sit'?Math.max(0,obj.y-.15):obj.y,obj.z,(obj.yaw||0)*Math.PI/180,obj.scale??1),
    objectId:obj.id
   });
  }
 }
 return list;
}

export function resolveAnchorTarget(anchors,ref){
 if(!ref||!anchors?.length)return null;
 const id=typeof ref==='string'?ref:ref.target||ref.anchor||ref.id;
 if(!id)return null;
 const found=anchors.find(a=>a.id===id);
 if(!found)return null;
 const mode=(typeof ref==='object'&&ref.mode&&Object.hasOwn(anchorModes,ref.mode))?ref.mode:found.mode;
 return {
  ...found,
  mode,
  x:found.x+(Number.isFinite(+ref?.dx)?+ref.dx:0),
  y:found.y+(Number.isFinite(+ref?.dy)?+ref.dy:0),
  z:found.z+(Number.isFinite(+ref?.dz)?+ref.dz:0),
  yaw:Number.isFinite(+ref?.yaw)?+ref.yaw:found.yaw
 };
}
