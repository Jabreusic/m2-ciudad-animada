# M2 Cartoon Performance Engine (Módulo Experimental Independiente)

Módulo experimental **aislado** dentro de M2 Ciudad Animada diseñado para eliminar la apariencia rígida de marioneta mediante cinemática jerárquica deformable, apoyo físico de pies, IK analítica de manos, curvas de actuación con anticipación/pausas/recuperación, desfase entre partes del cuerpo, transiciones continuas de vista 2.5D y deformación orgánica secundaria de ropa/cabello.

> **Estado:** Experimental independiente. **No** modifica los motores de producción V3/V4 (`src/characters.js`, `src/character-limbs-v4.js`, `src/engine.js`) ni los proyectos previos ni los diseños aprobados. No se integra al motor principal hasta la aprobación de Jabreu.

---

## Arquitectura del módulo (`src/performance-engine/`)

| Archivo | Responsabilidad |
| --- | --- |
| `config.js` | Modo experimental explícito (`experimental.cartoonPerformance.enabled = true`) sin mutar ni activar sobre proyectos heredados V1/V2/V3/V4; mapeo compatible de acciones JSON existentes (`sit`, `standUp`, `idle`, `talk`, `shock`, `doubleTake`, `eyebrowRaise`, `shrug`, etc.). |
| `curves.js` | Curvas de actuación deterministas: anticipación, aceleración asimétrica, pausa viva (*moving hold*), *overshoot* y recuperación amortiguada (`actingProgress`), splines cúbicas monótonas Fritsch-Carlson (`evalMonotoneSpline`) y desfase temporal jerárquico (`computeOverlapTimes`). |
| `foot-lock.js` | Apoyo y anclaje de pies al plano del suelo (`groundY`), pivote talón-planta-punta (*foot roll*), polígono de soporte y transferencia del centro de masa (CoM) sin deslizamiento ni despegue involuntario. |
| `skeleton.js` | Rig jerárquico deformable (`root → pelvis → spineLower → spineUpper → neck → head`, clavículas con protraction/follow automático, piernas y brazos) con solucionador analítico Soft-IK de 2 huesos (`solveTwoBoneIK`) sin chasquidos en extensión máxima. |
| `deform.js` | Deformación continua del torso por estaciones de columna (*skinning* ponderado a lo largo de la curva lumbar-torácica), transición continua de anchuras/abdomen entre frente y perfil sin saltos, y física secundaria determinista por ventana retrospectiva a 60 Hz (`solveSoftSecondary`) para cabello, dobladillo/cordones de ropa, cadena y peso abdominal. |
| `renderer.js` | Renderizador limpio en estilo cartoon plano fiel a la paleta y proporciones aprobadas de M2 (sin añadir sombreados innecesarios): morfing continuo de cabeza/rostro/orejas/ojos en 2.5D, extremidades orgánicas continuas y pliegues físicos solo donde hay compresión real. |
| `comparator-scene.js` | Escena comparadora A/B/C de 20 segundos (V3 / V4 / Nuevo) con la misma paleta, cámara, diseño, props y tiempos: Japosai se levanta, alcanza el vaso, gira hacia Ciwa, escucha la mentira y reacciona sin hablar. |
| `verify-browser.mjs` | Arneses reales con Chromium headless por CDP (sin Canvas simulado) para renderizar PNGs reales y validar píxeles RGBA. |
| `performance-comparator.html` | Interfaz interactiva independiente para reproducir, hacer scrub cuadro a cuadro, saltar a las 6 fases y activar el overlay de rig/IK/apoyo de pies. |

---

## Referencias MIT estudiadas (algoritmos adaptados sin copiar modelos ni recursos)

- **`denerFernandes/animeStudio` (MIT)**: conceptos algorítmicos de curvas de actuación con anticipación y *moving holds* (`acting.ts`), anclaje de pies al suelo para evitar patinaje (`footLock.ts`), deformación orgánica de siluetas (`deform.ts`) y dinámica secundaria suave (`soft.ts`).
- **`UXCentury/open-bone` (MIT)**: conceptos algorítmicos de jerarquía ósea 2D, *skinning* ponderado, IK analítica de 2 huesos con control de doblez y restricciones físicas secundarias (`skeleton.ts`, `weights.ts`, `ik.ts`, `physics.ts`).
- **`scorpile/CartoonAI`**: verificado en búsqueda web; dicho repositorio no existe actualmente bajo esa ruta en GitHub, por lo que no se utilizó ningún código ni recurso de esa fuente.

No se incluyó ni copió ningún modelo, gráfico, audio ni recurso de terceros; toda la implementación es código nuevo compatible con el rig y proporciones de M2 Ciudad Animada.

---

## Configuración experimental explícita

Los proyectos existentes siguen usando V3/V4 sin ningún cambio. Para activar el motor experimental en un proyecto o prueba nueva:

```js
import { withExperimentalPerformance, resolvePerformanceConfig } from './src/performance-engine/index.js';

const expProject = withExperimentalPerformance(baseProject, {
  enabled: true
});
// Equivalente en JSON explícito:
// { "experimental": { "cartoonPerformance": { "enabled": true, "engineId": "m2-cartoon-performance" } } }
```

Si `experimental.cartoonPerformance.enabled` no es explícitamente `true`, `resolvePerformanceConfig()` devuelve `enabled: false`.

---

## Cómo abrir el comparador y ejecutar pruebas reales

1. **Comparador visual interactivo A/B/C (20s):** abrir `performance-comparator.html` mediante el servidor local del proyecto (`Abrir-Editor.cmd` o cualquier servidor HTTP local apuntando a la raíz del workspace).
2. **Pruebas deterministas de algoritmos y compatibilidad:**
   ```powershell
   node --test tests/performance-engine.test.mjs
   ```
3. **Pruebas reales en Chromium Canvas2D (sin Canvas simulado):**
   ```powershell
   node --test tests/performance-engine-browser.test.mjs
   ```
4. **Regresión del código V3/V4 intacto:**
   ```powershell
   node --test tests/character-v3.test.mjs tests/character-v4-limbs.test.mjs
   ```

---

## Límites actuales documentados

1. **Cobertura de vestuario y peinados en el renderizador experimental:** `renderer.js` implementa con fidelidad total los perfiles y vestuarios de la demostración (`Japosai`: camiseta con emblema, cadena dorada, joggers, tenis, fade con rizos y barba vanDyke; `Ciwa`: hoodie con cordones/rayo, shorts, tenis, reloj, aro y dreadlocks) más un fallback limpio para estilos base. Aún no porta los 30+ vestuarios, sombreros ni los 50+ props del catálogo completo de `src/characters.js`.
2. **Rango de giro continuo 2.5D:** el morfing continuo de rostro/torso cubre suavemente todo el hemisferio frontal y 3/4 extendido (`±105°`, suficiente para toda la demo de `-47°` a `+58°` sin ningún salto). Una rotación completa de 360° hacia espalda pura (`120°..180°`) requerirá añadir la transición continua hacia nuca y omóplatos antes de integrarse a producción.
3. **Costo de física secundaria determinista:** `solveSoftSecondary` integra una ventana retrospectiva fija de `0.52s` a `60 Hz` (~31 subpasos por actor por cuadro) para garantizar *scrubbing* 100% determinista sin estado mutable. En 2 actores toma `< 1 ms/cuadro`, pero en multitudes (20+ actores simultáneos) convendrá desactivar `softPhysics` en personajes de fondo o reducir `stepHz` a 30 Hz.
4. **Sin integración en el motor principal (`src/engine.js`):** este módulo permanece deliberadamente desacoplado de la escena Three.js y de `src/characters.js` hasta recibir aprobación de Jabreu sobre la demostración A/B/C.
