# M2 Cinematic Compositor v1

Sistema de motion graphics integrado en el render M2. Compatible con el proyecto JSON 3.0 y los proyectos anteriores sin cambiar sus escenas. No es todavía un editor visual equivalente a After Effects.

## Autoría por JSON

Usa `metadata.m2Compositor` (version 1). Todas las pistas tienen id único, start/end en segundos absolutos del proyecto. El motor evalúa efectos por tiempo, no por número de veces que se muestra un fotograma. Los textos de pantalla se componen al final del render, con las transiciones de cámara por debajo; sus propias entradas y salidas son independientes.

### Textos de pantalla

```json
{"id":"cifra","mode":"screen","start":2,"end":4.8,"text":"{value}M+ VISTAS","animation":"countUp","from":0,"to":73,"intro":1.4,"outro":0.4,"x":0.5,"y":0.23,"size":90,"color":"#ffb039","stroke":"#10131a"}
```

- `x/y`: posición normalizada 0..1. `size`: px relativos a 1080 del lado menor. `maxWidth`: fracción del ancho. La posición pedida es el ancla creativa, no un permiso para recortar el rótulo.
- `role` opcional: `free` (retrocompatible), `title`, `lowerThird` (rótulo inferior compacto con acento) o `caption`. Proporciona tamaño, posición, alineación y jerarquía predeterminados. Título se mantiene en la zona alta (máximo 3 líneas), rótulo y leyenda en la zona baja (rótulo máximo 2 líneas), para dejar el centro de actuación libre; `free` conserva anclaje creativo sin zona semántica. `off` permite cualquier posición intencional.
- `align`: left/center/right. `accent`: color #RRGGBB para el acento del rótulo inferior.
- `safeArea`: `auto` por defecto (horizontal 5.5% en cuatro lados; vertical 6.5% izquierda, 11% derecha, 7.5% superior y 13% inferior), `frame` (3.5% de margen) o `off` (coordenadas libres, sin evitar otras capas, úsalo solo si es intencional). Las dos primeras reservan espacio para subtítulos y otras capas, PiP y bandas de cine (efecto letterbox y filtro de escena cinema). En textos extremos ajustan tipografía para no recortarla. Si el cuadro está saturado, consulta el reporte del render; no es un detector automático de manos/rostros.
- El panel Arte y composición permite mostrar/ocultar una guía de seguridad únicamente en la interfaz. No se imprime en PNG/MP4.
- `font`: Arial, Montserrat, Impact, Georgia, monospace o sans-serif. Color, stroke, background y shadow usan hex #RRGGBB.
- `animation`: none, fade, slideUp, slideLeft, pop, typewriter, wipe, countUp. El conteo usa el marcador {value}. `intro/outro`: tiempo de entrada y salida. Entrada, salida y keyframes con easing de quinto grado de velocidad continua; las líneas y caja del typewriter/pop se reservan desde el inicio para que el texto no salte al revelar. Los títulos de escena y subtítulos primarios salen una sola vez sobre las divisiones; los subtítulos automáticos son trazos legibles sin grandes placas opacas, con el mismo contenido y tiempos del diálogo.
- `keyframes`: at relativo al inicio, estrictamente ascendente. Propiedades animables: x, y, opacity, scale, rotation (grados) y blur.

### Texto físicamente integrado en el escenario

```json
{"id":"pared","mode":"wall","start":0,"end":5,"text":"M2 STUDIO","position":[3.2,2.9,-4.17],"width":3.7,"scope":{"zone":11,"space":"inside"},"color":"#ffe096","stroke":"#24171c","size":150,"animation":"none"}
```

- mode wall o floor. position [x,y,z] y width en unidades del mundo, euler opcional [x,y,z] en grados.
- floor tiene pitch -90° por defecto. En wall viene orientado al +Z; usa euler para paredes laterales. Coloca el texto ligeramente por delante del muro o por encima del suelo para evitar que se oculte.
- scope exige zona o world; opcional space. Usa la misma zona/space en tomas sucesivas para que la placa quede donde fue puesta, respondiendo a perspectiva y oclusión de la geometría.
- Recursos de textura reutilizados hasta que cambia el texto/estilo o se retira el id. Animación espacial v1: fade, pop, none y keyframes de scale/opacity.
- No es un decal proyectado que busca automáticamente paredes; las coordenadas de anclaje deben ser válidas para el decorado. No promete iluminación físicamente real en las placas.

### Efectos cinematográficos temporizados

```json
{"id":"blurlocal","kind":"blur","mode":"radial","start":4.65,"end":5.5,"intro":0.3,"outro":0.4,"intensity":0.7}
```

kind: blur (soft/motion/radial/depth), flash, vignette, glow, letterbox.
Keyframes de intensity. Compatible con las transiciones, clima, filtros y efectos ya presentes en cada cue. Desenfoque dramático de profundidad existente es máscara de bordes, no profundidad óptica real calculada por distancia.

### Divisiones de pantalla

```json
{"id":"dos","start":7,"end":10,"offset":-5,"layout":"horizontal","fit":"cover"}
```

La escena primaria se renderiza al tiempo actual y la segunda se muestrea al tiempo actual + offset. Las dos fuentes deben estar dentro de la duración del proyecto. layout: horizontal (arriba/abajo), vertical (izquierda/derecha), pip (ventana). fit: cover (recorte) o contain (sin recorte). V1 utiliza dos tiempos de la misma línea narrativa, no dos proyectos independientes ni mezcla automática del audio secundario. Es un corte de montaje; los textos y efectos globales se componen después. Consume aproximadamente dos renders de escena solo mientras la división está activa.

## Pruebas
demos/compositor-m2.json: montaje silencioso de 10 segundos, texto en muro/suelo con cambio de perspectiva, entrada tipográfica, contador, desenfoque y pantalla dividida. Importar en editor normal o renderizar por el flujo usual.

```
node --test tests/compositor.test.mjs tests/project-preflight.test.mjs
node validate-project.mjs demos/compositor-m2.json --strict --json
```

Pendiente: máscaras de tracking por actor para evitar rostros/manos específicos, edición más avanzada de curvas, verdaderos pases de profundidad, cámaras independientes sin ocupar la línea temporal de origen y mezcla secundaria.
