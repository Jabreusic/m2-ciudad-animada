# Pulido de escenarios — Sprint 03

## Objetivo

Dos sets que aparecen en el capítulo 1, no escenarios de demostración desconectados: Colmado Laia (interior clásico, zona 0) y hospital (arquetipo `hospital`).

- Hospital: ambientación de consulta, piso de baldosas discreto, rodapié y protección de pared, ventana esmerilada día/noche, señalética médica en español, gabinete con divisiones y tiradores, cama con soporte, ropa de cama, monitor ECG y etiqueta. Los nuevos elementos son de pared o están dentro de la huella de mobiliario existente. No se agregó mobiliario al espacio de actuación.
- Colmado: diferenciación de productos, etiquetas de precio, tapas y cajas, frascos del mostrador, placas de sección y cartel de ofertas, zócalo y protectores de esquina. Se conserva el letrero original, las posiciones de muebles y el piso original. Los letreros se dibujan con la proporción tipográfica correcta.
- Se conserva la geometría de navegación, marcas físicas, poses y cámara. La puerta de consulta es solo decorativa, no debe confundirse con una puerta funcional ni habilitada para tránsito. El monitor es una ilustración narrativa, no una simulación médica.

## Verificación reproducible

```powershell
node tests/scene-polish-browser.mjs
node --test tests/escenografia.test.mjs tests/seat-contact.test.mjs tests/universe-locations.test.mjs tests/chair-arrangement.test.mjs
```

El script A/B utiliza la entrada de usuario index.html y el proyecto de prueba incluido. Lee los dos archivos del escenario en el commit d12921a para la captura anterior vía servidor local. No genera ni publica video, ni modifica el proyecto fuente. Las imágenes y métricas se escriben en evidence/scene-polish.

Opcional: para comparar el capítulo real en la misma revisión, asignar M2_EP01_SOURCE a una copia del JSON normalizado (el guion no está en este commit). M2_SCENE_BASE permite sustituir el baseline; M2_SCENE_EVIDENCE permite cambiar la carpeta de salida.

## Resultados (30 dic 2026, PC local)

- 8/8 tomas reales del capítulo 1 A/B + 8/8 del fixture integrado: posiciones, cámara y sólidos idénticos; sin errores del navegador. Bloqueos/solapamiento 0 donde aplica cámara sitcom.
- Colmado: +2–3 draw calls y +2.886 triángulos como máximo. Hospital: +4–9 draw calls y +1.222 triángulos como máximo. Son muestras reales de render a 640×360; no constituyen una promesa de FPS ni tiempo total de exportación.
- 19/19 regresiones aprobadas: recorridos (50 marcas, 920 rutas), silla fija y movible, contacto de palmas arrastrando silla, recogida de vaso, registradora, gaveta, exterior y catalogación. Se revisaron visualmente las hojas A/B del capítulo.
- La toma p10 del capítulo original utiliza establishing y queda distante. La escenografía gana profundidad, pero no se alteró la cámara original. Se recomienda evaluar sitcomMaster en una revisión posterior del guion. No se modificaron otros escenarios, la animación de personajes ni el remaster detenido.
