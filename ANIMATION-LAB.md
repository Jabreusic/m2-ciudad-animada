# M2 Animation Laboratory — Documentación Técnica y Verificación

> **Estado actual (29 dic 2026):** este documento conserva el historial del laboratorio y las pruebas de su etapa opt-in. El editor de producción usa el rig unificado y Cartoon9 por defecto mediante la nueva resolución de configuración. Para regresar al arte clásico usa visualVersion:classic; para desactivar el rig, enabled:false. GPU y contactos experimentales conservan sus opciones. La referencia vigente es GUIA-IA.md y capabilities.json en la raíz del proyecto. Las limitaciones históricas de este documento no describen necesariamente las capacidades actuales.

## Segunda revisión de contacto · experimental y pendiente de aprobación visual

Los mismos comandos de reproducción de la sección anterior en el historial generan ahora archivos con `contact` en el nombre. Las salidas `v3` y `cap03-real-ab` quedan como referencia. El adaptador sigue limitado al servidor de laboratorio. No hay cambios de formato ni activación automática.

### Comparación del capítulo 3

[Vídeo A/B de 12 s](demos/animation-lab/cap03-contact-ab.mp4) · [Hoja de los tres planos](demos/animation-lab/cap03-contact-ab.png) · [Registro de contacto](demos/animation-lab/cap03-contact-ab.json)

Se mantienen los fotogramas 66, 126 y 193, el audio de voces, la cámara y la base de producción ab5d4e9. En B se usa un sólido de 26 × 38 con el pivote y la rotación del móvil original. La profundidad de 6,4 unidades es una elección del laboratorio para el objeto 2D. La mano que sujeta se dibuja antes del móvil y el índice que señala se proyecta encima. El plato de Alex queda delante de la mano.

El error absoluto máximo de las yemas activas al sostener el móvil fue 0,04 px en 165 muestras. En los fotogramas 91–96 la acción de Ciwa aún está entrando. Se conserva su error en el registro como `approach`. La prueba de puntería exige menos de 0,5 px al completar la transición y cubre 68 muestras. Es una prueba en pantalla. Quedan sin verificar la profundidad del toque y la presión de los dedos bajo el plato.

### Cambios medidos

- [Giros de los siete actores](demos/animation-lab/continuity-contact.png) y [MAD por ángulo](demos/animation-lab/continuity-contact.json). La transición usa una curva cúbica en la sien y comparte el dibujo del ojo con el perfil. Con idéntica ventana y paso de 2°, el máximo de Japosai a 110° pasó de 10,325 a 9,249. En Lía pasó de 7,899 a 6,598 y en Yeya de 6,645 a 5,445. Revisar el borde de la barba y el pelo al pasar por la nuca a velocidad normal.
- [Manos](demos/animation-lab/grips-contact.png) y [métricas por pose](demos/animation-lab/hand-rig-metrics-contact.json). El volumen de la palma y la base del pulgar se comparte entre dibujo y medición. La distancia firmada de la palma se registra junto a las cápsulas. Revisar el perfil del pulgar y la unión de la muñeca en ambas vistas de canto.
- [Vídeo de acciones](demos/animation-lab/motion-contact.mp4) · [Hoja](demos/animation-lab/motion-contact.png) · [Mediciones](demos/animation-lab/motion-contact.json). El aro de dirección se modela como toro de radios 0,16 y 0,022 m. Se prueba cada segmento en el sistema de coordenadas del volante mientras gira. Error máximo estimado de las yemas de 0,046 mm en el aro y 0,096 mm en el manillar. El verificador cubre el aro, sin incluir los radios interiores ni el salpicadero.
- El mástil se representa con una caja de 144 × 20 × 8. En el ensayo de Japosai, índice, medio y anular siguen tres cuerdas con error máximo de 0,014 px. El índice de la otra mano cruza las cinco cuerdas dibujadas. Se exige que alcance cada una al menos una vez a menos de 0,1 px durante los 72 cuadros y que ninguna falange de rasgueo atraviese el plano más de 0,01 px. El ensayo es gestual, sin pista musical ni simulación de vibración.
- La entrega usa dos agarres opuestos. El muestreo de las superficies de ambas manos detectó 5,65 px de solapamiento antes del ajuste. La separación mínima observada después fue de 3,90 px. El test exige más de 1 px en cuatro vistas a 24 fps, incluyendo acercamiento y retirada. La colisión se evalúa con volúmenes discretos de las manos, sin garantía entre fotogramas. El desplazamiento máximo de codo fue 2,26 px por cuadro y el de muñeca 5,57.

### Antes de integrar

Revisar los vídeos a velocidad normal y cuadro a cuadro. Validar la mirada de Ciwa al girar, la unión de las manos con las mangas, el apoyo del plato y la expresión de Joan al protestar. El clip del capítulo conserva los brazos y el cuerpo originales. La prueba de intercambio se realiza aparte, con actuación y visemas sintéticos. Siguen pendientes un pase de cuerpo completo con las voces reales y la aprobación artística.

## Primera revisión V3 de continuidad y contacto · referencia histórica

Este corte actualiza los pendientes de las fases anteriores. El control «Rig 3D experimental» del laboratorio sigue desactivado al abrirlo. El adaptador del capítulo sólo se carga desde el servidor de comparación. Los proyectos, las hojas anteriores y el lote de vídeos original se conservan. Ninguna migración de datos.

### Capítulo 3

[Hoja A/B](demos/animation-lab/cap03-real-ab.png) · [Vídeo con voces](demos/animation-lab/cap03-real-ab.mp4)

Reconstrucción del intervalo 0–12 s de Capitulo-03-Final.json a 24 fps. A se ve arriba en la hoja y a la izquierda en vídeo. El servidor lee index, app, characters y engine con git show de ab5d4e9. Inserta en memoria dos bifurcaciones en characters para seleccionar en B la cabeza calibrada y las manos. Ambos pasan por M2.renderAt con el mismo tiempo, pista de expresión, doblaje, pose corporal, utilería y cámara. Se comprueba la igualdad de matrices. Cada vista mide 450 × 800. El audio es la pista de voces del capítulo, sin mezcla final.

| Fotograma | Plano | Revisión visual |
|---|---|---|
| 66 · 2,750 s | e3p01, Joan lee las reservas | Revisar pulgar, pantalla y mano de Alex sobre el plato. |
| 126 · 5,250 s | e3p02, Ciwa confirma la reserva | Los dedos se montan sobre la pantalla. Comparar ojos, boca y tres pelitos. |
| 193 · 8,042 s | e3p03, Joan protesta | Revisar apertura de dedos, grosor de muñecas y perfil de Ciwa. |

El adaptador mantiene el teléfono 2D y coloca la mano en la muñeca del capítulo. Las medidas de sólidos de laboratorio no certifican ese agarre. Quedan por resolver el anclaje al teléfono real, el orden respecto al plato y la equivalencia visual de mirada, visemas y siluetas. El cuerpo experimental se evalúa por separado.

### Verificación del laboratorio

- [Giro](demos/animation-lab/continuity-v3.png) y [serie completa](demos/animation-lab/continuity-v3.json). Siete personajes, de −180° a 180° cada 2°, expresión neutra. Media del cambio absoluto RGB entre muestras contiguas en 192 × 192, escala 0,94 sobre fondo uniforme. Límites de regresión de 11 en todo el giro y 9 en el paso 70°–72° a ambos lados. En +72° se midieron 8,795 para Japosai, 4,646 para Lía y 4,977 para Yeya. Pico de 10,325 en Japosai a 110°. Comparar únicamente con igual ventana. Revisar la velocidad del borde de pelo a 106°–114°, el final de la barba, el ojo al ocultarse, la coleta frontal y la segunda oreja. Las curvas interpoladas y los recortes todavía simplifican el volumen de la nuca.
- [Manos](demos/animation-lab/grips-v3.png) y [mediciones](demos/animation-lab/hand-rig-metrics-v3.json). 14 poses, 7 actores, 2 manos y 13 ángulos. En los 5 sólidos se miden 15 cápsulas por mano y las yemas activas. En teléfono y guitarra el meñique queda libre pero se comprueba su colisión. Máximos de 0,267 px de error absoluto de contacto, 0,022 px de penetración y 0 de deriva local al girar. Límites respectivos de 0,5, 0,1 y 0,01 px del rig. El JSON histórico se conserva. El verificador anterior también registra poses en futuras ejecuciones. Revisar el pulgar y la unión con el antebrazo de canto, además del vaso y el móvil a 0° y 45°. Falta validar colisión entre manos y contra toda la superficie de la palma.
- [Movimiento](demos/animation-lab/motion-v3.mp4) · [hoja](demos/animation-lab/motion-v3.png) · [datos por cuadro](demos/animation-lab/motion-v3.json). Ensayo silencioso de 22 s. Moto 0–10, auto 10–13, guitarra 13–16 y Joan con Alex 16–22. Se usan cilindros locales para el manillar, la tangente del volante y el mástil. Error estimado de agarre inferior a 0,2 mm en vehículos y 0,5 px en mástil. Pendientes la geometría completa del aro, el contacto con cuerdas individuales y la evaluación de actuación con audio.
- En la entrega hay una única trayectoria del vaso, con agarre doble de 2,7 a 3,3 s del ensayo. Se prueban frontal, ambos cantos y espalda. La hoja muestra la vista frontal. Máximo de 1,55 px por cuadro en el vaso, 5,58 en muñecas y 2,03 en codos, con límites de 1,6, 6 y 2,5 a 24 fps. Penetración de dedos de hasta 0,052 px durante la aproximación. La prueba exige contacto sólo durante el agarre y comprueba el apoyo de ambos pies. Revisar el arco de retirada y el cambio de peso a velocidad normal y cuadro a cuadro.

### Reproducción desde la raíz

Se requiere Node, Chromium compatible con el verificador local y FFmpeg para vídeo. FFMPEG permite indicar el ejecutable y M2_CODEC el codificador H.264. En esta máquina se usó h264_nvenc. M2_EP3 permite cambiar la carpeta de Descargas/Estos-Gangster-Cap03 con el JSON, Voces-Montaje y Cap03-Voces-stem.wav. Los comandos escriben sólo las salidas nuevas de esta revisión.

```powershell
node --test tests/*.test.mjs
node src/animation-lab/rig3d/verify-continuity.mjs
node src/animation-lab/rig3d/measure-hands.mjs
node src/animation-lab/rig3d/verify-grips.mjs
node src/animation-lab/rig3d/motion-check.mjs --video
node src/animation-lab/rig3d/episode-ab.mjs
node src/animation-lab/rig3d/episode-ab.mjs --video
```

## Historial y fases previas

Laboratorio independiente y **opt-in** para evolucionar la animación de M2 Ciudad Animada sin modificar producción (`index.html`, `src/engine.js`, `src/characters.js`, `src/vehicles.js`, `render.py`) ni los episodios 2 y 3 ni los diseños V3 aprobados.

> **Estado actual:** En revisión visual de Jabreu. El lote completo de 14 vídeos a 24 fps está detenido a la espera de aprobación visual de:
> 1. Los 2 clips cortos de verificación del arreglo V3 + brazos (`verify-turn.mp4`, `verify-joan-gesture.mp4`) y las hojas de control (`head-turnaround-7actors.png`, `arm-verification.png`).
> 3. **Actuación C de Capítulo 3 + Dirección Reutilizable por JSON (relevo 13:38 → v2):**
>    - **Baseline Astra conservado intacto (`13:38`):** `acting-review.html`, `cap03-acting-abc.{mp4,png,json}`, `acting-review.png`, `acting-playback.png`, `continuity-acting.{png,json}`.
>    - **Actuación v2 + Dirección reutilizable por JSON (`acting-director.js`, `acting-script.schema.json`):** `cap03-acting-v2-abc.{mp4,png,json}` (20 s, 24 fps, mismo audio y 6 instantes), `ear-anchor-cara-demo.png` (anclaje de orejas en Cara Demo 104%/105%/42% y Japosai 180°) y escena nueva independiente `new-scene-sitcom-{sheet.png,24fps.mp4,metrics.json}` con Japosai, Lía y Cris + vaso 3D y fallback estable.

---

## 1. Auditoría inicial de base local (referencia)

Base local sobre `HEAD ab5d4e9` (rama `main`) con cambios previos sin confirmar en `characters.js`, `character-lab.js`, `character-limbs-v4.js` y `performance-engine/`.

| Trayecto | Diagnóstico | Decisión |
|---|---|---|
| `project`, `schema` → `story`, `timeline`, `sitcom`, `motion` | Acciones nominales no expresan objetivos de contacto ni restricciones espaciales. | Conservar identificadores del episodio (`cap03.json`); separar intención semántica (`direction.js`) y restricciones (`contact.js`). |
| `character-v3` → `character-face`, `character-body`, `characters` | El dibujo V3 aprobado tiene siluetas reales de perfil (`buildProfileFacePath`), 3 capas de cabello y proporciones por actor. | Preservar y reutilizar el dibujo V3 aprobado mediante `head-v3.js` desacoplado (fallback exacto) y calibrar el prototipo 3D→2D contra esas fichas. |
| `performance-engine` | Columna deformable, Soft-IK, foot-lock y físicas secundarias ya existen. El blend lineal FK/IK encogía huesos (53/37 px) y `bendSign` fijo invertía codos hacia el pecho. | Añadir `arm-ik.js` (solver anatómico de 2 ramas en espacio local del torso + interpolación polar con re-solve que conserva longitudes exactas). |
| `face-motion`, `dubbing`, `voice-engine` | Visemas por texto sin amplitud real del stem de audio dejaban la boca abierta en silencios. | Modular apertura y ancho de visemas con envolvente RMS (`voiceEnvelope`) y tasa de cruces por cero (`voiceZcr`) de `voz.wav`. |
| `anchors`, `vehicles` | El sedán de producción usa caja opaca sólida (penetración de piernas/pelvis); en moto el escape y el asiento penetraban muslo/pantorrilla. | En `src/animation-lab/vehicles.js` (solo laboratorio): cabina abierta con interior hueco, parabrisas translúcido, sólidos de despeje (`tank`, `seat`, `muffler`, `floor`, `dash`, `doorL/R`) y manos esculpidas. |
| `export`, `render.py` | Exportador de producción intacto. | Mantener producción y episodios 2/3 sin cambios. |

---

## 2. Arquitectura del laboratorio (módulos)

### Laboratorio principal (`animation-lab.html` · `Abrir-Laboratorio.cmd`)
- `src/animation-lab/lab.js` — Visor comparativo A/B (V3 vs Laboratorio), diagnóstico visual (`Huesos`, `Malla`, `Anclajes`, `Profundidad`, `Radios de contacto`, `Restricciones`), botón `Solo arte` y editor de guion JSON en vivo.
- `src/animation-lab/head-v3.js` — Renderer de cabeza V3 aprobado **desacoplado del cuerpo** (reutiliza `character-face.js`, `character-v3.js` y `face-motion.js` para los 7 actores en `front / 3/4 / profile / back34 / back` sin rediseño ni fantasmas por alpha).
- `src/animation-lab/arm-ik.js` — Solver anatómico de 2 ramas en espacio local del torso: evalúa penetración de caja torácica, caída gravitacional del codo, giro hacia atrás en perfil, límites de flexión y re-solve polar (longitud constante en todo `mix ∈ [0, 1]`).
- `src/animation-lab/score.js` — 14 ensayos (`walk`, `talk`, `look`, `motorcycle`, `car`, `guitar`, `hug`, `sit`, `gag`, `impact`, `dance`, `props`, `emotion`, `episode`) + `voiceEnvelope` / `voiceZcr`.
- `src/animation-lab/spatial.js` y `src/animation-lab/contact.js` — IK espacial 3D (`Vector3` / `Quaternion`), anclajes locales y detección de despeje contra cajas sólidas (`clearance`).
- `src/animation-lab/vehicles.js` — Escena WebGL de moto y sedán abierto (solo laboratorio) con piel tubular plana con contorno y cabeza V3 anclada al rig.
- `src/animation-lab/skin.js` — Malla ponderada de tela con pesos cuadráticos normalizados y cuellos/botones centrados.
- `src/animation-lab/direction.js` y `src/animation-lab/scene.schema.json` — Esquema semántico de dirección por género, intención y beats.

### Prototipo opt-in: Rig 3D Invisible → 2D Cartoon (`spatial-2d-rig-lab.html`)
Accesible desde el pie de `animation-lab.html` (`Rig 3D → 2D (Opt-In) ↗`), totalmente separado de `head-v3.js` y `arm-ik.js`:
- `src/animation-lab/rig3d/camera.js` — Proyección común 3D→2D y raycast real triángulo-rayo (`rayHitTrianglePlusZ`, `isOccludedByProxy`).
- `src/animation-lab/rig3d/head-proxy.js` (**Prototipo v1 conservado**) — Superficie paramétrica 3D + proxy de baja resolución (180 vértices) + landmarks 3D persistentes (ojos, cejas, nariz, labios, mentón, orejas, corona, nuca) con raycast real de oclusión. Sirve como motor espacial invisible y modo comparable (`Prototipo anterior`).
- `src/animation-lab/rig3d/vector-morph.js` y `src/animation-lab/rig3d/head-v3-morphed.js` (**Fase 1 · 7 actores calibrados**) — Separa el rig espacial del arte: reutiliza los paths vectoriales V3 aprobados (`character-face.js`) para los 7 actores reales de `cap03.json` (`japosai`, `ciwa`, `chris` [Cris], `yeya` [Doña Yeya], `lia` [Lía], `joan`, `alex`), con contornos homologados de 64 vértices (`56°–86°` y `96°–116°`), boca visible en perfil intermedio `105°–110°`, sin doble trazo en patilla `79°–85°` y emergencia progresiva de la segunda oreja entre `144°` y `160°`.
- `src/animation-lab/rig3d/hand-rig.js` (**Fase 2 · Rig de Manos y Dedos 3D Invisible**) — Módulo independiente con marco anatómico XYZ en muñeca (`pronation`, `flexion`, `deviation` acotadas), palma coherente + 5 dedos (3 falanges en índice/medio/anular/meñique + base CMC en oposición y 2 falanges en pulgar = **21 juntas 3D** por mano), lateralidad anatómica `L/R` invariante bajo giros 360° (nunca invierte el pulgar ni lo oculta por conveniencia), FK jerárquica + IK de yema con despeje de superficie sobre `cylinder` / `box` / `sphere` (`contact.js` `anchor()`), **14 poses semánticas mezclables** (`neutral`, `open`, `point`, `fist`, `pinch`, `cylinder`, `wave`, `thumbsUp`, `type`, `phone`, `glass`, `knob`, `guitar`, `handlebar`) y dibujo 2D orgánico sin anillos en articulaciones ni muñeca, con recorte real delante/detrás del objeto (`behindProp` / `inFrontOfProp`).
- `hand-rig-lab.html` y `src/animation-lab/rig3d/hand-demo.js` — Laboratorio interactivo de manos en primer plano con comparativa **Actual (`character-body.js`) vs Nuevo (`hand-rig.js`)**, selector de personaje/mano/pose/objeto, sliders de órbita/muñeca y por dedo, toggles de rig/contactos/oclusión y animaciones 24 fps (`apertura→agarre→soltar` y giro 360°).
- `src/animation-lab/rig3d/body-rig.js` (**Fase B + Fase 2**) — Integra `hand-rig.js` (`handMode: 'rig3d' | 'legacy'`) con división `hand_back → propGlass → hand_front`, transferencia de vaso mano derecha→izquierda vía `transfer()` y vista espalda 180°.
- `src/animation-lab/rig3d/acting-director.js` y `src/animation-lab/acting-script.schema.json` (**Dirección de actuación reutilizable por JSON**) — Motor declarativo independiente de episodio: perfiles de personalidad por personaje (`CHARACTER_PROFILES`, `resolveActorProfile`), 13 intenciones reutilizables (`protestar`, `disimular`, `escuchar`, `calmar`, `persuadir`, `ofrecer`, `aceptar`, `rechazar`, `observar`, `presumir`, `servir`, `revisar`, `neutro`), beats con `target`, `focus`, `emotion`, `energy`, `gesture`, `anticipation`, `pause`, `weightShift`, `gaze`, `blinkAt`, `keyPoses`, `propConstraint`, **fallback automático a pose estable viva** cuando el guion no especifica un actor, y adaptador `CAP03_ACTING_SCRIPT` compatible con Capítulo 3.
- `src/animation-lab/rig3d/chapter-acting.js`, `chapter-skin.js`, `chapter-hooks.mjs`, `chapter-abc.mjs`, `chapter-abc-v2.mjs`, `acting-audit.mjs`, `review-acting.mjs` y `acting-review.html` — Ensayo A/B/C de 20 s (480 cuadros @ 24 fps) sobre Capítulo 3 con auditoría intra-plano e **inter-plano** (`interShot`: continuidad de props, peso y cabeceo a través de los 6 cortes de cámara).
- `src/animation-lab/rig3d/verify-reusable-acting.mjs` y `demos/animation-lab/scene-cafeteria-script.json` — Demostración de reutilización en una escena distinta (Japosai, Lía y Cris + transferencia de vaso 3D y tramo de fallback estable) + hoja de anclaje de orejas para Cara Demo (`104% / 105% / 42%`) y Japosai (`180°`).
- `src/animation-lab/rig3d/demo.js` — Interfaz interactiva con los 7 actores, selector `Calibrado V3 + Proxy 3D` vs `Prototipo anterior`, sliders 360°/pitch/roll/mandíbula/parpadeo/mirada y enlace directo a `hand-rig-lab.html`.

---

## 3. Comandos reproducibles

```powershell
# 1. Abrir laboratorio principal en navegador local (puerto efímero 127.0.0.1)
.\Abrir-Laboratorio.cmd

# 2. Suite completa de pruebas unitarias + navegador real + actuación + continuidad
node --test tests/*.test.mjs

# 2b. Auditoría de actuación Cap 3 (intra-plano + inter-plano): baseline Astra y v2 JSON
node src/animation-lab/rig3d/acting-audit.mjs demos/animation-lab/cap03-acting-abc.json
node src/animation-lab/rig3d/acting-audit.mjs demos/animation-lab/cap03-acting-v2-abc.json

# 2c. Verificación de anclaje de orejas (Cara Demo 104/105/42 + Japosai) y escena nueva reutilizable por JSON (24 fps)
$env:FFMPEG = "C:\Users\mun2_\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe"
$env:M2_CODEC = "h264_nvenc"
node src/animation-lab/rig3d/verify-reusable-acting.mjs --video

# 2d. Nueva comparativa 20 s / 480 cuadros @ 24 fps Cap 3 A/B/C v2 (preserva cap03-acting-abc.* intactos)
node src/animation-lab/rig3d/chapter-abc-v2.mjs --video

# 3. Auditoría de métricas reales, determinismo de seek y comparativa 3 motores (V3/V4/Lab)
node src/animation-lab/audit.mjs

# 4. Hoja de 7 actores en 9 ángulos (0°, ±30°, ±60°, ±90°, ±120°, 180°) vs V3 + hoja de brazos
node src/animation-lab/verify-heads-arms.mjs

# 5. Los 2 clips cortos de verificación (24 fps H.264) del arreglo V3 + brazos
$env:FFMPEG = "C:\Users\mun2_\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe"
$env:M2_CODEC = "h264_nvenc"
node src/animation-lab/render-verify-clips.mjs

# 6. Hojas y clip 24 fps H.264 del prototipo opt-in Rig 3D Invisible → 2D (Ciwa y Joan)
$env:FFMPEG = "C:\Users\mun2_\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe"
$env:M2_CODEC = "h264_nvenc"
node src/animation-lab/rig3d/verify-rig3d.mjs --video

# 7. (SOLO tras aprobación visual de Jabreu) Regenerar los 14 MP4 + comparison.mp4 a 24 fps
$env:FFMPEG = "C:\Users\mun2_\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe"
$env:M2_CODEC = "h264_nvenc"
$env:M2_FPS = "24"
node src/animation-lab/verify.mjs --video
```

---

## 4. Resultados reales medidos

### Suite de pruebas (`node --test tests/*.test.mjs`)
- **85 / 85 pruebas aprobadas, 0 fallos** (incluye las 81 originales + 2 pruebas biomecánicas/cabeza V3 en `tests/animation-lab.test.mjs` + 2 pruebas de Fase A/B 3D→2D en `tests/rig3d-prototype.test.mjs`).
- Regresión verificada de **Joan en escena 14 (`7.0–9.0 s`, 49 muestras a 24 fps)**:
  - Error máximo de longitud de hueso (incluyendo transición FK→IK a `t = 7.00 s`): **`0.0000 px`** (antes encogía a `53/37` y `54/32 px`).
  - Salto máximo de codo entre fotogramas consecutivos: **`6.83 px`** (0 inversiones de rama).
  - Caída mínima del codo bajo el hombro (`minDown`): **`+53.3 px`** (ambos codos abajo/afuera; antes apuntaban al centro del pecho).
  - Penetración máxima de caja torácica: **`0.40`** (0 cruces de antebrazos sobre el pecho).

### Auditoría de los 14 ensayos (`node src/animation-lab/audit.mjs` → `demos/animation-lab/metrics.json`)
- **Errores de página / consola:** `0` (`animation-lab.html` incluye `<link rel="icon" href="data:,">`; sin 404).
- **Determinismo de seek (bit-idéntico al volver a `t = 1.25 s` tras saltar a `t = 8 s`):** `PASS` en `walk`, `motorcycle`, `car` y `episode`.
- **Contacto de mano (`maxContact`):** `0.000` en 13/14 ensayos (`0.042 rig px` en `hug`).
- **Deslizamiento de pie en apoyo (`maxDrift`):** `0.000–0.052 rig px` en todos los ensayos 2D (`walk`: `0.000 px`).
- **Despeje contra sólidos reales en vehículos (`minGap`):**
  - `motorcycle` (contra `tank`, `seat` y `muffler`): **`+0.0026 m`** (antes `-0.064 m` en asiento y `-0.050 m` en escape).
  - `car` (contra `floor`, `dash`, `doorL`, `doorR`): **`+0.0253 m`** (antes 8 penetraciones en caja sólida opaca).
- **Separación de cabezas en `hug` (`minHeadDist`):** **`145.4 px`** (sin solapamiento facial; antes `120.1 px` con recorte).
- **Giro de nuca en `look` (`maxHeadYawDeg`):** **`153.6°`** con vista trasera V3 real y sin botones frontales en espalda.
- **Sincronización con voz real en `episode` (`voz.wav`, 24 kHz mono, 10.46 s):** `43` muestras con voz activa y `12` muestras silenciosas con cierre real de boca.
- **Coste medio por fotograma (Chromium headless SwiftShader):** `0.7–3.6 ms` en escenas 2D; `14.8 ms` en `car` y `17.4 ms` en `motorcycle`.

### Vídeos verificados por decodificación real (`ffmpeg -v error -i <mp4> -f null -`)
- `demos/animation-lab/verify-turn.mp4` — `1280×420`, H.264 Main, **24 fps**, `8.00 s`, `DECODE_EXIT=0`.
- `demos/animation-lab/verify-joan-gesture.mp4` — `1280×410`, H.264 Main, **24 fps**, `3.86 s`, audio AAC 24 kHz mono sincronizado a `voz.wav`, `DECODE_EXIT=0`.
- `demos/animation-lab/verify-rig3d-24fps.mp4` — `1440×420`, H.264 Main, **24 fps**, `10.00 s`, `DECODE_EXIT=0` (prototipo anterior v1 conservado para comparar).
- `demos/animation-lab/verify-rig3d-v2-24fps.mp4` — `1440×420`, H.264 Main, **24 fps**, `10.00 s`, `DECODE_EXIT=0` (comparativa v2 conservada).
- `demos/animation-lab/verify-phase1-transitions-24fps.mp4` — `1440×420`, H.264 Main, **24 fps**, `10.00 s`, `DECODE_EXIT=0` (**Fase 1:** transiciones suaves 360° Ciwa/Joan + preview de los 5 actores calibrados).
- `demos/animation-lab/cap03-acting-abc.mp4` — `1350×842`, H.264, **24 fps**, `20.00 s` (480 cuadros + audio AAC, baseline Astra 13:38 preservado intacto).
- `demos/animation-lab/cap03-acting-v2-abc.mp4` — `1350×842`, H.264 Main, **24 fps**, `20.00 s` (480 cuadros + audio AAC `Cap03-Voces-stem.wav`, `DECODE_EXIT=0`, **nueva comparativa A `ab5d4e9` | B `12:21` | C `ACTING v2 (JSON)`** con 6 instantes en `cap03-acting-v2-abc.png` y telemetría intra+inter-plano en `cap03-acting-v2-abc.json`).
- `demos/animation-lab/new-scene-sitcom-24fps.mp4` — `1280×480`, H.264 Main, **24 fps**, `8.00 s` (192 cuadros, `DECODE_EXIT=0`, escena nueva independiente **Japosai / Lía / Cris + vaso 3D** dirigida 100 % por `scene-cafeteria-script.json`, con 90 cuadros de fallback estable en Lía y `0.00000 px` de error en brazos/piernas/dedos/vaso).
- `demos/animation-lab/ear-anchor-cara-demo.png` — Hoja comparativa de anclaje de orejas para **Cara Demo (`104% / 105% / 42%` y preset)** y **Japosai (`0°..180° + tilt`)** demostrando eliminación de orejas flotantes (`+10.0 px` / `+4.0 px` en V3 → `-3.5 px` embebidas en el laboratorio).
- Comandos reproducibles Fase 1 y Fase 2:
  ```powershell
  $env:FFMPEG = 'C:\Users\mun2_\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe'
  $env:M2_CODEC = 'h264_nvenc'
  node src/animation-lab/rig3d/verify-phase1.mjs --video
  node src/animation-lab/rig3d/verify-hands.mjs --video
  ```
- Los 14 MP4 previos en `demos/animation-lab/` permanecen intactos a 18 fps (`DECODE_OK`) sin regenerar todavía por instrucción explícita de Jabreu hasta revisión visual.

---

## 5. Limitaciones reales y huecos de métrica (sin humo)

1. **Huecos de métrica descubiertos:**
   - Medir solo `maxContact = 0` (error de IK en el extremo de la mano) **NO detecta** codos invertidos hacia el pecho, antebrazos cruzados, encogimiento de segmentos durante mezcla lineal FK/IK ni falta de naturalidad expresiva. Se añadieron métricas de longitud exacta, caída/apertura del codo, continuidad por fotograma y penetración torácica, pero la aprobación final sigue requiriendo inspección visual.
   - Medir `clearance` únicamente contra el tanque de la moto dejaba pasar penetraciones en asiento (`-6.4 cm`), escape (`-5.0 cm`) y carrocería del sedán (`-6.9 cm`). Ahora se miden todos esos sólidos, aunque los contornos de zapatillas y manos 3D siguen siendo cápsulas/esferas aproximadas y no colisionadores malla-malla.
2. **Limitaciones de `head-v3.js` (fallback exacto):**
   - Selecciona vistas discretas V3 (`front / profile / back34 / back`) para preservar 100 % la identidad aprobada; al cruzar el umbral `70°` (`1.22 rad`) o `110°` (`1.92 rad`) existe el salto discreto propio de V3.
   - En `monkBald` (Ciwa), las vistas `back34/back` muestran la coronilla calva superior para coherencia con el frente; el V3 original dibujaba óvalo oscuro completo atrás (pendiente confirmar preferencia con Jabreu).
3. **Estado y limitaciones del prototipo opt-in Rig 3D Invisible → 2D (`src/animation-lab/rig3d/`):**
   - **Separación rig 3D vs arte 2D calibrado v2 (`vector-morph.js` + `head-v3-morphed.js`):** El proxy 3D invisible (`head-proxy.js`, conservado intacto como modo `proxy` para comparar lado a lado en `spatial-2d-rig-lab.html`) gobierna orientación espacial (`yaw/pitch/roll`), escala en perspectiva y oclusión; el dibujo visible reutiliza los paths vectoriales V3 aprobados (`buildFrontFacePath`, `buildProfileFacePath`, capas de pelo, orejas, nariz, labios y detalles de `character-face.js`) con contornos homologados de 64 vértices entre vistas contiguas (`56°–86°` y `96°–116°`).
   - **Mejora medida píxel a píxel contra V3 (`rig3d-v2-metrics.json`):** Joan pasa de IoU `77.5%–82.5%` / MAD `31.8–41.9` (prototipo anterior) a **IoU `87.8%–94.1%` / MAD `9.8–27.8`** (con `0°` en `94.1%` y `180°` en `93.8%`); Ciwa pasa de IoU `73.8%–83.4%` / MAD `28.7–39.2` a **IoU `83.9%–88.6%` / MAD `19.5–33.3`** (sin mandíbula triangular, sin banda de pelo sobre mandíbula y sin franja horizontal en `180°`). Continuidad a 24 fps: MAD medio por fotograma **`3.67`** (Ciwa) y **`3.77`** (Joan).
   - **Fase B (Joan cuerpo + manos/muñecas):** Brazo unificado cuando brazo superior y antebrazo comparten lado de profundidad respecto al torso (elimina la costura negra del codo manteniendo corte real en Z al cruzar por detrás del torso), dobladillo recto de manga corta, soldadura limpia de muñeca sin anillo negro y manos extendidas hacia afuera en gesto abierto (`leftArm haX 101.1 < elX 108.0`, `rightArm haX 258.9 > elX 252.6`, error 3D `0.0000 px`, holgura torso `+12.3 px`).
   - **Fase 1 (transiciones y 7 actores calibrados, `rig3d-phase1-metrics.json`):**
     - Eliminados el salto a `156°` (`maxStep144to165` baja de `14.39/16.52` a **`4.10` en Ciwa y `3.85` en Joan**), el doble trazo en la patilla de Joan (`79°–85°`) y la pérdida temprana de boca en `105°–106°`.
     - Fidelidad de silueta medida contra V3 en los 7 actores (`0° / ±90° / 180°`): **Cris** `99.2% / 92.9% / 98.8%`, **Japosai** `99.1% / 94.1% / 99.0%`, **Lía** `98.8% / 94.0% / 99.1%`, **Doña Yeya** `96.2% / 93.4% / 96.1%`, **Joan** `95.4% / 92.3% / 95.6%`, **Alex** `93.7% / 89.9% / 92.0%`, **Ciwa** `88.7% / 89.5% / 89.0%`.
   - **Fase 2 (rig de manos y dedos 3D `hand-rig.js`, `hand-rig-metrics.json`):**
     - Error de longitud de falanges **`0.000000 px`** en las 14 poses, giros 360° y transferencia de vaso `R→L`.
     - **Qué falta / limitaciones aún reales (sin humo):**
       1. En **Fase 1 (`72°`)**, el cambio de capa de cabello V3 `front → profile` produce todavía un salto apreciable en los rizos laterales voluminosos de **Japosai** (`maxFrameMAD 37.13` en `72°`) y menor en **Lía** (`18.45`) y **Doña Yeya** (`17.56`); requiere morph dedicado de la capa lateral de cabello para esos 3 peinados.
       2. En **Fase 2 (`hand-rig.js`)**, en el agarre cercano de vaso/manillar/pomo las yemas traseras envueltas aún muestran holguras medidas de `4.6–8.6 px` (con penetración máxima residual de `1.24–1.42 px` en pulgar/meñique en `glass`/`knob`/`handlebar`, `0.000 px` en `phone` y transferencia corporal) porque la palma mantiene radio fijo de caricatura; un segundo ajuste de distancia palma-prop por objeto puede llevar las 5 yemas a `< 0.5 px` de contacto exacto.
       3. El rig de manos 3D está verificado primero en **Joan y Ciwa** y aún no sustituye el renderer de producción ni el lote de 14 MP4 hasta aprobación visual de Jabreu.
   - **Actuación C Cap 3 (v2 JSON + anclaje de orejas) y escena nueva reutilizable:**
     - **Auditoría v2 (`cap03-acting-v2-abc.json`, 480 cuadros, 7 planos, 6 cortes):** `bone = 9.9e-14`, `phone = 0.04 px`, `plate = 2.1e-14` (`368` muestras), `tap = 7.3e-15` (`56` toques), `foot = 0.000 px`, `elbow = 3.88` (antes `4.91`), `wrist = 9.89` (antes `11.34`), `palm = 15.28` (antes `15.44`), `interShot.propContinuityOk = true`, `maxWeightJump = 0.86`, `maxHeadPitchJump = 0.044`, rendimiento C mediana **`25.8 ms` / p95 `29.4 ms`** (antes `26.4 / 38.8 ms`).
     - **Anclaje de orejas (`Cara Demo 104%/105%/42%` y `Japosai 180°`):** La causa raíz en V3 (`src/characters.js:562`) es colocar las orejas traseras en `s * (headM.cheekHalf + 2)` sin acotar al borde del cráneo (`(headM.rx + 6) * sqrt(...)`), dejando `+10.0 px` de aire en Cara Demo y `+4.0 px` en Japosai. En el laboratorio (`head-v3-morphed.js` y `head-v3.js`) `anchorEarToContour` elimina el desprendimiento (`ear-anchor-cara-demo.png`) sin tocar `src/characters.js` hasta aprobación visual de Jabreu.
     - **Limitaciones honestas pendientes (sin humo):**
       1. El anclaje de orejas aún NO está portado a `src/characters.js` (que usa `character-lab.html`) por la restricción explícita de no modificar archivos fuera del laboratorio; en `character-lab.html` Cara Demo seguirá mostrando orejas flotantes en `180°` hasta que Jabreu autorice aplicar el clamp en `src/characters.js`.
       2. En la escena nueva reutilizable (`new-scene-sitcom-24fps.mp4`), la transferencia del vaso `Lía → Cris` usa un salto de propiedad en `t = 3.45 s` mientras ambas manos se acercan (a diferencia de la escena de laboratorio `exchange.js`, donde ambas manos envuelven el cilindro simultáneamente durante ≥14 cuadros).
       3. Las piernas en planos generales siguen ancladas sin paso/reposicionamiento de pies (`foot = 0.000 px`); para cambios de peso más teatrales con paso lateral hará falta habilitar paso de apoyo (`foot-step`) en un ciclo posterior.
4. **Entorno FFmpeg:** En esta máquina `ffmpeg` no está en el `PATH` del sistema; la codificación H.264 (`h264_nvenc` / `h264_mf`) usa la variable `FFMPEG` apuntando al binario local instalado.

---

## 6. Esquema semántico JSON (`src/animation-lab/scene.schema.json`)

```json
{
  "scene": "talk",
  "genre": "sitcom",
  "seed": 23,
  "beats": [
    {
      "id": "deuda",
      "actor": "ciwa",
      "target": "joan",
      "start": 0,
      "end": 3.3,
      "intent": "disimular",
      "intensity": 0.9
    }
  ]
}
```
- **Escenas (`scene`):** `walk`, `talk`, `look`, `motorcycle`, `car`, `guitar`, `hug`, `sit`, `gag`, `impact`, `dance`, `props`, `emotion`, `episode`.
- **Géneros (`genre`):** `sitcom`, `cartoon`, `absurda`, `anime`, `drama`, `terror`, `accion`, `romance`, `videoclip`, `documental`.
- **Intenciones (`intent`):** `disimular`, `escuchar`, `protestar`, `callar`, `observar`.
- **Validación:** `validate(script)` en `src/animation-lab/direction.js` rechaza IDs repetidos, actores fuera del ensayo, auto-objetivos, intensidades fuera de `[0, 1]` o tiempos fuera de la duración de la escena.

---

## 7. Pasos de migración opt-in (cuando Jabreu apruebe)

1. **No activar por defecto** en `index.html` ni mutar proyectos existentes (episodios 2/3 conservan `renderEngine` actual).
2. Introducir bandera explícita por proyecto (`experimentalLab: { head: 'head-v3' | 'rig3d', armIk: 'anatomical', spatialVehicles: true }`) resuelta vía `resolvePerformanceConfig` / adaptador opt-in.
3. En la etapa 1 de integración, conectar `head-v3.js` + `arm-ik.js` (cero desviación de identidad V3).
4. En la etapa 2, solo tras pulir mandíbula/perfil/codo de `rig3d/` y validar los 7 actores contra sus fichas V3, habilitar `rig3d` como opción seleccionable en el editor.
5. Mantener `render.py` y el exportador anterior intactos durante toda la transición.

---

## 8. Pendientes

- [ ] Revisión visual de Jabreu sobre `head-turnaround-7actors.png`, `arm-verification.png`, `verify-turn.mp4` y `verify-joan-gesture.mp4`.
- [ ] Revisión visual de Jabreu sobre el calibrado v2 en `spatial-2d-rig-lab.html`, `rig3d-v2-comparison-sheet.png`, `rig3d-v2-expressions-hands.png` y `verify-rig3d-v2-24fps.mp4`.
- [ ] Suavizar la entrada de la segunda oreja en `144°–160°` (`back34 → back`) y los 2 px de doble trazo detrás de la patilla de Joan en `79°–85°`.
- [ ] Tras aprobación visual de Jabreu en Ciwa y Joan, extender `rig3d/` a los 7 actores y regenerar el lote completo de 14 MP4 + `comparison.mp4` a 24 fps H.264.
- [ ] Decidir si Ciwa en vistas `back34/back` de `head-v3.js` conserva la coronilla calva o el óvalo oscuro original de V3.

---

## 9. Referencias consultadas

- [animeStudio](https://github.com/denerFernandes/animeStudio) · MIT. Separación rig/escena JSON y muestreo determinista por tiempo.
- [Popsikos2DAnimations](https://github.com/olexon515/Popsikos2DAnimations) · MIT. Presets modulares y fotogramas de control.
- [Spine](https://en.esotericsoftware.com/spine-demos) · conceptos de mallas ponderadas e IK (sin importar runtime ni activos).
- [Rive](https://rive.app/docs/editor/state-machine/state-machine) · conceptos de estados y capas (sin descargas de código ni diseños).
