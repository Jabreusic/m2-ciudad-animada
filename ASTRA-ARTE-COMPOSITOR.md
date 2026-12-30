# Arte y composición · Sprint 02

Abre el editor por HTTP en Chrome o Edge y carga [la escena de ejemplo](demos/astra-sprint02/escena.json). En formato horizontal, ve al segundo 1 y abre **Arte y composición** bajo el reproductor. En el segundo 8.5 la segunda toma muestra el interior con cinco segundos de desfase.

## Edición

- Pulsa **+ Arte**, selecciona destino, colección e imagen y confirma con **Crear capa**. Las cinco colecciones sirven en los tres destinos. La galería carga las 12 miniaturas de la colección abierta.
- Selecciona una barra para editar. Arrástrala para desplazar el intervalo en pasos de 1/24 s o escribe inicio y fin. **Aplicar** confirma el borrador. **Cancelar** vuelve a la versión guardada. Cambiar de capa descarta el borrador. Guarda el proyecto con **Guardar JSON**.
- La regla mueve el cursor. Para animar texto o efecto, mueve el cursor y pulsa **+ En cursor**. El tiempo de cada clave se mide desde el inicio del clip. Los campos vacíos no animan esa propiedad. Las claves deben quedar ordenadas y dentro de la duración. Los rombos indican claves guardadas.
- Los textos de pared y suelo necesitan zona o mundo, posición en metros y ancho. Admiten escala y opacidad animadas. El contador sustituye `{value}`. Los efectos animan intensidad. La segunda toma usa el tiempo del cursor más el desfase. La división debe quedar dentro del proyecto sin solaparse con otra. Conserva el audio de la toma principal.

## Contrato y carga

El compositor mantiene `metadata.m2Compositor` v1 y su validador. El arte es una lista opcional independiente, `metadata.m2Art`, con hasta 120 capas. Cada capa tiene identificador único, un `asset` del [catálogo](assets/decals/catalogo.json), inicio inclusivo y fin exclusivo en segundos. Ejemplo para un proyecto de 10 segundos con dos actores.

```json
{
  "m2Art": [
    {"id":"tee","mode":"shirt","asset":"estrella-con-audifonos","actor":0,"start":0,"end":10,"width":0.58},
    {"id":"duda","mode":"expression","asset":"interrogacion-duda","actor":1,"start":0,"end":5,"width":0.52,"x":0.51,"y":-0.06},
    {"id":"pared","mode":"wall","asset":"ritmo","position":[-2.5,1.82,-2.5],"scope":{"zone":11},"width":1.1,"start":0,"end":5}
  ]
}
```

| Destino | Unidades y límites |
| --- | --- |
| shirt | Índice de actor desde cero. Ancho, X e Y en fracciones de altura de la prenda. Ancho máximo 1. Se aplica al frente de la prenda superior Cartoon9. |
| expression | Índice desde cero. Ancho y desplazamientos en metros a escala del actor. Sigue la cabeza del rig y usa una altura aproximada por pose si falta la articulación. |
| wall | Plano cuadrado. Posición XYZ y ancho en metros, euler XYZ opcional en grados. El filtro scope admite zone o world y space opcional. La colocación es manual. |

Los PNG RGBA de 384 px se cargan por identificador y se reutilizan durante la sesión. Las coordenadas del catálogo original corresponden a las láminas fuente de 1024 px por celda. El editor solo usa los archivos individuales. En automatizaciones usa `await M2.setProject(p)` antes de `M2.renderAt(t)`. Si creas el motor directamente, llama primero a `await prepareArt(p)` de src/art.js. El editor espera la decodificación antes de exportar PNG o MP4.

## Integración de Jonah

La lógica de estampado está en src/art.js. El helper interpola coordenadas de reposo en los triángulos deformados. Solo mezcla píxeles del torso frontal que coinciden con el búfer de profundidad. El muestreo de la prenda usa 192 px. La llamada ocurre antes de la iluminación, en CPU y GPU. No hay cambios en body-rig ni continuity.

El commit 5a07c9e contiene las tres líneas del enganche en cartoon9-garment.js. Si se integra la rama completa, ya está aplicado. Si se toma el módulo sin ese commit, desde la raíz con src/art.js presente ejecutar `git apply --check astra-cartoon9.patch` y después `git apply astra-cartoon9.patch`. No aplicar dos veces.

## Reproducción

Usar Node 25, Chrome con WebGL2 y WebCodecs. Para la prueba de interfaz hace falta Playwright resoluble por Node, por ejemplo mediante NODE_PATH al directorio node_modules que lo contiene.

```powershell
node --test --test-concurrency=1 tests/astra-art.test.mjs tests/compositor.test.mjs tests/cartoon9-raster.test.mjs tests/cartoon9-garment-gpu.test.mjs tests/cartoon9-gpu-export.test.mjs
node tests/astra-browser.mjs
```

La segunda prueba levanta un servidor efímero en 127.0.0.1, abre Chrome sin interfaz, comprueba la carga diferida, edita las cuatro pistas, verifica el arrastre y la eliminación, y comprueba que el navegador abre un MP4 de tres fotogramas de 480 × 270 a 24 fps. Regenera las capturas de [arte](demos/astra-sprint02/arte.png), [texto y claves](demos/astra-sprint02/compositor.png) y [división](demos/astra-sprint02/division.png). La prueba es corta y sin audio. No mide el rendimiento de un episodio completo.
