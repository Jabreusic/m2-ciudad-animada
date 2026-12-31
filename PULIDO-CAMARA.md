# Cámara inteligente M2 — Sprint 03

El defecto anterior era de orden de ejecución: el motor aplicaba primero push, paneo, grúa, órbita y zoom, pero la cobertura final sitcom descartaba ese movimiento y lo sustituía por un plano inmóvil.

## Uso

El selector **Movimiento de cámara** del editor y las escenas JSON aceptan:

- `move:"smart"` / Inteligente (según acción): aproxima lentamente diálogo y reacción; acompaña el desplazamiento planificado, y utiliza una pequeña grúa de establecimiento cuando el plano maestro es silencioso. Los insertos de objeto se mantienen fijos.
- `move:"truckLeft"` / `move:"truckRight"`: desplazamiento lateral manteniendo el objetivo visual.
- `move:"craneLeft"` / `move:"craneRight"`: desplazamiento lateral combinado con elevación.
- Los movimientos previos `push`, `pull`, `tracking`, `panLeft/Right`, `craneUp/Down`, `orbit/orbitRev`, `dollyZoom` y `handheld` ahora funcionan también en cobertura sitcom.
- `move:"still"` conserva el encuadre anterior. El director de actuación y el modo libre mantienen sus funciones; no se fuerza movimiento en escenas viejas.

Ejemplo: `{"camera":"sitcomSingle","move":"smart","speaker":0,"props":["phone","none"]}`.
Para una toma de establecimiento dinámica: `{"camera":"sitcomMaster","move":"craneRight","speaker":-1,"text":""}`.

## Seguridad visual

Movimiento quintico con velocidad cero al inicio y final. La ruta se evalúa en nueve muestras más el tiempo actual y se recorta uniformemente si sale del encuadre, cruza la línea de los interlocutores, pierde la vista del sujeto, tapa una reacción o invade la geometría sólida registrada. Si no se encuentra una ruta clara, conserva cobertura fija; las tomas menores de 0,85 s no se mueven. La intención del movimiento y reserva de manos toman en cuenta las acciones/bloqueos y eventos programados del cue completo, incluida la recogida/soltado de objetos. La cámara no cambia el yaw, el movimiento corporal ni la interacción.

En planos sitcom con objeto, la zona baja estimada de manos se mantiene hasta -0,68 NDC y el resto del encuadre hasta ±0,87 horizontal y ±0,80 vertical; estas son cotas del encuadre teórico, no una detección pixel perfecta de cada dedo o composición de subtítulo personalizado. Las lentes generales aceptan las opciones nuevas con autoencuadre y límites que ya tenían; la comprobación específica de línea/colisiones se aplica a cobertura sitcom. No se promete que todos los escenarios y poses dinámicas posibles estén corregidos.

## Pruebas y evidencia

```powershell
node --test tests/smart-camera.test.mjs tests/sitcom-studio-camera.test.mjs tests/sitcom-direction.test.mjs
node tests/smart-camera-export.mjs
node sync-guide-catalog.mjs
```

- Prueba numérica de 15 movimientos × 2 formatos × 120 muestras (3.600 estados): límites y desplazamiento real; terminales con easing; sin bloqueos ni solapamientos en esos casos. También retroceso determinista, inserto, corte corto, obstáculo, recogida programada y seguimiento.
- 30 fotogramas reales del editor (5 tipos × 3 instantes × 2 proporciones). Grúa: 1,78m de desplazamiento combinado en horizontal y 0,65m en vertical (se redujo a 48% para mantener el encuadre cuando era necesario). Travelling y acercamiento visibles.
- Se comprobó el selector del editor, conservación JSON y exportación real MP4: 6 s, 144 cuadros 640×360 a 24 fps, H.264, sin pista de audio; FFmpeg decodificó los 144 cuadros.
- Pruebas anteriores de cámara sitcom ahora guardan evidencia en `evidence/sitcom-studio-camera` o `M2_SITCOM_EVIDENCE`, sin escribir en Descargas.
- Evidencia local: `evidence/smart-camera/CAMARAS.jpg`, `metrics.json`, `Camaras-6s-silencioso.mp4`, `export-metrics.json`. Al integrarse con otras ramas, regenerar capabilities.json desde buildCapabilitiesManifest para conservar sus adiciones.

## Dirección de diálogo con puesta en escena abierta (opcional)

Activar con `"metadata": {"m2DialogueStaging": {"enabled": true}}` (conservar las otras claves de metadata).
- En planos de sitcom interiores, actores libres de pie con ángulo auto/partner abren el torso hacia el público, mantienen el interlocutor como objetivo de mirada y suavizan el giro al cambiar de interlocutor.
- Los ángulos explícitos, el movimiento, las sillas, los objetos en mano y los contactos físicos mantienen su dirección específica.
- Una conversación estática en el mismo plano de grupo (master, two o three), con marcas manuales estacionarias y todos los sujetos incluidos, conserva un recorrido de cámara para toda la toma. Se toma el movimiento de la primera intervención. Los cambios de plano siguen siendo cortes.
- Las tomas normales quedan intactas si se omite esta opción. Validar acciones y posiciones antes de activarlo en material existente.

### Continuidad de actuación (modo de diálogo abierto)
El reloj de una intervención de voz se mantiene separado del reloj del gesto y la atención. El gesto conserva su edad mientras el código de acción siga igual; los cambios reales reinician solo el canal afectado. Los contactos de manos en sienes/frente se interpolan al pasar a otra pose, sin soltar el pin al comienzo de una línea.
Prueba: `node --test tests/dialogue-staging.test.mjs` y `node tests/dialogue-boundary-browser.mjs` (requiere editor local y navegador WebGL). El modo sigue siendo opcional. En la escena de tres actores, el salto de cabeza medido justo en los seis límites pasó de 0.499 rad a 0; el peor salto de mano de Ciwa al salir de handsOnHead pasó de 1.040 a 0.002 unidades. Queda un cambio de rama de IK al pasar Joan de crossed a point, independiente de los objetivos de las manos.

### Pista temporal de articulaciones
El modo de puesta en escena abierta usa una pista de soluciones a 24 Hz en conversaciones estáticas con trayectoria de cámara. Hombros, codos, clavículas y muñecas conservan la solución anatómica anterior y respetan las velocidades máximas; los pies conservan su solucionador de apoyo. Las poses se recalculan desde el comienzo de la toma ante una búsqueda sin caché; no dependen de la última imagen mostrada. El historial se invalida al editar el proyecto, cambiar la relación de aspecto o cambiar la fuente de sincronización de voz. No se activa en contactos con objetos/locomoción ni en exposición cartoon expresiva. Desactivar con `metadata.m2DialogueStaging.ikContinuity=false`.
Verificación: en los 259 fotogramas de la escena de tres actores, el mayor desplazamiento de muñeca pasó de 0.35534 a 0.16534 unidades/fotograma (53.5% menos); cambio angular máximo 12.5 grados/fotograma; margen mínimo -0.0011 unidades de rig. La prueba de búsqueda reproduce exactamente las articulaciones entre reproducción secuencial, retroceso y búsqueda desde un proyecto recién cargado. Los gestos siguen teniendo aceleraciones intencionales; no se promete ausencia de errores en escenas no probadas.
Pruebas: `node --test tests/dialogue-ik-cache.test.mjs`; `node tests/dialogue-ik-browser.mjs`.
