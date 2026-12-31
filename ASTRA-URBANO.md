# Piloto de vestuario urbano · Cartoon9

Base local `5b3637c`. El conjunto se activa por personaje en el editor de escenas. No modifica la ficha guardada, el esqueleto ni los rasgos del elenco. La entrada es **Arte y composición → Vestuario · Chaqueta urbana**. Selecciona un personaje, ajusta los colores y la holgura y pulsa **Vestir personaje**. **Restaurar ropa** elimina la configuración del conjunto. El botón **Guardar JSON** conserva los parámetros.

## Revisión visual

Abre [piloto.json](demos/urban/piloto.json) desde el editor en formato horizontal. La primera mitad incluye reposo, brazos elevados, caminata, postura sentada y flexión. La segunda recorre frente, tres cuartos, perfil, tres cuartos trasero y espalda. La escena aísla la postura sentada sin silla. Los giros de la escena usan las direcciones de historia, con ángulos aproximados de 45° y 135°. La prueba aislada usa los ángulos exactos.

- [Cuerpo completo](demos/urban/cuerpo.png) y [ampliación](demos/urban/detalle.png) usan la textura real del actor en el segundo 0,55 antes y después de pulsar el botón. Mantienen cámara, gesto, accesorios y estampado. Solo se recortó el lienzo transparente del actor y se añadió fondo y rotulación comparativa.
- [Editor](demos/urban/editor.png) y [poses del renderizador](demos/urban/poses.png).
- [MP4 exportado](demos/urban/movimiento.mp4) y [20 muestras del MP4](demos/urban/secuencia.png), con recorte central cada medio segundo desde 0,25 s.
- [Mediciones por cuadro](demos/urban/motion.json).

## Configuración en metadata

```json
{
  "m2Urban": {
    "0": {
      "cut": "open", "room": 1,
      "jacket": "#137e87", "tee": "#fff1ce", "denim": "#38557d",
      "trim": "#ffad39", "rib": "#20324d"
    }
  },
  "m2Art": [
    {"id":"pecho","mode":"shirt","asset":"estrella-con-audifonos","actor":0,"width":0.31,"y":-0.03,"start":0,"end":10}
  ]
}
```

| Parámetro | Interpretación |
| --- | --- |
| Clave 0 | Índice del actor desde cero. Al reordenar el reparto, revisa los índices de las dos listas. |
| cut | Solo open activa este piloto. Selecciona la prenda superior, pantalón y tenis del render Cartoon9 mientras esté activo. |
| room | 0,60 a 1,40. Multiplica la separación radial del tejido y el volumen de la manga. Predeterminado 1. |
| jacket, tee, denim | Color de chaqueta, camiseta y jeans en formato hexadecimal de seis dígitos. |
| trim, rib | Franja y remates. Los tenis reutilizan la paleta. El ejemplo muestra todos los colores predeterminados. |
| m2Art | Opcional. Elige cualquier imagen del catálogo en **+ Arte → Estampado**. Ancho y desplazamientos relativos al alto de prenda. Empieza con 0,31 para respetar la abertura. Una imagen mayor queda oculta parcialmente por los paneles. |

## Geometría e integración

`src/urban.js` recibe una copia visual mediante urbanSpec. La anatomía y el ajuste de manos siguen en el rig existente. Después de corregir la malla Mesh2, urbanShell trabaja sobre una copia de los vértices en pose. Conserva la sisa soldada, abre el frente, añade el interior visible de la camiseta, los retornos de cremallera y un cuello elevado. Hay 274 vértices y 480 triángulos en el conjunto superior. La separación de las mangas y el vuelo del bajo dependen de la postura. Si falla la comprobación de topología o área se conserva la prenda base.

La cremallera, bolsillos, costuras, paneles de los tenis y sombras son detalles de material evaluados sobre triángulos visibles. Las coordenadas de superficie se interpolan por píxel. Las líneas de flexión varían con los ángulos de codo y rodilla, la elevación del hombro y la flexión local de cadera. El estampado se muestrea sobre la camiseta interior con el mismo z-buffer. La profundidad del rig oculta las superficies posteriores. El pase de material usa CPU incluso cuando WebGL2 resuelve la profundidad. Se conserva la geometría original de la suela.

El [parche para Jonah](astra-urban-renderer.patch) contiene únicamente los enlaces de engine.js, characters.js, garment-skin.js y cartoon9-garment.js respecto a 5b3637c. Requiere el módulo y el selector de src/mixer.js. Está incluido en la rama de Astra. Para una integración selectiva comprobar primero `git apply --check astra-urban-renderer.patch`. No duplicar los enganches. Si cambian los anillos Mesh2, revisar el adaptador antes de integrar. No se modificaron body-rig.js ni unified-renderer.js. La rama de Víctor y su perfil anime no se usaron ni se verificaron.

## Pruebas reproducibles

Desde la raíz del worktree, con Node 25, Chrome, WebGL2 y WebCodecs. Para urban-browser.mjs se requiere Playwright disponible mediante node_modules o NODE_PATH. La prueba de paridad requiere GPU activa y falla si alguna muestra no usa esa ruta.

```powershell
node validate-project.mjs demos/urban/piloto.json
node --test --test-concurrency=1 tests/urban.test.mjs tests/astra-art.test.mjs tests/unified-garment-mesh.test.mjs tests/cartoon9-pants.test.mjs tests/cartoon9-rear-seat.test.mjs tests/cartoon9-short-sleeves.test.mjs tests/cartoon9-garment-gpu.test.mjs tests/cartoon9-gpu-export.test.mjs tests/antigravity-ear-garment.test.mjs tests/compositor.test.mjs
node tests/urban-browser.mjs --movie
```

El último comando abre index.html en Chrome, importa por el selector de archivo, aplica y restaura la ropa en la interfaz, compara articulaciones y pulsa Exportar video. Regenera las evidencias en demos/urban. El decodificador de prueba lee la pista AVC de tasa fija del exportador M2. No es un lector general de MP4.

## Alcance de las mediciones

- Piloto 1920 × 1080, 10 s, 24 fps. Los 240 cuadros se decodificaron. En 240 muestras de render, la prenda estuvo activa, no hubo colapsos detectados en los jeans y el pase de mangas libres reportó cero píxeles del material de piel del brazo. Esta última métrica excluye cara, cuello y manos, que tienen sus propios pases.
- Render de escena con GPU durante la exportación, mediana 78,3 ms y percentil 95 de 102,6 ms. Se mide renderAt sin incluir la codificación. La salida es de 24 fps y el equipo de prueba no alcanzó esa velocidad en tiempo real a calidad completa.
- La prueba de malla usa siete actores, dos holguras y cinco ángulos. La matriz de render usa un actor en cinco acciones por cinco ángulos sin estampado para medir la prenda. Ver los tiempos locales más abajo. Las cifras dependen de la máquina y del estado de las cachés.
- El piloto no simula tela físicamente ni resuelve colisiones de tela arbitrarias. No se verificaron cambios de vestuario concurrentes, todas las combinaciones con objetos de mano, otros motores, dispositivos móviles ni el perfil anime externo.

| Mediana por actor aislado | Tiempo |
| --- | ---: |
| Ropa original, GPU | 46,6 ms |
| Urbano, GPU | 63,9 ms |
| Urbano, CPU | 102,3 ms |

Las 25 combinaciones conservaron las articulaciones de la referencia. Al repetir la misma pose en GPU no se detectaron diferencias de píxeles activos. Entre CPU y GPU la mayor fracción de píxeles activos con diferencia de canal superior a 15 fue de 0,0246 %. La diferencia máxima de cobertura alfa fue de 0,0144 %. Total de pruebas de la batería indicada, 33 aprobadas.
