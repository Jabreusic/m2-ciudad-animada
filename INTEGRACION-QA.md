# Sprint 02 · Turno de tarde

Rama local `sprint02/integracion-qa`. La mezcla f2df2ef reúne ca3b36d y 1b04cdc. El conflicto de cartoon9-garment.js se resolvió conservando el acabado urbano y estampado, el recorte de pantalón corto y el alcance de las manos. No se modifica el perfil artístico de Víctor.

## Inspección

[Antes](demos/integracion/antes.png) · [Después](demos/integracion/despues.png) · [Detalle](demos/integracion/cuello.png) · [Plano conjunto](demos/integracion/ensayo.png)

Columnas de 0°, 45°, 90°, 135° y 180°. Primera fila en reposo, segunda con habla y expresiones (alegría, enfado, sorpresa, tristeza y confusión), tercera con celebración, manos en cabeza, agachado, sentado y reacción. El control aislado usa el mismo Kenji de mandíbula afilada, con el mismo estampado y cámara antes y después. El servidor recupera los módulos originales de f2df2ef mediante git show sin cambiar de rama. Las 15 combinaciones de Ciwa de cap03 (reposo, habla y manos en la cabeza por cinco ángulos) dieron imágenes RGBA idénticas antes y después en GPU. Huellas en control.json.

En el original aparecía una banda de piel oscura bajo la mandíbula. neck-join.js conecta el borde de 16 vértices del escote con la base de la cabeza siguiendo los huesos resueltos. Comparte profundidad con la prenda y resuelve la oclusión de mandíbula y tinta en la nuca. Se ajustaron las solapas y la abertura interior en urban.js. El editor y el normalizador conservan visualProfile y sharp. En continuity.js el desplazamiento hacia atrás al sentarse mantiene el rumbo de la silla para evitar una media vuelta involuntaria.

## Exportación desde el editor

[MP4 GPU](demos/integracion/gpu.mp4) · [MP4 CPU](demos/integracion/cpu.mp4) · [Extremos GPU](demos/integracion/extremos-gpu.png) · [Extremos CPU](demos/integracion/extremos-cpu.png)

Se importó escena.json por el selector del editor y marcas.wav por su entrada de audio. En el restaurante, Kenji gira, levanta los brazos, reacciona a Ciwa y se sienta. Se pulsó Exportar dos veces cambiando solo el modo de prenda Cartoon9. Chrome 159.0.8154.113, ANGLE D3D11, GeForce GTX 1070. Misma semilla 2018 y salida horizontal 1920 × 1080.

| Modo | Mediana inferior | p95 | Fotogramas | Sustituciones de rig o modo | Huecos detectados |
|---|---:|---:|---:|---:|---:|
| GPU | 140,0 ms | 207,6 ms | 240 | 0 | 0 |
| CPU | 170,5 ms | 280,3 ms | 240 | 0 | 0 |

Tiempo de pared por llamada a renderAt de la escena completa, sin codificador ni lectura posterior de la sonda. Una pasada por modo, GPU primero. El p95 es el valor 228 de 240 ordenados. La cabeza anime sigue en CPU. Estos tiempos incluyen el trabajo síncrono del motor y pueden variar con la carga. Superan los 41,67 ms por cuadro del tiempo real.

Ambos archivos contienen 240 cuadros AVC decodificados, 1000 unidades por cuadro a escala 24000, duración presentada de 10 s y audio AAC a 48 kHz. La lista de edición acota el relleno AAC. El audio decodificado dura 10 s. Cuatro ráfagas originales de ruido a 1, 4, 6 y 9 s cruzaron el umbral de amplitud 0,04 con retrasos de 5,69 / 5,90 / 5,98 / 5,98 ms en ambos archivos. Es una prueba de sincronía de pistas con el reloj del proyecto. Datos por cuadro y audio en cpu.json, gpu.json y los dos archivos terminados en -av.json.

El giro avanzó como máximo 10,47° por cuadro. Las posiciones de cabeza, giro, acción y asiento coincidieron entre modos. Hubo 62 cuadros con asiento anclado, dos bajos de shorts recortados por cuadro y estampado visible en 203 cuadros de cada pasada. El área mínima reportada del tejido fue 0,81419. Ninguna cara inferior reportada como colapsada. Se comprobaron 34 × 7 muestras de alfa por cuadro en torno al eje cuello-cabeza (umbral 240). Revisé 20 recortes decodificados de cada vídeo y las láminas. No observé separación ni penetración de la mandíbula en esos extremos. La sonda mide cobertura en pantalla y no demuestra ausencia de toda colisión tridimensional oculta.

## Reproducción

Desde la raíz del worktree, con Node, Chrome y Playwright accesible por require o NODE_PATH. Conservar el objeto Git f2df2ef. El primer comando regenera las evidencias locales y puede tardar varios minutos. Omitir --movie para regenerar solo las láminas, control, escena y WAV.

```powershell
node tests/integracion-qa.mjs --movie
node validate-project.mjs demos/integracion/escena.json
node --test tests/integracion-qa.test.mjs
node --test --test-concurrency=1 tests/urban.test.mjs tests/astra-art.test.mjs tests/unified-garment-mesh.test.mjs tests/cartoon9-pants.test.mjs tests/cartoon9-rear-seat.test.mjs tests/cartoon9-short-sleeves.test.mjs tests/cartoon9-garment-gpu.test.mjs tests/cartoon9-gpu-export.test.mjs tests/antigravity-ear-garment.test.mjs tests/compositor.test.mjs tests/victor-sprint02-anime-visual.test.mjs tests/victor-sprint02-core.test.mjs tests/sitcom-v4.test.mjs tests/cartoon9-raster.test.mjs
```

Resultado local del validador de escena con 0 errores, 0 avisos y 0 ajustes. Pasaron 4 controles de integración y 44 regresiones, sin pruebas omitidas.
