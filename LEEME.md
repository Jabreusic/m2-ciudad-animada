# M2 Studio | Ciudad animada v1

Plantilla reutilizable de animación programada, no generador de video IA. Todo el escenario y los monigotes de la muestra se construyen por código. Three.js se ejecuta localmente con licencia MIT incluida; los tipos Montserrat llevan su licencia OFL. Los personajes, edificios, vehículos y libreto de ejemplo son originales. No hay imágenes, canciones ni recursos comerciales de terceros incorporados en la muestra.

## Abrir el editor

Para crear historias con IA, adjunta la [guía de generación JSON](GUIA-IA.md) a tu mensaje. Incluye un ejemplo completo que también puedes probar con **Abrir JSON** desde [demos/guion-ia.json](demos/guion-ia.json).

1. Extrae el ZIP entero sin cambiar la estructura.
2. En Windows, ejecuta **Abrir-Editor.cmd** (requiere Python 3). Si prefieres, abre una terminal en la carpeta y ejecuta `python -m http.server 8765 --bind 127.0.0.1`.
3. Abre http://127.0.0.1:8765 en Chrome o Edge actualizado, con WebGL habilitado. No uses file:// porque los módulos ES necesitan HTTP.
4. El demo de 15 segundos «Se fue la luz» aparece precargado. Pulsa Reproducir para previsualizar; arrastra la línea de tiempo para revisar un fotograma.
5. Cierra la ventana de servidor al terminar para liberar el puerto.

## Personalizar

- **Ciudad:** elige el ambiente, cambia semilla para variar edificios y colores, personaliza la paleta.
- **Personajes** permite editar a los dos protagonistas, sus nombres, estatura, peinado, vestuario, piel, cabello, pantalón, lentes, aros y gorra. Una imagen PNG/WebP sustituye el dibujo por un plano estático. Pulsa Volver al personaje animado para recuperar sus gestos.
- **Cámara** ofrece un recorrido automático y planos fijos por escena, incluidos los primeros planos de cada protagonista. La orientación del dibujo puede ser frontal o de tres cuartos hacia cualquiera de los dos lados.
- **Luces:** marca el segundo de apagón y el retorno de luz. Se animan ambiente, emisivos, linterna y partículas.
- **Peatones de fondo:** elige de 0 a 60 y aplica los cambios. Los peatones son dibujos 2D de perfil con 16 variantes y 16 fotogramas por ciclo de marcha. El valor inicial es 24. Se distribuyen por toda la acera, por lo que solo algunos aparecen en cada plano. La semilla fija su aspecto y posici?n inicial.
- **Historia** permite elegir un intervalo bajo el visor, escribir el diálogo y asignar hablante, plano, acción y orientación. La boca se anima durante la intervención, sin analizar el audio. Nueva historia crea una escena de cinco segundos con los mismos personajes y desactiva la entrada y el apagón. Añade escenas hasta 90 segundos. Las flechas intercambian el contenido de dos intervalos. Al borrar, las escenas posteriores se adelantan y el audio externo conserva sus tiempos.
- **Audio:** carga una narración o pista local que tengas derecho a usar. La selección se sincroniza con el reloj durante la previsualización; el JSON guarda parámetros, no el audio ni los sprites. Guarda esos archivos por separado.
- **Guardar JSON** conserva escenas, personajes y ajustes. Vuelve a adjuntar los archivos multimedia al abrir el proyecto. Los proyectos anteriores conservan los subtítulos como narración. Para animar el habla, selecciona al personaje y quita su nombre del texto si estaba escrito.

## Exportar

Selecciona vertical 1080×1920 (Reels/Shorts/TikTok) o apaisado 1920×1080. Pulsa Exportar. Chrome/Edge codifica H.264 fotograma a fotograma a 24 fps en MP4; la duración no depende de la velocidad del PC. No cierres la pestaña durante el proceso. Si cargas un archivo de audio, se decodifica localmente y se añade como AAC estéreo a 48 kHz, limitado a la duración del video. Prueba verificada con tono diagnóstico local; no incluido en la demo. Si tu navegador no soporta AAC, exporta sin audio y añade la narración en tu editor, o utiliza Python/FFmpeg. La captura PNG está disponible para el fotograma actual.

### Render opcional fuera del navegador

Necesitas Python 3, Playwright y FFmpeg en PATH.
```
pip install playwright
python -m playwright install chromium
python render.py --format vertical --output vertical.mp4 --fps 24
python render.py --format horizontal --output horizontal.mp4 --fps 24 --audio narracion.wav
```
Puedes indicar `--chromium "C:\Program Files\Google\Chrome\Application\chrome.exe"` para usar Chrome local, y `--project proyecto.json` para usar el guion exportado. Este flujo opcional requiere sus dependencias y no está validado en este PC; el exportador principal del editor usa Chrome.

## Estructura
- index.html: interfaz responsive.
- src/project.js: parámetros, validación y guion de ejemplo.
- src/city.js: ciudad procedural, geometría, iluminación y partículas.
- src/characters.js: sprite animado, poses y representación en 3D.
- src/engine.js: cámara y renderizador de escena y subtítulos.
- src/app.js: controles, previsualización, persistencia y exportación.
- src/export.js: codificación AVC determinista y empaquetado MP4.
- vendor/: Three.js y licencia MIT.
- assets/: tipografía y licencia OFL.
- render.py: alternativa opcional de render automatizado.

La demo es silenciosa con subtítulos originales. Para un nuevo reel, modifica el guion, ajusta los tiempos y carga tu narración; el personaje, escenario y movimientos se reutilizan. Comprueba la licencia de cualquier asset que importes.

## Calle 1ª · Laia

En Escenario, selecciona Calle 1ª · Laia y elige el destino predeterminado. En Historia, el plano Vista aérea muestra el mapa y Sobrevuelo acerca la cámara al destino. Usa un plano de personajes en la escena siguiente para pasar a la fachada. Puedes ocultar los rótulos en Escenario. Abre demos/recorrido-laia.json para probar la secuencia.

El plano 3D se trazó a mano a partir de una captura aérea. Las casas, las zonas fuera de la captura y las fachadas a nivel de calle son interpretaciones. El plano aéreo y el escenario de diálogo son maquetas separadas.


## Dirección por zonas

Abre demos/historia-por-zonas.json con Abrir JSON para editar «¿Dónde está el dominó?». Dura 39 segundos y contiene 13 escenas. Los diálogos son de ficción.

1. En Historia selecciona un intervalo de la línea de tiempo. Despliega Elegir en el mapa y pulsa una zona. Del proyecto recupera el destino de Escenario.
2. En Espacio elige Exterior o el interior de la zona. La casa de ficción de C. M4 ofrece sala y cocina. Para mostrar el edificio por fuera y entrar, duplica la escena y cambia el espacio de la copia.
3. Usa Vista aérea o Sobrevuelo para ubicar la zona. Cambia a Plano de dos, General o un primer plano para ver a los actores. Configura luz, movimiento, zoom y fundido por escena. El fundido oscurece la entrada y la salida.
4. En Posiciones y recorridos muestra u oculta actores. Activa Recorrido y arrastra A y B en el plano, o mueve los puntos con las flechas. El trayecto es lineal durante el intervalo. Fijar en A mantiene la posición. Desactiva Recorrido para volver al desplazamiento automático de la acción.
5. Usa Ver escena para revisar el intervalo y Guardar JSON para conservar el montaje. La muestra está preparada para editar y exportar en MP4. El plano aéreo, la calle y los interiores son escenarios separados conectados por cortes o fundidos. El mapa orienta la historia y no es un plano a escala.

## Cámara libre y planos de la ciudad

Abre demos/camara-libre.json mediante Abrir JSON. Tiene 12 planos de tres segundos. El video demos/planos-camara.mp4 es un resumen acelerado y silencioso de 12 segundos a 12 fps.

1. En Historia, selecciona una escena y pulsa Cámara libre sobre el visor. Arrastra para girar y usa la rueda para ajustar la distancia. Con Mayús o Reencuadrar desplazas el centro. También puedes ajustar el ángulo, el campo visual y la posición con los deslizadores.
2. Ajusta A · Inicio y pulsa B · Final para crear un segundo encuadre. Ajusta el final y pulsa Ver escena. La cámara sigue el arco más corto entre ambos giros. Para un giro largo, divide la toma en varias escenas. Desmarca Animar para conservar solo el encuadre A.
3. Elige Centro fijo, Seguir grupo o el nombre de un personaje. Mantener elenco en cuadro aleja la cámara cuando hace falta para que los actores visibles quepan en pantalla. Desactívalo para primeros planos y detalles.
4. En Posiciones y recorridos puedes separar a los personajes en profundidad. Los interiores permiten avanzar desde el fondo hacia la entrada. En exteriores, la posición se limita a la acera.
5. Guarda el proyecto en JSON. Los valores de cámara son independientes por escena. Volver al plano permite recuperar los controles clásicos. El mapa aéreo y el sobrevuelo siguen siendo planos específicos.

Los escenarios son decorados de animación. Las paredes, el techo y algunos elementos cercanos se ocultan por secciones al cruzarlos con la cámara. En movimientos extremos se puede ver ese cambio. La opción de mantener el elenco en cuadro ajusta los márgenes de la imagen, pero no detecta si un mueble u otro personaje tapa a alguien.
