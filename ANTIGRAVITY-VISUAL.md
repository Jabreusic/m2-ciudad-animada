# ANTIGRAVITY-VISUAL — Informe de Correcciones Visuales (Orejas 3D + Malla Short `mesh1`)

Base: `HEAD 088dcb3` (conservando íntegros todos los cambios locales de Jonah y Astra; sin `reset`, `rebase`, `pull`, `stash`, `checkout`, `commit` ni `push`; sin tocar `body-rig.js`, `unified-renderer.js`, `continuity.js`, `performance-channels.js`, `interaction-track.js`, `ANIMATION-LAB.md` ni producción).

---

## 1. Archivos tocados (alcance estrictamente aislado)

- **Editados (solo los autorizados):**
  - `src/animation-lab/rig3d/head-v3-morphed.js` — proyección 3D de `earL`/`earR` sin doble mirror, visibilidad por normal + oclusión real y transición coherente en `morphToBack` / `back34` / `back`.
  - `src/animation-lab/rig3d/garment-skin.js` — redistribución de contorno, pesos suaves en entrepierna/pliegue de cadera y rotación correctiva por cuaterniones en `shorts()` / `skin()` preservando exactamente `131` vértices, `224` triángulos, topología 2-manifold y `40` bordes de contorno.
  - (`head-proxy.js` **no necesitó cambios**: sus landmarks 3D `earL`/`earR`, normales y raycast ya eran exactos.)
- **Nuevos (propios, sin sobrescribir pruebas ni artefactos previos):**
  - `tests/antigravity-ear-garment.test.mjs` — pruebas unitarias dedicadas para orejas 3D (`-136.48°` / `+136.48°` + barrido de 7 actores + Cara Demo/Japosai `180°`) y deformación del short `mesh1` (sentado + caminando).
  - `src/animation-lab/rig3d/verify-antigravity-visual.mjs` — generador reproducible de hojas, métricas y clips 24 fps en `demos/animation-lab/antigravity-visual/`.
  - `ANTIGRAVITY-VISUAL.md` — este informe separado.

---

## 2. Problema 1: Oreja de Joan a `yaw = -136.48°` (y barrido de 7 actores)

### Causa raíz verificada
- A `yaw = -136.48°` (mirando atrás-izquierda), el proxy 3D (`head-proxy.js`) ya calculaba correctamente:
  - `earL`: **oculta** (`visible: false`, `normal.z = -0.54`).
  - `earR`: **visible** en el lado **izquierdo de pantalla** (`proj.x = 124.0 < 160`, `normal.z = +0.78`), junto a la mejilla izquierda en retroceso.
- Sin embargo, en `head-v3-morphed.js` el régimen `back34` estimaba la oreja visible en `X` local **negativo** (`ear1X ≈ -48`, lado del occipucio/pelo) heredado de la heurística V3 y, al aplicarse `c.scale(drawScale * mirrorSign, drawScale)` con `mirrorSign = -1`, esa coordenada se invertía a **`+48` (lado derecho de pantalla, `x ≈ 208 > 160`) sobre el cabello trasero** (visible claramente en Joan y Lía en `C:\Users\mun2_\Downloads\M2-Garment-Mesh\QA-Sit-20.5.png`). En `morphToBack` (`96°–124°`), la oreja además retrocedía hacia `-42` en lugar de acompañar la rotación 3D hacia el borde de la mejilla.

### Solución aplicada (`src/animation-lab/rig3d/head-v3-morphed.js`)
- Nueva función exportada `resolveProjectedEarsLocal(evalHead, v, drawScale)`:
  - Toma los landmarks proyectados `evalHead.landmarks.earL` y `earR` (con fallback exacto por cuaternión 3D sobre `proxy.landmarks` si se invoca sin `landmarks` precalculados).
  - Deshace `roll`, divide por `drawScale` y aplica `mirrorSign` **una sola vez** (`localX = rx * invScale * mirrorSign`), garantizando que al dibujar bajo `c.scale(drawScale * mirrorSign, drawScale)` la oreja caiga en la **coordenada de pantalla 3D exacta** sin doble mirror.
- En `back34` (`124°–160°`):
  - La oreja cercana visible (`near`, p. ej. `earR` a `-136.48°` → `localX = +34.8` → `screenX = 1241.8 < 1268`) se dibuja en el lado de la mejilla anclada al contorno del cráneo y pasa progresivamente detrás del borde del cráneo a partir de `146°`.
  - La oreja lejana (`far`, p. ej. `earL` a `-136.48°`, `occluded: true`, `normal.z = -0.54`) permanece **completamente oculta** hasta `144°–160°`, donde emerge gradualmente detrás del borde opuesto del cráneo.
- En `morphToBack` (`96°–124°`): la oreja cercana recorre su trayectoria 3D real desde `-22` hasta `near.localX` sin saltos ni cambio de lado.

### Evidencia visual y métricas reales (7 actores)
- Hoja de los 7 actores (`joan`, `ciwa`, `chris`, `japosai`, `alex`, `lia`, `yeya`) en `0° / ±45° / ±90° / ±120° / ±136.48° / ±160° / 180°` + close-up con landmarks 3D de Joan `±136.48°`, Lía `-136.48°` y Japosai `180°`:
  - `demos/animation-lab/antigravity-visual/ear-7actors-sweep.png`
  - `demos/animation-lab/antigravity-visual/ear-136-metrics.json`
- Comparativa directa antes vs después sobre la escena real `Lab-Actuacion30.json` (`t = 20.5 s`, Joan y Lía mirando atrás-izquierda):
  - Antes (preservado): `C:\Users\mun2_\Downloads\M2-Garment-Mesh\QA-Sit-20.5.png` (orejas sobre el pelo en el lado derecho).
  - Después: `demos/animation-lab/antigravity-visual/QA-Sit-After-20.5.png` (orejas de Joan y Lía en el lado izquierdo junto a la mejilla, cabello trasero limpio).
- Clip 24 fps H.264 de giro continuo `360°` (Joan, Lía, Ciwa, Japosai):
  - `demos/animation-lab/antigravity-visual/ear-turnaround-24fps.mp4` (`EAR_DECODE_EXIT=0`).

---

## 3. Problema 2: Compresión de entrepierna del short `mesh1` de Ciwa (`garment-skin.js`)

### Causa raíz verificada
- En `src/animation-lab/rig3d/garment-skin.js` (`shorts()`), el anillo pélvico inferior `low` estaba a `H - 17` y la costura compartida de entrepierna `middle` a `H - 19..-21`, mientras el primer anillo de muslo `rr0` (`t = 0.26`) quedaba a `H - 21.5`: solo **`4.5 px`** de altura vertical frente a **`15.5 px`** de escalón en profundidad `Z` (`+22.3 → +6.8`), combinado con un salto abrupto de pesos (`low`: `11.5%–37%` muslo → `rr0`: `82%` muslo) y una rotación correctiva débil (`0.24` a partir de `0.35 rad`).
- Resultado medido antes del arreglo en `Garment-Mesh.json` (360 cuadros): `minAreaRatio = 0.0292` (en `t = 14.417 s`), `maxAreaRatio = 2.7973` (en `t = 12.708 s`), y en barrido extremo sentado+zancada hasta `0.0138` / `4.452`.

### Solución aplicada (`src/animation-lab/rig3d/garment-skin.js`)
- **Contorno en reposo (`shorts()`):** se elevó el anillo `low` a `H - 10` y la silla compartida `middle` a `H - 14 / -16 / -14`, con estaciones de pierna en `t = [0.30, 0.50, 0.72, 0.78]` y sección inicial más amplia (`rx = 1.16, rz = 1.12`) que elimina el escalón horizontal en la ingle.
- **Gradiente suave de pesos:** distribución continua entre `pelvis` y `thighleft`/`thighright` en `low` y atenuación específica en el lado interno/frontal de `rr0` (`0.48–0.76` en vez de `0.82` plano), manteniendo normalización exacta (`maxWeightError <= 2.2e-16`).
- **Rotación correctiva preservadora de volumen (`skin()`):** en `shorts`, mezcla hacia rotación rígida promediada por cuaterniones a partir de `0.20 rad` con fuerza `0.68` (evita colapso LBS tipo «caramelo» en pliegues de cadera y entrepierna).
- **Topología e invariantes conservados al 100 %:** `131` vértices, `224` triángulos, `9` costuras compartidas, estrictamente 2-manifold (`<= 2` triángulos por arista), exactamente `40` aristas de borde (`waist` + 2 `legHem`) y `rims` intactos.

### Comparativa Antes vs Después (métricas reales)

| Escenario | Métrica | Antes (`088dcb3`) | Después (Antigravity) | Objetivo |
|---|---|---:|---:|---|
| `Garment-Mesh.json` (360 cuadros caminando) | `shorts.minAreaRatio` | `0.0292` (`t=14.42s`) | **`0.6484`** (`t=2.38s`) | `>= 0.12` ✅ |
| `Garment-Mesh.json` (360 cuadros caminando) | `shorts.maxAreaRatio` | `2.7973` (`t=12.71s`) | **`1.3768`** (`t=2.38s`) | reducir estiramiento ✅ |
| `Garment-Mesh.json` (360 cuadros) | `shorts.collapsed` | `0` | **`0`** | `0` ✅ |
| `Garment-Mesh.json` (360 cuadros) | `maxSoleError` / `maxContactError` | `0` / `0.00002` | **`0.000000`** / **`0.000022`** | sin daño a tenis/anclajes ✅ |
| `Lab-Actuacion30.json` sentado (`t=5.3s`, `sit=1`) | `shorts.minAreaRatio` / `maxAreaRatio` | — | **`0.2065`** / **`1.8092`** | `>= 0.12`, 0 colapsos ✅ |
| `Lab-Actuacion30.json` sentado (`t=9.0s`, `sit=1`) | `shorts.minAreaRatio` / `maxAreaRatio` | — | **`0.2086`** / **`1.8058`** | `>= 0.12`, 0 colapsos ✅ |
| Barrido extremo 216 poses (sentado profundo + rodilla alta) | `shorts.minAreaRatio` / `maxAreaRatio` | `0.0138` / `4.452` | **`0.1259`** / **`2.035`** | `>= 0.12`, 0 colapsos ✅ |

### Evidencia visual generada (sin sobrescribir `Downloads\M2-Garment-Mesh\`)
- `demos/animation-lab/antigravity-visual/Walk-After-0.8.png`, `Walk-After-12.71.png`, `Walk-After-14.42.png`
- `demos/animation-lab/antigravity-visual/QA-Sit-After-9.png`, `QA-Sit-After-20.5.png`
- `demos/animation-lab/antigravity-visual/garment-walk-after-24fps.mp4` (15 s / 360 cuadros @ 24 fps H.264, `WALK_DECODE_EXIT=0`)
- `demos/animation-lab/antigravity-visual/garment-walk-metrics.json`

---

## 4. Comandos reproducibles y resultados de pruebas

```powershell
# 1. Regenerar hojas, métricas y clips 24 fps en demos/animation-lab/antigravity-visual/
node src/animation-lab/rig3d/verify-antigravity-visual.mjs --video

# 2. Pruebas requeridas + prueba propia dedicada
node --test tests/unified-garment-mesh.test.mjs tests/unified-wardrobe.test.mjs tests/unified-rig.test.mjs tests/unified-rig-browser.test.mjs tests/antigravity-ear-garment.test.mjs
```

---

## 5. Limitaciones honestas (sin humo)

1. **Cortina de cabello en `morphToBack` (`~105°`):** al inspeccionar `ear-turnaround-24fps.mp4` (`±105°`), en Ciwa y Lía se observa brevemente una franja delgada en el contorno superior donde `curtain` se cruza con `crown('profile', 1)`. Es previa en la lógica de cortina de cabello y no afecta a las orejas, pero conviene afinarla en una pasada posterior.
2. **Proyección de oreja a `±136°` en estilos con aretes largos (`Doña Yeya`):** el arete gira correctamente con la oreja en el lado de la mejilla, pero al ser un óvalo 2D proyectado mantiene su ancho completo sin acortamiento en perspectiva lateral hasta `146°`.
3. **Transferencia de cambios a `Downloads\M2-Garment-Mesh\`:** intencionalmente **no** se sobrescribieron `Garment-Mesh-AB.mp4`, `QA-Sit-*.png` ni `Preview-*.png` para preservar el *antes* intacto; todas las salidas *después* están en `demos/animation-lab/antigravity-visual/`.
4. **Compatibilidad opt-in:** los cambios siguen 100 % confinados a `src/animation-lab/rig3d/` (opt-in); no se tocó ningún archivo de producción ni archivos compartidos de movimiento de Astra.


---

## 6. Segunda Pasada Visual (Pulido Exclusivo Visual: `±105°`, Arete Doña Yeya `±136–146°`, Identidad 7 Actores y Uniones de Ropa)

**Alcance estrictamente mantenido:** solo se editaron `src/animation-lab/rig3d/head-v3-morphed.js`, `src/animation-lab/rig3d/garment-skin.js`, `tests/antigravity-ear-garment.test.mjs`, el nuevo verificador `src/animation-lab/rig3d/verify-antigravity-polish.mjs` y este informe `ANTIGRAVITY-VISUAL.md`. No se tocó `body-rig.js`, `unified-renderer.js`, `continuity.js`, `performance-channels.js`, `interaction-track.js`, `head-proxy.js` ni producción.

### 6.1 Franja de pelo en `±105°` (Ciwa y Lía — `head-v3-morphed.js`)
- **Causa raíz confirmada visualmente (`before-cache/ciwa-lia-105-before.png`):**
  1. En `morphToBack` (`96°–124°`), `crown('profile', 1)` se pintaba con `globalAlpha = 1 - smoothstep((u - 0.12) / 0.68)` sin recorte contra `cheekPath`, generando en Lía (`+102°..+114°` y `-105°..-110°`) una franja gris translúcida sobre la frente que sobresalía del contorno en retroceso.
  2. La línea de separación de `curtain` (`INK = #201d31`, `lineWidth = 4.6`) se recortaba contra `skullMask` completo, trazando una costura vertical visible sobre el pelo negro `#171319` de Ciwa y Lía (además del brillo calvo `front === 'none'` de Ciwa cruzando la cortina).
  3. El pase frontal de `ponytail`/`bun` empezaba con `alpha > 0` desde `u = 0.01`, dejando un círculo fantasma semitransparente en `+102°–+108°`.
- **Corrección aplicada:**
  - En estilos de frente raso (`flushFront`: Lía, Joan, Cris, Alex, Doña Yeya), `crown('profile', 1)` se mantiene **100 % opaco (`alpha = 1`)** y recortado a `cheekPath`, retrocediendo con la frente hasta ser cubierto por `curtain`.
  - En `front === 'none'` (Ciwa `monkBald`), el brillo craneal se recorta estrictamente dentro de `cheekPath` y se desvanece suavemente antes de `curtain` (`u ∈ [0.04, 0.40]`).
  - El trazo divisor de `curtain` se recorta a la intersección `skullMask ∩ cheekPath`: solo dibuja contorno donde el pelo bordea piel, **cero** costura sobre el cabello oscuro superior.
  - El pase frontal de `ponytail`/`bun` se recorta a `curtain` con entrada suave (`u ∈ [0.34, 0.78]`), eliminando el círculo fantasma en `±102°–108°`.

### 6.2 Escorzo perspectivo del arete de Doña Yeya en `±136°–146°` (`head-v3-morphed.js`)
- **Solución aplicada:** nueva función pura exportada `computeEarringPerspectiveScale(absDeg)` + auxiliar `drawEarWithEarring`:
  - Preserva ancho V3 exacto (`1.00`) en frente (`0°..96°`) y espalda (`160°..180°`).
  - En `96°..124°` (`morphToBack`) transiciona suavemente `1.00 → 0.70`.
  - En `124°..160°` (`back34`) acorta el aro horizontalmente al girar de canto sobre el borde del cráneo: `0.49` a `±132°`, **`0.41` a `±136.48°` y `±142°`**, **`0.49` a `±146°`**, y reabre limpiamente (`0.81` a `±154°`, `1.00` a `±160°–180°`). La oreja lejana emergente (`144°–160°`) también abre progresivamente (`0.38 → 1.00`) sin salto.

### 6.3 Prueba de identidad V3 de los 7 actores (`identity-7actors-metrics.json`)
Comparativa píxel a píxel entre `renderCalibratedV3Head` (después del pulido) y el renderer V3 aprobado (`drawV3Head`) a igual centro y escala (`perspective = 0`):

| Actor | `0°` IoU / MAD | `+90°` IoU / MAD | `180°` IoU / MAD |
|---|---:|---:|---:|
| Joan | `1.0000` / `0.0003` | `1.0000` / `0.0001` | `0.9735` / `0.0146` |
| Ciwa | `1.0000` / `0.0003` | `1.0000` / `0.0000` | `0.9990` / `0.0453` |
| Cris | `1.0000` / `0.0001` | `1.0000` / `0.0000` | `0.9729` / `0.0139` |
| Japosai | `1.0000` / `0.0003` | `1.0000` / `0.0000` | `0.9593` / `0.0180` |
| Alex | `1.0000` / `0.0003` | `1.0000` / `0.0000` | `0.9704` / `0.0139` |
| Lía | `1.0000` / `0.0001` | `1.0000` / `0.0000` | `1.0000` / `0.0000` |
| Doña Yeya | `1.0000` / `0.0001` | `1.0000` / `0.0000` | `1.0000` / `0.0000` |

*(En `180°` el ~1–4 % de diferencia en pelos cortos/taper corresponde al brillo suave continuo de `rearLayer` para empalmar con `back34` sin salto.)*

### 6.4 Pulido de uniones de ropa y contornos (`garment-skin.js`)
- **Unión camiseta/short en cintura (`tee()`):**
  - El anillo inferior `hem` (`j = 0`) sube ligeramente de `H - 8` a `H - 5.5` (solape limpio de `10.5 px` sobre `shorts.top`), con radio de cintura holgado (`hemW >= hipSpread + thighW * 0.51`), profundidad trasera más ceñida (`0.83` atrás / `0.93` adelante) y peso `{ pelvis: 0.90, lumbar: 0.10 }`, eliminando la esquina trasera rígida que sobresalía detrás del asiento en `Sentado 90°` y `Flex Extrema 90°`.
- **Manga y pliegue de hombro (`tee()` + `skin()`):**
  - Suavizado de pesos de manga (`0.64 / 0.89 / 1.00`) y rotación correctiva de camisa ampliada a `0.34` desde `0.28 rad`, elevando `shirt.minAreaRatio` en paso lateral `90°` de `0.3987` a **`0.5217`** (`+31 %`) y en sentado/flexión extrema a **`0.660`**.
- **Abertura de muslo/rodilla (`shorts()` + `renderSkinnedGarment()`):**
  - Borde inferior `legHem` refinado a `t = 0.74` (por encima de la rodilla para mayor holgura en flexión profunda) preservando exactamente **`131` vértices, `224` triángulos, `9` costuras, `40` bordes de contorno y topología 2-manifold**.
  - En `renderSkinnedGarment()`, se omite el trazo del borde interno oculto `waist`, se evita estampar un óvalo cerrado sobre el frente de la rodilla/brazo cuando el eje de `legHem`/`sleeve` apunta hacia cámara (`|ringAxisZ| > 0.62`, eliminando el círculo sobre la rodilla en `Sentado 35°` / `Flex Extrema 35°`), y se filtra cada segmento de borde por su normal radial real (`mid.z / rLen >= 0.22`, eliminando la costura cruzada en X sobre la manga en `Sentado 90°`).

#### Métricas comparadas (misma cámara, Antes vs Después del pulido — Ciwa `mesh1`)

| Pose | `shorts` v/t | `shorts.minAreaRatio` | `shorts.collapsed` | `shirt.minAreaRatio` (Antes → Después) | `maxSoleError` |
|---|---|---:|---:|---:|---:|
| Pie `0°` / `45°` | `131 / 224` | `0.9510` | `0` | `0.6201` → **`0.6611`** | `0.000000` |
| Paso `90°` | `131 / 224` | `0.5887` | `0` | `0.3987` → **`0.5217`** | `0.000000` |
| Sentado `35°` / `90°` | `131 / 224` | `0.2143` | `0` | `0.6415` → **`0.6606`** | `0.000000` |
| Flexión extrema `35°` / `90°` | `131 / 224` | `0.1581` | `0` | `0.6258` → **`0.6599`** | `0.000000` |
| `Garment-Mesh.json` (360 cuadros, `astra-motion`) | `131 / 224` | `>= 0.58` | `0` | `>= 0.52` | `0.000000` |

### 6.5 Evidencia A/B real generada y verificada visualmente
- `demos/animation-lab/antigravity-visual/ab-head-polish.png` — A/B misma cámara: Ciwa & Lía `±105°` + Doña Yeya `±136°–146°`.
- `demos/animation-lab/antigravity-visual/sweep-7actors-continuous.png` — barrido continuo de los 7 actores (`0°..±180°` incluyendo `±105°`, `±136.48°`, `±146°`).
- `demos/animation-lab/antigravity-visual/ab-garment-flex-polish.png` — A/B misma cámara: Ciwa pie / paso / sentado / flexión extrema (`maxSoleErr = 0`).
- `demos/animation-lab/antigravity-visual/ab-garment-scenes-polish.png` — A/B misma cámara y tiempo sobre `Garment-Mesh.json` (`t = 0.80s, 14.42s`) y `Lab-Actuacion30.json` (`t = 9.00s, 20.50s`).
- `demos/animation-lab/antigravity-visual/ab-polish-24fps.mp4` — clip 24 fps H.264 (8 s / 192 cuadros: barrido continuo Ciwa/Lía/Doña Yeya + flexión continua de Ciwa, decodificación verificada `POLISH_DECODE_EXIT=0`).
- `demos/animation-lab/antigravity-visual/identity-7actors-metrics.json` y `ciwa-flex-after.json`.

### 6.6 Limitaciones honestas y aviso de archivos compartidos para Jonah
1. **Tenis y rodillas desnudas (`body-rig.js` — archivo compartido de Astra, NO tocado):** los tenis (`sneakerGeometry` / `shoe`) y la pierna/rodilla desnuda (`drawOrganicLegV4`) se renderizan en `src/animation-lab/rig3d/body-rig.js`. Se verificó que el contacto de suela permanece exacto (`maxSoleError = 0.000000`) en caminata, sentado y flexión extrema, y el borde del short (`garment-skin.js`) ya despeja la rodilla limpiamente; cualquier ajuste estético adicional sobre la silueta de rodilla desnuda o el cuello del tenis requeriría coordinar una edición en `body-rig.js`.
2. **Pequeño pico de estiramiento en flexión extrema (`shorts.maxAreaRatio = 1.9757` en sentadilla profunda):** sin colapsos (`0`) y con `minAreaRatio = 0.1581 >= 0.12`, pero en flexión extrema `pelvisTilt = 0.24` el borde externo de cadera roza `2.0x` de estiramiento (aceptable visualmente y sin agujeros).
3. **Resolución de malla `mesh1`:** sigue limitada opt-in a Ciwa (`shorts` + `plainTee`), controlada por `body-rig.js` línea 641; activar otros vestuarios o actores con malla ponderada requeriría coordinación con Astra sobre `body-rig.js`.

### 6.7 Comandos reproducibles de esta pasada
```powershell
# A/B completo (antes/después misma cámara + clip 24 fps)
node src/animation-lab/rig3d/verify-antigravity-polish.mjs --mode after --video

# Verificación de decodificación real H.264
& "$env:USERPROFILE\AppData\Local\CapCut\Apps\8.1.1.3417\ffmpeg.exe" -v error -i "demos/animation-lab/antigravity-visual/ab-polish-24fps.mp4" -f null -

# Suite completa (45 pruebas previas + 5 pruebas propias de Antigravity = 47 pruebas)
node --test tests/unified-*.test.mjs tests/rig3d-*.test.mjs tests/acting-episode.test.mjs tests/astra-motion.test.mjs tests/antigravity-ear-garment.test.mjs
```


---

## 7. Relevo de Astra — Rig Anatómico Unificado + Tenis + Ropa Todo Elenco (`mesh2`) + Actuación Natural (Opt-In)

**Base:** `HEAD 088dcb3` (todos los cambios locales de Jonah y Astra conservados; sin `checkout`/`reset`/`stash`/`rebase`/`pull`/`commit`/`push`; evidencia previa de Astra en `tests/astra-joints/` intacta sin sobrescribir; producción intacta por defecto).

### 7.1 Integración anatómica, tenis, rodillas y ropa (`anatomy.js`, `body-rig.js`, `garment-skin.js`, `unified-renderer.js`)
- **Solver anatómico local (`src/animation-lab/rig3d/anatomy.js`):**
  - Barrera de cápsula suave (`gap < 0` penalización rígida `1e6`, zona de amortiguación `[0, 0.15]` suave `280`), semillas de escape alrededor del torso/cadera, envoltura superior-posterior (`sagittal + 360° → +165°` para blancos altos detrás del cuerpo) y refinamiento acoplado en 2 ejes (`[0,1]`, `[1,3]`, `[0,3]`, `[1,2]`, `[0,2]`).
  - Peso de orientación de agarre elevado (`0.042 → 0.24`) con muestreo de rotación externa más fino (`4°`), reduciendo el error de orientación del plato de Alex en el benchmark de Astra de **`5.49°` a `2.43°`**.
  - En `ankleProjection`, modo `grounded: true` aplica `clamp` exacto dentro de `[-25°, +48°]` sin compresión exponencial de margen en pie apoyado, logrando **`maxSoleError = 0.000000`** incluso con `anatomy` activo durante caminata y agachado.
- **Tenis articulados y unión tobillo-caña (`src/animation-lab/rig3d/body-rig.js`):**
  - `sneakerGeometry(skel, ankle, toe, roll, shinDir)` unifica los 3 estadios reales de pisada conservando los 14 vértices de suela y contacto exacto en `y = 0`:
    1. `heelStrike` (`roll < -0.04`): contacto de talón + ligero rocker ascendente en puntera.
    2. `flatStance` (`|roll| <= 0.04`): planta completa `talón-planta-punta` sobre `y = 0.000000`.
    3. `toeOff` (`roll > +0.04`): flexión suave de suela en metatarso (`z ∈ [8.5, 23]`) + línea de pliegue metatarsiano (`detail.metatarsalCrease`), con punta fijada en suelo.
  - Nuevo anillo `collarRing` / `detail.sockRim` orientado perpendicular al eje real de la tibia (`shinDir = knee - ankle`) para sellar la unión **tobillo-caña** sin grieta ni tapa plana, junto con prolongación orgánica de tibia/pantalón dentro del cuello del tenis (`foot: ankle.y + 2.5`) y rodillas continuas sin aro.
  - Asistencia natural de torso (`chestTwist` acotado y suavizado con `dt`) para alcances lejanos/imposibles y soporte de props `propPhone` y `propPlate` ordenados en profundidad junto a `propGlass`.
- **Ropa ponderada siguiendo el mismo esqueleto para los 7 actores (`src/animation-lab/rig3d/garment-skin.js`):**
  - Se conserva exactamente el short `mesh1` de Ciwa (`131v / 224t / 40` bordes / 2-manifold).
  - Se añaden `trousers(s, F, isJoggers)` (`227v / 416t`, ligado a `pelvis + thighL/R + shinL/R` con suavizado de pliegue posterior de rodilla y rotación correctiva en cadera y rodilla) y `tee(s, F, longSleeve)` (`224v / 400t` para camisa/blusa manga larga ligado a `chest + armL/R + forearmL/R`), preservando cuellos, botones, proporciones y paletas V3 en los 7 actores (`joan`, `ciwa`, `chris`, `japosai`, `alex`, `lia`, `yeya`).

### 7.2 API y flags Opt-In (`metadata.m2UnifiedRig` en `unified-renderer.js`)

| Flag | Valores | Efecto (estrictamente opt-in; por defecto inactivo) |
|---|---|---|
| `anatomyVersion` | `'v1'` *(opcional)* | Activa límites anatómicos locales de `anatomy.js` (determinista por tiempo `t`), habilita props `'phone'` y `'plate'` además de `'glass'`, y acción `'crouch'`. |
| `garmentVersion` | `'mesh1'` \| `'mesh2'` | `'mesh1'` conserva el short ponderado de Ciwa; `'mesh2'` activa ropa 3D ponderada (`garmentMesh: 'all'`) en todo el elenco (pantalón, joggers, short, polo, camisa manga larga, blusa). |
| `naturalActing` | `true` \| `false` | Activa contrapposto de pelvis/hombros, desplazamiento de centro de masa, seguimiento de interlocutor con adelanto ocular (`eyeLead`) antes del giro de cabeza, escucha activa con micro-asentimientos, parpadeo asíncrono y postura fuera de cámara por defecto (sin mirada rígida a cámara salvo `lookCamera`). |
| `anatomyLimits` | `object` *(opcional)* | Sobrescribe presets de `JOINT_PRESET` (hombro/codo/muñeca/cadera/rodilla/tobillo). |

### 7.3 Evidencia visual nueva (sin sobrescribir `tests/astra-joints/`) y métricas reales
Todas las salidas nuevas viven en `demos/animation-lab/antigravity-visual/anatomy-v2/`:
- **Close-up tenis (talón → planta → metatarso → despegue), tobillo-caña, rodillas y los 7 actores con `mesh2`:** `demos/animation-lab/antigravity-visual/anatomy-v2/sneaker-knee-closeup.png`
- **Matriz de vistas y acciones (frontal, 3/4, perfil, detrás, paso lateral, caminar, sentarse, agacharse, apuntar, teléfono, vaso, plato, imposible):** `demos/animation-lab/antigravity-visual/anatomy-v2/actions-views-matrix.png`
- **Nuevo A/B de 20 s / 480 cuadros @ 24 fps (misma cámara y tiempo):** `demos/animation-lab/antigravity-visual/anatomy-v2/anatomy-natural-AB-20s.mp4`
- **Fotogramas decodificados clave (10 instantes / 5 actos):** `demos/animation-lab/antigravity-visual/anatomy-v2/ab-20s-keyframes.png`
- **Métricas y auditoría de reproducción real:** `anatomy-v2-metrics.json` y `playback-v2.json`.

#### Resumen cuantitativo real (Antes Astra vs Después Antigravity)

| Métrica | Referencia previa (Astra) | Nuevo unificado (`anatomy-v2`) |
|---|---:|---:|
| Error de alcance en paso de Ciwa | `24.9 px` | **`8.13 px`** (doble apoyo continuo; `0` colapsos) |
| Error máximo de suela en caminata / agachado | `0.36–0.40 px` (Astra `joints.json` escena 1) | **`0.000000 px`** (caminata y agachado) |
| Orientación de plato Alex (benchmark Astra) | `5.49°` | **`2.43°`** *(en escena 20s combinada con giro+inclinación: `10.76°`, ver limitaciones)* |
| Alcance imposible Ciwa (pecho vs contorno válido) | `237.1 px` (bloqueado en pecho `137.7°`) | **`176.6 px`** (compensación de torso + salida lateral/alta; `gap >= -0.002`) |
| Penetración de dedos en móvil / vaso | `0.00` | **`0.0000`** (móvil y vaso) |
| Ropa `mesh2` en los 7 actores (colapsos / `minAreaRatio`) | solo Ciwa | **`0` colapsos** en 7/7 actores (`minAreaRatio = 0.208–0.897` pie/sentado; `0.1317` agachado Ciwa) |
| Decodificación completa FFmpeg (`anatomy-natural-AB-20s.mp4`) | no reportada aparte | **`480 / 480` cuadros, `exit = 0`, `20.000 s` @ `24 fps`** |
| Reproducción real en navegador (`playback-v2.json`) | `367 / 384` descartados | **`0 / 480` descartados (`480` presentados en `20.023 s` = `23.97 fps` reales)** |

### 7.4 Pruebas ejecutadas (68/68 aprobadas, 0 fallos)
```powershell
# Suite completa (62 existentes + 6 nuevas de integración unificada = 68 pruebas)
node --test tests/unified-*.test.mjs tests/rig3d-*.test.mjs tests/acting-episode.test.mjs tests/astra-*.test.mjs tests/antigravity-*.test.mjs

# Re-verificación de 360 cuadros contra Downloads\M2-Garment-Mesh\Garment-Mesh.json
node --test tests/astra-motion.test.mjs

# Regenerar paquete visual A/B 20s + closeups + playback real
node src/animation-lab/rig3d/verify-antigravity-anatomy.mjs --video
```

### 7.5 Limitaciones honestas (sin humo)
1. **Plato con giro y torsión simultánea de torso (`10.76°` en Acto 3 de la escena 20 s):** en el benchmark frontal de Astra el residuo bajó a **`2.43°`**, pero cuando Alex combina `bodyYaw = +0.14`, `chestTwist = -0.08`, `pelvisTilt = +0.03` y muñeca desplazada `10 px` detrás del centro del plato, el antebrazo alcanza el tope anatómico de supinación (`-85°`) y queda un residuo real de `10.76°` (el plato sigue visible y estable, pero en poses con torso rotado en sentido opuesto conviene girar el torso ligeramente hacia la mano portadora).
2. **Brazos de manga corta con fuerte escorzo 2D en `mesh2`:** en ángulos con codo apuntando hacia/desde cámara (`actions-views-matrix.png`, celda `Detrás 180°` de Doña Yeya y brazo izquierdo de Cris), el brazo desnudo proyectado con `drawOrganicArmV4` todavía se lee algo más grueso junto a la abertura de la manga que en vista lateral; resolverlo al 100 % requeriría una malla 3D ponderada para el propio brazo desnudo.
3. **Objetivo imposible extremo (`gap = -0.002` en 1 cuadro):** en el cruce máximo de la trayectoria imposible posterior (Acto 5), la holgura de cápsula toca `-0.002 px` (sub-píxel imperceptible) al priorizar la continuidad de tasa de giro `dt = 1/24`.
4. **Integración en editor/escenas:** toda la integración en `unified-renderer.js` es **opt-in** mediante `anatomyVersion: 'v1'`, `garmentVersion: 'mesh2'` y `naturalActing: true`; la producción y los episodios existentes permanecen sin activar por defecto hasta aprobación visual de Jabreu.

### 7.6 Actualización de laboratorios interactivos (opt-in)
Para inspeccionar e interactuar directamente con el nuevo **Rig 3D Unificado (Anatomía + Ropa `mesh2` + Tenis articulados + Props 3D + Actuación natural + Cabeza calibrada 360°)** sin alterar producción ni los modos V3/V4 previos:
- **`character-lab.html` + `src/character-lab.js`:** modos `Comparar V3 vs Rig 3D` y `Solo Rig 3D Unificado` (preservando `V3 vs V4`, `V4`, `V3`), presets reales del elenco Cap. 3 (`Joan`, `Alex`, `Lía`, `Doña Yeya`) junto a los de V3, poses `Agachado` y `Apuntar`, selector de **Prop 3D** (`phone`, `glass`, `plate`), toggles de `Límites anatómicos + Mesh2 + Tenis` y `Actuación natural`, retrato 360° en vivo y telemetría de suela/malla (`Suela Δ 0.00 px · 614v/1104t · 0 col`). Evidencia visual: `demos/animation-lab/antigravity-visual/anatomy-v2/verify-character-lab.png`.
- **`spatial-2d-rig-lab.html` + `src/animation-lab/rig3d/demo.js`:** nuevos ensayos (`walk`, `sneaker` close-up con tobillera y ojales pegados al empeine, `sit`, `crouch`, `sidestep`, `toast`, `phone`, `plate`, `gesture`, `impossible`), toggles opt-in de anatomía/ropa/actuación y telemetría en vivo (`Suela Δ`, `Malla v/t`, `col`, `minR`). Evidencia visual: `demos/animation-lab/antigravity-visual/anatomy-v2/verify-spatial-rig-lab.png`.
- **`lab.html`:** checkbox opt-in `Opt-In Rig 3D Unificado` (desactivado por defecto) que inyecta `metadata.m2UnifiedRig` (`anatomyVersion: 'v1'`, `garmentVersion: 'mesh2'`, `naturalActing: true`) sobre el escenario WebGL en vivo. Evidencia visual: `demos/animation-lab/antigravity-visual/anatomy-v2/verify-lab-scenes.png`.
- **Navegación cruzada sincronizada** entre `character-lab.html`, `spatial-2d-rig-lab.html`, `hand-rig-lab.html`, `lab.html`, `animation-lab.html`, `acting-review.html` y `performance-comparator.html`.
- **Verificación en navegador headless (6/6 páginas, `0` `pageErrors`)** y suite completa **85/85 aprobadas** (`1` skip esperado en sandbox por archivo en `Downloads`; `0` fallos).

---

## 8. Fase 1 de Migración — Sitcom, Episodios, Vestuario y Calzado (Opt-In)

### 8.1 Alcance migrado (activado bajo `anatomyVersion: 'v1'` + `garmentVersion: 'mesh2'`)
1. **18 acciones sitcom/episodios + 4 refinamientos** (`src/performance-engine/config.js`, `src/animation-lab/rig3d/performance-channels.js`, `src/animation-lab/rig3d/unified-renderer.js`):
   - *Celular y mesa:* `phone`, `readPhone`, `typePhone` (agarre 3D + tecleo a 2 manos con `propPhone` automático), `drink` (sorbo sincronizado en mano derecha portadora de `propGlass`), `eat` (ritmo de bocado y masticación), `serveFood` (plato nivelado automático), `openDrawer`.
   - *Comedia y reacción:* `laugh`, `bellyLaugh`, `celebrate`, `facepalm` (palma abierta proyectada delante del rostro con holgura paramétrica `headR`), `panic`, `clap`, `slowClap` (palmas encontradas sin interpenetración), `whisper`, `interrupt`, `dramaticGasp`.
   - *Interacción:* `hug` (brazos abiertos envolventes + inclinación lateral de cabeza para evitar colisión frontal).
   - *Refinamientos:* `carry`, `doubleTake`, `eyebrowRaise` (asimetría de cejas), `standUp` (empuje progresivo al incorporarse).
   - Total migrado en `m2-unified-rig-v1`: **41 / 74 acciones** (conservando `unsupportedUnifiedReason` estricto cuando `config = null`).
2. **Calzado articulado 3D** (`src/animation-lab/rig3d/body-rig.js`):
   - `sneakers`, **`boots`** (caña alta articulada siguiendo `shinAxis`), **`formal`** (perfil bajo con brillo de puntera) y **`sandals`** (pie descalzo + doble correa 3D), compartiendo exactamente `soleVertices` (`soleΔ = 0.0000 px`).
3. **Vestuario `mesh2` de episodios** (`src/animation-lab/rig3d/garment-skin.js`, `body-rig.js`, `unified-renderer.js`):
   - Faldón ponderado 3D (`256v / 464t`, `0` colapsos, `minAreaRatio >= 0.45`) para **`doctor`** (bata larga con solapas/bolsillo), **`coat`** y **`trench`** (doble botonadura + cinturón); detalles frontales proyectados para **`hoodie`** (capucha + cordones + bolsillo canguro) y **`jacket`** abierta.
   - Topología de `shorts` de Ciwa intacta (`131v / 224t`, `0` colapsos).
4. **Cobertura de episodios reales (0 % fallback legacy bajo opt-in):**
   - `demos/animation-lab/cap03.json`, `demos/celular-de-ciwa.json` y `demos/memoria-cero-episodio-1/episodio-final.json` pasan **100 %** sin `unsupportedUnifiedReason`.

### 8.2 Evidencia visual y pruebas (Fase 1)
- Hoja de las 18 acciones: `demos/animation-lab/antigravity-visual/phase1/phase1-actions-sheet.png`
- Hoja de vestuario `mesh2` + calzado 3D: `demos/animation-lab/antigravity-visual/phase1/phase1-garments-footwear-sheet.png`
- Laboratorios interactivos actualizados: `character-lab.html` (`QUICK_POSES` + enrutamiento Fase 1) y `spatial-2d-rig-lab.html` (`typePhone`, `celebrate`, `facepalm`, `panic`, `hug`, `clap`, `drink`).
- Pruebas reproducibles:
```powershell
node --test tests/antigravity-phase1-migration.test.mjs
node src/animation-lab/rig3d/verify-phase1-migration.mjs
```

---

## 9. Fase 2 de Migración — 6 Arquetipos 3D (114 Props), Headwear/Eyewear, Cola, Accesorios y Silueta (Opt-In)

### 9.1 Alcance migrado (activado bajo `anatomyVersion: 'v1'`)
1. **Todos los 114 props de producción (`src/animation-lab/rig3d/prop-archetypes.js`, `body-rig.js`, `unified-renderer.js`):**
   - Preserva intactos los sólidos dedicados de `glass`, `phone` y `plate`, y clasifica los otros 110 props en **6 arquetipos cinemáticos 3D** (`cylinder`, `flat`, `handle`, `pinch`, `twoHand`, `carry`) con anclaje de mano 3D y ordenamiento por profundidad (`hand_back` / `propGeneric` / `hand_front`).
   - Acción **`playGuitar`** migrada con agarre a 2 manos (`guitar` en arquetipo `twoHand`, mano izquierda en mástil y derecha rasgueando). Total acciones migradas: **42 / 74**.
2. **Headwear y Eyewear 3D en 360° (`src/animation-lab/rig3d/head-v3-morphed.js`):**
   - `eyewear`: `glasses`, `sunglasses`, `round` con escorzo perspectivo, puente y patilla anclada hacia la oreja visible (`0°..102°`).
   - `headwear`: `cap` (copa + visera 3D que desaparece en espalda mostrando la correa), `horns` (cuernos 3D de El Diablo con separación por yaw), `headband`, `beret`, `bandana` (con nudo trasero), `headset`, `bow` y `propeller`.
3. **Cola y accesorios corporales ordenados en Z (`src/animation-lab/rig3d/body-rig.js`):**
   - `tail` (`devil` y colas paramétricas) anclada a la pelvis en `-Z`, ordenada automáticamente detrás en frente y por delante en vistas traseras/perfil.
   - `backpack` ordenada por profundidad real (detrás del torso con tirantes al frente; completa sobre la espalda en vistas traseras), `scarf` (360°), `tie`, `bowtie`, `chain` y `watch` anclado a la muñeca anatómica izquierda.
4. **Modo `silhouetteOnly` unificado (`body-rig.js`, `unified-renderer.js`, `src/character-lab.js`):**
   - Composición monocroma `source-in` fiel al rig 3D (incluyendo cuernos, cola, gorra, ropa y props), disponible en `character-lab.html` tanto en `Comparar V3 vs Rig 3D` como en `Solo Rig 3D Unificado` (y selector `#pProp` poblado con los 114 props).

### 9.2 Evidencia visual y pruebas (Fase 2)
- Hoja de 12 props en los 6 arquetipos 3D: `demos/animation-lab/antigravity-visual/phase2/phase2-props-archetypes-sheet.png`
- Hoja de headwear/eyewear/cola/accesorios/silueta (0°/88°/160°): `demos/animation-lab/antigravity-visual/phase2/phase2-headwear-eyewear-accessories-sheet.png`
- Suite completa: **92/92 aprobadas** (`1` skip esperado en sandbox por archivo en `Downloads`, `0` fallos) + **6/6 laboratorios** sin errores en navegador headless.
```powershell
node --test tests/antigravity-phase2-migration.test.mjs
node src/animation-lab/rig3d/verify-phase2-migration.mjs
```

---

## 10. Fase 3 de Migración — Locomoción Especial, Posturas de Piso y Vehículos Moto/Auto (Opt-In)

### 10.1 Alcance migrado (activado bajo `anatomyVersion: 'v1'`)
1. **15 acciones nuevas de locomoción, suelo, expresividad y vehículos** (`src/animation-lab/rig3d/body-rig.js`, `performance-channels.js`, `unified-renderer.js`, `src/performance-engine/config.js`):
   - *Locomoción especial:* `limp` (cojera asimétrica con caída lateral de cadera), `sneak` / `sneakLeft` (sigilo agachado), `jump` (4 fases: anticipación → despegue → arco aéreo `airborne: true` → aterrizaje amortiguado).
   - *Posturas de piso con raíz horizontal (`bodyPitch` / `bodyRoll` en `solveBodyRig3D`):* `kneel` (rodilla trasera en piso + pie delantero plano), `lie` (acostado horizontal centrado en el lienzo), `fall` y `faint` (colapso progresivo con cabeza/ropa/zapatos coherentes).
   - *Expresividad y trabajo:* `dance`, `bow` (reverencia con bisagra lumbar/torácica), `stretch`, `salute`, `work` (tecleo con pose `type`) y `flex`.
   - *Vehículos (`ride` + `vehicleId` aceptados bajo `anatomyVersion: 'v1'`):*
     - **Moto (`motorcycle`):** piernas separadas a ambos lados del sillín/tanque (`kneeFlare = 0.62`), pies sobre estribos y ambas manos en manillar (`HAND_POSES.handlebar`).
     - **Auto (`car`):** postura sentada con piernas hacia pedales y ambas manos sobre volante 3D.
   - Total de acciones migradas: **57 / 74** (quedan únicamente las 17 acciones de combate anime para Fase 5).
2. **Laboratorios interactivos actualizados:** `character-lab.js`, `spatial-2d-rig-lab.html` y `src/animation-lab/rig3d/demo.js` (presets `jump`, `kneel`, `dance`, `lie`, `rideMoto`, `rideCar`).

### 10.2 Evidencia visual y pruebas (Fase 3)
- Hoja de 16 paneles (todas las acciones + moto ¾/frente + auto ¾): `demos/animation-lab/antigravity-visual/phase3/phase3-locomotion-vehicles-sheet.png` (`col=0`, `armErr=0.000`).
- Pruebas reproducibles:
```powershell
node --test tests/antigravity-phase3-migration.test.mjs
node src/animation-lab/rig3d/verify-phase3-migration.mjs
```

---

## 11. Fase 4 de Migración — Vestuario Completo `mesh2` (31 Tops + 5 Bottoms + Capas 3D) y Eventos de Mundo (Opt-In)

### 11.1 Alcance migrado (activado bajo `garmentVersion: 'mesh2'` + `anatomyVersion: 'v1'`)
1. **31 / 31 tops y 5 / 5 bottoms en `garment-skin.js` (`mesh2`) + `body-rig.js` + `unified-renderer.js`:**
   - **Faldas ponderadas (`skirt`, `longSkirt`):** malla A-line continua ponderada en `{ pelvis, thigh, shin }` con rotación correctiva de cuaterniones (`0` colapsos, `minAreaRatio >= 0.12` en pie, sentado y agachado) sobre piernas desnudas + calzado articulado.
   - **Vestidos y túnicas (`dress`, `gown`, `cloak`)** con extensión de falda ponderada continua.
   - **Sin mangas y top corto (`tank`, `vest`, `crop`):** topología sin tubos de manga o cintura elevada con brazos/cintura limpios.
   - **Capas 3D ordenadas por profundidad (`superhero`, `cloak`, `gothic`):** detrás del torso en frente/¾ y completamente sobre la espalda en vistas traseras (`160°`).
   - **Detalles frontales característicos** para `suit`, `tuxedo`, `school`, `uniform`, `tactical`, `armor`, `gi`, `overalls`, `pajamas`, `leather`, `cardigan`, `vest`, `gothic`, `superhero` y `tattered`.
2. **Transferencias genéricas y eventos de mundo (`unified-renderer.js`):**
   - `handover` no gestionado y `worldInteraction` (`give`, `pickup`, `drop`, `useDoor`, `open`, `close`, `store`, `retrieve`, `switchHand`) aceptados bajo `anatomyVersion: 'v1'` con cualquiera de los 114 props (manteniendo estricto `config = null`).

### 11.2 Evidencia visual y pruebas (Fase 4)
- Hoja visual (16 paneles: faldas, vestidos, trajes, capas 3D 35°/160°, `armor`, `gi`, `overalls`, `tank`, `tactical`, `gothic` y eventos): `demos/animation-lab/antigravity-visual/phase4/phase4-wardrobe-events-sheet.png` (`col=0` en todos).
- Pruebas reproducibles:
```powershell
node --test tests/antigravity-phase4-migration.test.mjs
node src/animation-lab/rig3d/verify-phase4-migration.mjs
```

---

## 12. Fase 5 de Migración — Combate Anime, Auditoría de 34 Expresiones y 100 % Paridad Opt-In

### 12.1 Alcance migrado (activado bajo `anatomyVersion: 'v1'` + `garmentVersion: 'mesh2'`)
1. **Las últimas 17 acciones de acción y combate anime** (`src/performance-engine/config.js`, `src/animation-lab/rig3d/performance-channels.js`, `src/animation-lab/rig3d/unified-renderer.js`):
   - *Ataque:* `punch`, `combo` (3 golpes alternados), `kick` (patada alta con pierna de apoyo plantada a `0 px`), `uppercut`, `shove`.
   - *Defensa e impacto:* `dodge`, `block`, `parry`, `hitReact`, `knockback` (vuelo horizontal `airborne: true`), `takeCover`.
   - *Armas, forcejeo y especiales anime:* `aim`, `shoot` (auto-adjunta `gun` orientado en dirección de la mirada con retroceso de muñeca/hombro), `grapple`, `clash`, `dash` (flash-step inclinado hacia adelante), `powerUp` (postura ancha con vibración y grito).
2. **Paridad 100 % Opt-In alcanzada y verificada en todo el corpus de `demos/`:**
   - **74 / 74** acciones · **114 / 114** props (6 arquetipos 3D + sólidos dedicados) · **31 / 31** tops `mesh2` · **5 / 5** bottoms (`pants`, `joggers`, `shorts`, `skirt`, `longSkirt`) · **4 / 4** calzados articulados (`sneakers`, `boots`, `formal`, `sandals`) · **34 / 34** expresiones faciales · headwear/eyewear/cola/accesorios 3D · vehículos moto/auto · transferencias genéricas y eventos · `silhouetteOnly`.
   - **0 % fallback legacy** verificado en todos los JSON de episodios y demos bajo opt-in (conservando el comportamiento estricto original cuando `config = null` y manteniendo producción intacta hasta aprobación de Jabreu).

### 12.2 Evidencia visual y pruebas (Fase 5)
- Hoja de las 17 acciones de combate + tarjeta resumen: `demos/animation-lab/antigravity-visual/phase5/phase5-combat-anime-sheet.png` (`col=0`, `armErr=0.000`).
- Hoja de auditoría de las 16 expresiones extremas / comedia / anime: `demos/animation-lab/antigravity-visual/phase5/phase5-expressions-sheet.png`.
- Pruebas reproducibles:
```powershell
node --test tests/antigravity-phase5-migration.test.mjs
node src/animation-lab/rig3d/verify-phase5-migration.mjs
```
