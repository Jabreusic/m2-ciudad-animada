# Banco de efectos sonoros M2 — integrado localmente

424 archivos (405 Kenney, 19 grabaciones individuales Freesound), 17,4 MB. Sin música ni dependencia de CDN. CC0 por archivo: las licencias originales, enlaces y SHA-256 constan en assets/sfx-library/manifest.json. No se redistribuye ESC-50 como colección (BY-NC); solo sus 19 grabaciones expresamente CC0.

## Uso
- En la escena, abrir Clima, estilo, texto y sonido (VFX/SFX).
- Buscar un sonido, elegir un preset o una muestra exacta, probar ▶, ajustar volumen SFX y ambiente por separado.
- Para escuchar todos los archivos: assets/sfx-library/index.html.
- Los sonidos y ambientes se precargan antes de reproducir; al pausar, detener o cambiar escena se cancelan. Los presets antiguos conservan fallback sintético cuando existe.
- La mezcla de voces/efectos/ambiente aparece en WAV, MP4 completo y exportación de escena recortada. Ganancia 0–1,5 por pista y escena; protección offline contra saturación por suma.
- Para guiones, utilizar sfx y ambience, más sfxGain y ambienceGain. Ejemplo: "sfx":"sample:field/dog", "ambience":"rain", "sfxGain":0.7, "ambienceGain":0.5. IDs exactos: prefijo sample: + ID del manifiesto.
- Pendiente de futuras ampliaciones: grabación larga de ciudad/interior y latido/drone originales. Los actuales city, indoor, tension, heartbeat y dramatic conservan sintetizador.

## Pruebas
- Chrome: decodificó los 424 archivos, 462 opciones SFX (incluye silencios, presets y fallbacks), 11 ambientes (incluye silencio y fallbacks).
- El buscador conservó la selección; reproducción inicial creó 3 nodos y Detener canceló los 3.
- Render de mezcla de 5 segundos: pico -15,25 dBFS, RMS -41,43 dBFS; con ambas ganancias en cero, salida cero exacta.
- WAV estéreo de 960044 bytes, MP4 de prueba 240×426 / 24 fps y pista AAC presente.
- capabilities.json coincide con el esquema dinámico; importación y normalización conservaron ID exacto y volúmenes.
- Demo: demos/audio-cc0-demo.json (15 segundos).
- La biblioteca se distribuye con el motor. Las historias privadas no forman parte de esta versión.
