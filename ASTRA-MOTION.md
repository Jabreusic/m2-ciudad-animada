# ASTRA · Continuidad y actuación corporal

Ensayo local sobre 088dcb3 y los cambios presentes en el árbol. Sin cambios en el reproductor de producción, rig compartido, cabezas, ropa ni activación por defecto. No se regeneraron episodios. Las referencias A son archivos existentes del laboratorio, sin atribuirles una revisión Git que no consta en los archivos.

## Revisión de los tres pares

Los vídeos conservan las etiquetas internas de origen. Los dos paneles de cada par tienen el mismo tiempo y encuadre a 24 fps. Las hojas muestran ocho muestras del pase a velocidad normal y ocho instantes elegidos por índice desde cero.

| Escena | A y B | Reproducción | Cuadros |
|---|---|---|---|
| [Ciwa, 15 s](tests/astra-evidence/ciwa-AB.mp4) | Izquierda malla original de Descargas, derecha misma malla con movimiento nuevo | [360 cuadros](tests/astra-evidence/ciwa-normal.jpg) | [Frenado y arranque](tests/astra-evidence/ciwa-seek.jpg) |
| [Cafetería, 8 s](tests/astra-evidence/cafe-AB.mp4) | Arriba demo anterior, abajo paso lateral y entrega | [192 cuadros](tests/astra-evidence/cafe-normal.jpg) | [Vaso](tests/astra-evidence/cafe-seek.jpg) |
| [Cap3, 20 s con voces](tests/astra-evidence/chapter-AB.mp4) | Izquierda C v2 anterior, derecha C con nueva dirección | [480 cuadros](tests/astra-evidence/chapter-normal.jpg) | [Diálogo y utilería](tests/astra-evidence/chapter-seek.jpg) |

Chromium reprodujo localmente a 1× con audio silenciado y registró cero cuadros descartados en los tres pases. Se revisaron muestras de esos pases y capturas por búsqueda individual, incluidas las consecutivas 75–78 de Ciwa y 82–83 de la entrega. No hubo escucha crítica. El A/B de Cap3 conserva el AAC de la nueva exportación con Cap03-Voces-stem.wav, 48 kHz estéreo, pico −5,3 dB. El [tríptico completo](tests/astra-evidence/chapter.mp4) reconstruye además producción ab5d4e9 y contacto 12:21 con el adaptador existente. Se usan el JSON real y los primeros siete WAV del montaje para los visemas.

## Qué cambió

- En continuity.js el plan de base v2 con movimiento v3 hereda apoyos mundiales, alterna pasos con doble apoyo, orienta el desplazamiento y cierra el paso antes de parar. En performance-channels.js el peso se anticipa al despegue y el balanceo del brazo entra y sale con la marcha.
- interaction-track.js suaviza entrada y retirada, resuelve objetivos simultáneos de una muñeca y ofrece lateralApproach y exchangeWindow. En acting-director.js y chapter-acting.js la mirada puede adelantarse al torso y los hombros responden de forma asimétrica a la atención. Se respetan curvas explícitas.
- La cafetería usa el guion, cámara y fondo del verificador existente. El adaptador de prueba tests/astra-cafe.js sustituye en memoria la coreografía de Lía y Chris, con tres pares de pasos por trayecto, un vaso común y el solver compartido. Cambian la puesta en escena de ambos y el dibujo del vaso. Para reutilizarlo en otro guion hay que proporcionar las posiciones y tiempos de entrega. Cap3 usa su adaptador de actuación, sin trasladar a sus planos la marcha del ensayo de Ciwa.

## Mediciones

La reproducción de render.mjs --video redirige los resultados a tests/astra-evidence. El JSON resultante se comprobó igual al de Downloads/M2-Garment-Mesh. Para aislar el movimiento se comparan las mitades derechas de ambos renders de ropa. Garment-Mesh-AB.mp4 por sí solo compara prendas.

| Medida | Anterior | Actual |
|---|---:|---:|
| Media del salto de velocidad en cuatro límites, m/s | 0,665 | 0,147 |
| Pico en esos límites, m/s | 5,896 | 1,536 |
| Ciwa, media del cuadro 77, m/s | 2,811 | 0,308 |
| Ciwa, pico del cuadro 77, m/s | 5,896 | 0,513 |
| Ciwa, pico del clip entero, m/s | 6,945 | 2,570 |
| Ciwa, máxima distancia del CoM fuera del apoyo, px de rig | 20,099 | 0,961 |
| Contactos plenos de Ciwa | 78 | 78 |
| Error máximo de contacto, mm | 0,02735 | 0,02240 |
| Muestras de suela apoyada | 582 | 637 |
| Deslizamiento máximo consecutivo, mm | 0,05523 | < 1e−9 |

El salto es la norma de la diferencia entre velocidades consecutivas, 24 × ‖pᵢ − 2pᵢ₋₁ + pᵢ₋₂‖. La media inicial de 0,665 agrega las articulaciones de Ciwa y Joan en 77, 144, 216 y 288. El error vertical máximo sobre el mínimo de suela en apoyo fue 2,85e−14 px o menor. Los contactos cuentan peso superior a 0,999.

Cafetería tiene diez cuadros de doble agarre, 78–87. La separación mínima entre volúmenes de manos fue 1,37 px de rig en la escena y 2,84 durante el doble agarre. Las muñecas avanzan como máximo 10,66 y 13,09 px de rig por cuadro. En el ensayo independiente Lab-Actuacion30 con movimiento v3 también se verificaron diez cuadros consecutivos de contacto pleno de Joan y Alex sobre lab_glass.

Cap3 registró 368 muestras de plato, 56 de toque efectivo, error máximo de móvil de 0,04 px y deriva de pies por plano de 0 px. C tuvo mediana de 27,1 ms y p95 de 37,7 ms en este equipo. Los datos de contacto proceden del solver, incluso fuera de cámara.

## Lectura visual y pendientes

Ciwa llega de perfil hacia Joan y conserva la orientación al frenar. Queda un acento de cabeza en el cuadro 65 y el mayor salto entre límites corresponde al codo izquierdo de Joan en el 144. En la cafetería el vaso permanece entre las manos al cambiar de dueño, donde antes cruzaba el espacio en un cuadro. Los codos siguen cerca del torso y el balanceo lateral es marcado. La distancia entre manos no certifica todas las oclusiones de los dedos.

En Cap3 el cambio de hombros y torso es discreto a escala de plano general. La palma alcanza 15,33 px de desplazamiento en el cuadro 248, cerca del límite de 16. El corte a Joan oculta la retirada de Alex en 367–368. Hace falta otra vista para juzgarla visualmente. No se da por aprobada la naturalidad.

## Reproducción desde la raíz en PowerShell

Se necesitan los originales en Descargas, los MP4 previos de demos/animation-lab, Chromium y FFmpeg. En esta máquina se usó el codificador NVIDIA. Los comandos vuelven a escribir únicamente las salidas propias del ensayo.

~~~powershell
$env:FFMPEG="$env:LOCALAPPDATA/CapCut/Apps/8.1.1.3417/ffmpeg.exe"
$env:M2_CODEC="h264_nvenc"
node tests/astra-motion-render.mjs garment --video
node tests/astra-motion-render.mjs glass
node tests/astra-motion-render.mjs cafe --video
node tests/astra-motion-render.mjs chapter --video
node tests/astra-motion-metrics.mjs
node src/animation-lab/rig3d/acting-audit.mjs tests/astra-evidence/chapter.json
node tests/astra-motion-review.mjs
node --test tests/unified*.test.mjs tests/rig3d*.test.mjs tests/acting-episode.test.mjs tests/astra-motion.test.mjs
~~~

Resultado local de 42/42, 35 previas y 7 propias, sin omisiones. Incluye continuidad, canales de actuación, interacciones, superficie C1, base, rig y navegador. Tres pruebas de evidencia se omiten si faltan los archivos correspondientes. Para verificar cambios posteriores hay que volver a generar las muestras antes de ejecutar las pruebas.

## Segunda pasada · apoyo, escucha y retirada

HEAD 088dcb3. La carpeta anterior queda como referencia. Para repetir esta pasada usar los comandos con `--next` de abajo. Las salidas nuevas están en `tests/astra-next`. Solo se modificaron los cinco módulos de actuación y movimiento permitidos, pruebas propias y este informe.

### Comparación con la primera pasada

A a la izquierda y B a la derecha salvo en cafetería, donde A aparece arriba. Los rótulos de las escenas proceden del laboratorio original. Los índices de cuadro empiezan en cero.

| A/B a 24 fps | Referencia y contenido | Inspección |
|---|---|---|
| [Ciwa · 15 s](tests/astra-next/ciwa-AB.mp4) | Vista de malla de la pasada anterior y misma vista del nuevo render de Garment-Mesh | [Cuadros 59–66 y giro](tests/astra-next/ciwa-seek.jpg) |
| [Cafetería · 20 s](tests/astra-next/cafe-AB.mp4) | Coreografía anterior reproducida en A y nueva en B. La fuente dura 8 s. Los 12 s adicionales son una extensión de laboratorio con los mismos turnos de escucha para ambas versiones, sin voces | [Acercamiento, vaso y escucha](tests/astra-next/cafe-seek.jpg) |
| [Cap3 · 20 s con voz](tests/astra-next/chapter-AB.mp4) | Panel C de la entrega anterior y panel C nuevo. Misma cámara de montaje, diálogos, planos y tiempos | [Joan y corte a primer plano](tests/astra-next/chapter-seek.jpg) |
| [Alex · 3 s](tests/astra-next/alex-AB.mp4) | Cuadros 336–407, de 14 a 17 s. Se capturó la textura del actor antes de componer la escena, con el mismo recorte independiente en ambas versiones | [Apoyo y retirada](tests/astra-next/alex-seek.jpg) |

Chromium reprodujo los cuatro archivos nuevos a 1× con salida silenciada, 360, 480, 480 y 72 cuadros respectivamente, sin descartes. Se inspeccionaron [muestras durante la reproducción](tests/astra-next/normal.jpg) y búsquedas por cuadro. Se comprobó la coincidencia de voz y visema en cada cuadro de Cap3. SHA-256 de los paquetes AAC del montaje anterior y del A/B nuevo, `9011657d3f2a78de59f76954321d3a40619f932ecd4b52b3930c58fc3542ba94`. Sin escucha crítica.

| Medición | Anterior | Nueva |
|---|---:|---:|
| Salto de velocidad de cabeza de Ciwa en f65, m/s | 2,570 | 0,976 |
| Máximo de cabeza de Ciwa, m/s | 2,570 | 1,427 en f71 |
| Máximo de todas las articulaciones de Ciwa, m/s | 2,570 | 2,428 en rodilla derecha f305 |
| Media en los cuatro límites de ambos actores, m/s | 0,1471 | 0,1505 |
| CoM máximo fuera del apoyo de Ciwa, px de rig | 0,9613 | 0,5649 |
| Contactos plenos de Ciwa y error máximo | 78 / 0,02240 mm | 78 / 0,02240 mm |
| Desplazamiento de palma de Joan f248, px | 15,33 | 8,27 |
| Máximo de palma en Cap3, px | 15,33 | 11,22 en f321 |
| Palma de Alex f367 a f368, px | 3,26 | 0,10 |
| Codo de Alex f367 a f368, px | 3,88 | 0,012 |

La marcha prepara el último apoyo antes de alzar la pierna posterior, reduce la elevación y alarga el doble apoyo. Se conserva el conjunto exacto de cuadros, manos y objetos sujetos por Ciwa. En 644 muestras de suela apoyada, el error vertical máximo fue 2,85 × 10⁻¹⁴ px o menor y el deslizamiento de pines consecutivos quedó por debajo de 10⁻⁹ mm. El frenado se aprecia más repartido entre pasos. Sigue habiendo un acento al girar en f305 y la media en los cuatro límites subió 0,0034 m/s.

En cafetería se separaron las fases de clavícula, mano libre y torso, con un arco de entrada que evita el cruce de manos. La muñeca de A coincide con la referencia anterior en los primeros 192 cuadros de ambos actores. B conserva los diez cuadros de agarre simultáneo 78–87, con separación mínima entre manos de 1,36 px de rig durante la escena y CoM exterior máximo de 0,562 px. En Lía y Chris, los máximos de muñeca fueron 10,33 y 12,02 px de rig por cuadro. Los codos del lado del vaso alcanzaron 15,75 y 11,65 px por cuadro en coordenadas comunes. Se ve más flexión en el brazo libre de Chris al acercarse. La pausa posterior es deliberadamente pequeña y el paso lateral todavía tiene un ritmo regular. Las pruebas de las manos no cubren todas las oclusiones con la ropa.

En Cap3 las claves de apertura de Joan se redistribuyeron dentro del gesto. Se anticipa el hombro y se reduce la dependencia del ángulo proyectado del antebrazo cuando apunta hacia cámara. Alex sale desde la tangente de apoyo con el mismo plano de flexión de codo. Se comprobó que su brazo aislado coincide con el del montaje durante los 72 cuadros. La mano ya no se aparta de golpe, pero el plato desaparece del dibujo del actor en f368. La vista aislada no muestra mesa ni destino del plato. No se modificaron cámara, guion de utilería ni rig compartido. En C se midió mediana de 27,1 ms y p95 de 37,3 ms. El resultado queda para revisión visual.

### Repetición sin sustituir la evidencia inicial

Usar el entorno FFmpeg de la primera sección y conservar los dos originales de referencia de Alex en `tests/astra-next/prior` capturados antes de editar la actuación. El comparador usa el MP4 y la telemetría queda disponible para contrastar. Los archivos del primer ensayo deben seguir en `tests/astra-evidence`.

~~~powershell
node tests/astra-motion-render.mjs garment --next --video
node tests/astra-motion-render.mjs cafe --next --prior --video
node tests/astra-motion-render.mjs cafe --next --video
node tests/astra-motion-render.mjs chapter --next --video
node tests/astra-motion-render.mjs chapter --next --alex --video
node tests/astra-motion-metrics.mjs --next
node src/animation-lab/rig3d/acting-audit.mjs tests/astra-next/chapter.json
node tests/astra-motion-review.mjs --next
node --test tests/unified*.test.mjs tests/rig3d*.test.mjs tests/acting-episode.test.mjs tests/antigravity-ear-garment.test.mjs tests/astra*.test.mjs
~~~

Resultado combinado local de 51/51, cero omisiones, con las 45 pruebas anteriores y seis nuevas. Las pruebas que leen evidencias requieren los JSON recién generados para auditar cambios en el código.
