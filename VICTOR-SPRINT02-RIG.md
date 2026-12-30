# Víctor · Sprint 02 — Núcleo de Animación e Interacción Física (Prioridades 1 y 2)

- **Worktree:** `E:\M2_Material_y_Proyectos\M2-Ciudad-Victor-Sprint02`
- **Rama local:** `sprint02/victor-rig-interacciones` (base `main` `340df5b`, sin push/merge ni cambios al checkout principal)
- **Ámbito exclusivo:** núcleo de animación 3D + continuidad física (`story.js`, `continuity.js`, `body-rig.js`, `unified-renderer.js`, `cartoon-elasticity.js`, `anime-v1.js`, `cartoon9-garment.js`, `schema.js`). Sin tocar compositor, editor ni assets/decals de Astra.

## Auditoría previa de prototipo externo (Anime V1)
- Se inspeccionaron `E:\`, `E:\M2_Material_y_Proyectos\`, `M2-Solutions-Victor`, `Archivo-Temporales-M2-20261230`, `C:\Users\mun2_\OneDrive\Documentos`, `Downloads` y `Desktop`.
- **Resultado:** no existe un prototipo externo de **Anime V1** fuera del repo. El único laboratorio externo encontrado es `E:\M2_Material_y_Proyectos\M2-Lab-Ciwa-Elasticidad-20261229` (`ciwa-lab.html`), cuya matemática ya correspondía a `cartoon-elasticity.js` en `340df5b`. Por tanto, **Anime V1** se integró como módulo determinista nativo en `src/animation-lab/rig3d/anime-v1.js`.

## Prioridad 1 — Continuidad de asiento (~18 cm), transferencia de peso y escucha
- **Reproducción exacta del fallo:** en `tests/sitcom-v4.test.mjs` sobre `demos/astra-v4.json`, la transición de asiento saltaba exactamente **18.00 cm** en 1 cuadro en `t=13s` (Joan `talk -> sit`, `z: 0 -> -0.18`), `t=15s` (Alex `serveFood -> sit`, `z: 0 -> -0.18`) y `t=16s` (Alex `sit -> talk`, `z: -0.18 -> 0`).
- **Corrección implementada:**
  - `src/story.js`: transiciones quínticas $C^2$ deterministas para `sitDown` (`0 -> 1`) y `standUp` (`1 -> 0`) en fronteras continuas del mismo set, interpolando posición raíz y giro `worldYaw` hacia la silla sin teletransporte (`< 0.02 m` en todos los cortes; contacto exacto `x = chair.x, z = chair.z` al asentarse).
  - `src/animation-lab/rig3d/continuity.js` y `unified-renderer.js`: conducción continua de `continuitySit` / `seatTransition`, rampa suave de `walkWeight` al ponerse de pie, altura física exacta del cojín (`chair || leavingChair`), inclinación biomecánica del tronco en transferencia de peso (`seatTransfer`) y postura de escucha natural sentado (ojos → cabeza → torsión suave de pecho con pelvis anclada + micro-asentimientos puntuales).

## Prioridad 2 — Anime V1, cintura escapular multi-anatomía, alcance a cabeza y elasticidad del elenco
- **Cintura escapular 3D (`body-rig.js`):** pivote esternoclavicular real con longitud rígida de clavícula (`boneLenError < 1e-4`), ritmo escapulohumeral, elevación/protracción/retracción calibrada por anatomía (`kid`, `standard`, `heavy`, `elder`) y acoplamiento con `headReach` y empuje de `Anime V1`.
- **Alcance semántico de manos a cabeza (`body-rig.js`, `unified-renderer.js`, `cartoon9-garment.js`):** soporte multi-anatomía para `temples` (`handsOnHead`), `forehead` (`facepalm`), `chin` (`think`) y `crown` con orientación de palma fuera del cráneo y captura de profundidad Cartoon9.
- **Elasticidad controlada extensible al elenco (`cartoon-elasticity.js`, `unified-renderer.js`, `schema.js`):** se elimina el bloqueo exclusivo a `ciwa` aplicando límites seguros por anatomía (`kid [-20%, +24%]`, `standard [-16%, +20%]`, `heavy [-13%, +16%]`, `elder [-12%, +14%]`), volumen conservado (`1.000000`), longitudes exactas de extremidades, guardia de contactos y validación estricta sin fallback silencioso.
- **Anime V1 (`anime-v1.js`, `unified-renderer.js`, `schema.js`):** curva determinista 24 fps (`anticipation -> attack -> hold -> settle`), línea de acción torso/pelvis, empuje clavicular y elasticidad acotada para acciones de combate y reacción. **Sin fallback silencioso:** rechaza en `validateProject` y lanza error explícito si faltan `baseVersion: 'v2'`, `anatomyVersion: 'v1'` o `garmentVersion: 'mesh2'`.

## Verificación, evidencia visual y rendimiento (Antes vs Después)
- **Pruebas automatizadas:** **79/79 en verde** (incluye `victor-sprint02-core.test.mjs`, `sitcom-v4.test.mjs`, `seat-contact.test.mjs`, `unified-continuity.test.mjs`, `cartoon-elasticity.test.mjs`, `cartoon-elasticity-browser.test.mjs`, `cartoon9-head-contact.test.mjs`, `cartoon9-civilian-grip.test.mjs`, `cartoon9-rear-seat.test.mjs`, `chair-arrangement.test.mjs`, `sitcom-continuity-phone.test.mjs`, `antigravity-unified-anatomy.test.mjs`, `antigravity-ear-garment.test.mjs`, `animation-fluidity.test.mjs`, `astra-anatomy.test.mjs`, `rig3d-prototype.test.mjs`, `m2-neck-occlusion.test.mjs`, `motion.test.mjs`, `performance.test.mjs`).
- **Evidencia visual real (Chromium WebGL GPU):**
  - Prioridad 1 (asiento y transferencia de peso): `demos/victor-sprint02-p1-seat-continuity.jpg` (`pageErrors: 0`)
  - Prioridad 2 (cintura escapular, alcance a cabeza, elasticidad multi-elenco y Anime V1 en `0°/45°/90°/180°`): `demos/victor-sprint02-p2-anime-scapular-elastic.jpg` (`pageErrors: 0`)
- **Rendimiento CPU/GPU en mismas tomas (`tests/victor-sprint02-perf.mjs`, `demos/astra-v4.json`):**
  - **CPU solve (120 cuadros, `t=12..17s`):** Antes `833.3 ms` (`6.94 ms/cuadro`) → Después `893.9 ms` (`7.45 ms/cuadro`, `+0.51 ms/cuadro`)
  - **Browser GPU render (48 cuadros, 640×360, `head: gpu`, `shirt: gpu`):** Antes `5728.4 ms` (`119.34 ms/cuadro`) → Después `6405.4 ms` (`133.45 ms/cuadro`), sin degradación visual ni errores de página.

## Siguiente etapa pendiente (Prioridad 3)
Pendiente de luz verde tras revisión de Prioridades 1–2: objetos 3D con agarre bimanual y bolsa negra deformable sin interpenetraciones; anclajes de pasajeros moto/concho/guagua, dominó, banca y platanera por etapas; demo real 20–30 s e informe final.
