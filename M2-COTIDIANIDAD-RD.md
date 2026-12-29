# M2 Ciudad Animada — Pack Cotidianidad Dominicana
Estado: diseño y hoja de ruta. Actualización: carroConcho (7 plazas), guagua (8 plazas) e interiores respectivos ya tienen pruebas estructurales; las interacciones completas de pasajeros descritas abajo siguen siendo objetivos, no garantías.
Objetivo: que los episodios ocurran en un barrio dominicano reconocible. Los escenarios no son decorados estáticos: objetos, personajes, tránsito, sonido y acciones deben reaccionar.

## 1. Transporte popular (prioridad alta)
### Motoconcho
Base existente: motorcycle/scooter, 2 asientos, boardVehicle/exitVehicle/vehicleMove y modelo con parrilla/estribos.
- Roles separados: conductor agarra manubrio; pasajero se monta detrás, apoya ambos pies en los estribos y manos en parrilla o cintura del conductor según acción.
- Montar/desmontar con aproximación, paso de pierna y transferencia de peso, sin teleport; frenar y arrancar con inercia.
- Planos: lateral en parada, 3/4 frontal, espalda y seguimiento en calle.
- Audio: motor, pito, guagua pasando, negociación del pasaje.
- QA: dos actores y tres ángulos, contacto de pies y manos estable, sin atravesar asiento ni duplicar conductor.

### Carro de concho
Base actual: taxi/car tienen cuatro plazas totales; interior solo dos asientos delanteros, dos anclajes.
- Crear variante narrativa con conductor + dos pasajeros delante + cuatro detrás (7 actores), representada como situación de hacinamiento cómica, no como recomendación real de seguridad.
- Interior ajustado a carro popular: tablero, palanca, volante, retrovisor, asientos gastados, puertas, ventanas, ruta en parabrisas; banco trasero continuo, no sillas aisladas.
- Slots de pelvis, pie, hombro, mano y mirada: pose de hombros girados, manos en regazo, rodillas y codos que se adaptan a vecinos; nadie atraviesa a otro; sin escalar cabezas ni clonar muñecos.
- Vistas de cámara interior frontal, desde asiento trasero, lateral y plano exterior. Fondo callejero que avanza.
- Frenazo cómico: reacción corporal conjunta con distintos desfases, sin teletransporte.
- Ejemplo: Ciwa pide "una esquina", y el pasajero de alante tiene que salir para dejarlo bajar.

### Guagua voladora
Base actual: bus, 4 plazas totales; interior con 3 anclajes amplios. Falta variante minibus/guagua popular.
- Chofer, cobrador, filas reales, pasajeros sentados y de pie (agarre de barra), puerta, escalón; subir/pagar/caminar/sentarse/bajar.
- Capacidad según el vehículo, sin sobrescribir ocupantes cuando esté lleno; corregir asignación actual de plaza que puede reemplazar a un ocupante.
- Exterior con rótulos de ruta ficticios, parada, polvo, gente esperando, tráfico; interiores con vista móvil por ventana.
- Sonido: cobrador, monedas, motor, pito, baches. No usar grabaciones musicales protegidas.
- QA: asientos/agarres correctos, tránsito de entrada y salida, ningún personaje flota.

## 2. Colmado de barrio (prioridad alta)
Base: escenario shop, mostrador, estantes, botella, vaso, can, libreta de fiado, dinero, mesas, sillas.
- Extensión exterior/terraza: mesa cuadrada de dominó con cuatro posiciones, sillas plásticas, nevera, canastas, luces, letrero pintado, gente alrededor.
- Dominó visible: 28 fichas numeradas, cara/dorso, zona de mano, inventario y mesa, arrastrar/voltear/colocar/golpear, turno y reacción. No hace falta simular toda una partida para una escena: estado de fichas consistente y coreografía de mano sí.
- Interacciones: servir y destapar botella, vasos de distintos niveles, pagar, fiar, contar billetes, entregar cambio, apuntar en libreta.
- El colmado tiene vida fuera del diálogo principal: espectadores se ríen, discuten, miran el juego, conversan, se acomodan.
- Sonido: golpe de ficha, botellas, abanico, voces ambientales originales, calle; música original autorizada solo cuando corresponda.
- QA: agarres, manos, fichas y bebidas no atraviesan mesa; 4 jugadores con ángulos distintos, continuidad de objetos.

## 3. La platanera / vendedor ambulante (prioridad media)
Base: carro/pickup y movimiento; caja reutilizable. Falta carrito o pickup de víveres con carga original.
- Rótulos, racimos de guineos y plátanos, yuca, aguacates, sacos, balanza, caja de dinero y funda.
- Venta desde calle: se acerca, vocea, frena, cliente se asoma, pregunta, vendedor pesa o cuenta plátanos, entrega la funda y cobra.
- Ambiente: guagua, motocicleta, perros, jóvenes hablando; pregón original de voz.
- QA: carga adherida a vehículo, fruta extraíble, bolsa y billete persistentes, paso de vehículos sin colisión.

## 4. Banca de lotería (prioridad media)
Base: local shop, counter, money, paper props, sillas. No hay banca específica ni tickets identificados.
- Fachada de banca ficticia, ventanilla, mostrador de vidrio, silla, terminal/pantalla, ticket de utilería, impresora, teléfono y fila.
- Ciwa llega fingiendo que trae dinero, se distrae enamorando a la banquera; diálogo y actuación facial/ocular, reacción de la fila, giro y mano apoyada en mostrador.
- Simulación narrativa únicamente, sin apuesta real, pagos, odds ni conexión con loterías. Tickets y marcas ficticios.
- QA: mirada entre personas, manos apoyadas, ventanilla ocluye correctamente, personaje entra/sale, papel queda en mano.

## 5. Extensiones reutilizables
Chimi/pica pollo, fritura, barbería, puesto de empanadas, cancha, salón, peluquería, centro de uñas, mercado, taller, lavadero, parada de OMSA, callejón, apagón e inversor, lluvia y charcos, reunión de vecinos, vendedores ambulantes, recogida de basura.
Cada set debe tener anclajes semánticos (sentarse, apoyarse, agarrar, servir, entrar, salir), no posiciones absolutas copiadas a mano.
Vestuario de ambiente, extras con variedad física y gestos no sincronizados. No convertir todo en un único escenario amplio.

## Orden de trabajo recomendado
1. Motor común de contacto con asiento/apoyo y paso de objeto entre dos actores; validar pesos y oclusión en personajes cabezones.
2. Motoconcho completo + demo de 15–25 s desde parada hasta salida. Resolver pasajeros antes de ampliar vehículos.
3. Colmado con cuatro jugadores de dominó; una prueba de 20–30 s, con fichas y bebidas.
4. Carro concho (siete actores) y guagua voladora: resolver contactos multi-actor + cámaras interiores y rendimiento.
5. Platanera y banca: reutilizar sistemas de venta, mostrador, cola y voz.
6. Prueba de un episodio narrativo corto con todos los sitios, y registrar clips de aceptación y errores.

## Criterios transversales
- Identidad visual de personajes y proporciones actuales preservadas; último rig Cartoon9, sin volver silenciosamente al viejo.
- Continuidad reproducible al avanzar o buscar tiempo; acciones editables en JSON, documentación y catálogo de capacidades actualizados.
- Revisar frente, 3/4, perfil y posterior; no aprobar una pose solo por un ángulo.
- Contactos físicos medibles (mano, palma, muñeca, pie, pelvis), muebles y objetos persistentes; controles de colisión y profundidad.
- Render real del editor, no imagen generada. No afirmar una función validada sin prueba visual y automatizada.
- Prueba rendimiento con varios personajes antes de render de episodio de 5 minutos. No prometer FPS sin medición.
- Nada de compras, marcas reales ni publicación sin autorización; usar recursos originales o con licencia verificada.
