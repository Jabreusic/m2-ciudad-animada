# M2 Voice Engine — voces locales (v1)

## Abrir y generar
1. En Windows, abre `Abrir-Editor-Con-Voces.cmd` (requiere el entorno local Jabreu Voice Lab, con Chatterbox Multilingual V3 y sus modelos ya descargados). El editor se abre en http://127.0.0.1:8767/.
2. Importa un JSON o pégalo. Con la opción **Generar al importar JSON** activada, se sintetizan los diálogos y se vincula un WAV a cada escena. Puedes desactivar la opción y usar **Generar diálogos** manualmente.
3. En cada personaje, abre **Voz / Doblaje** y selecciona **Perfil voz IA local**. El modo automático elige variantes de Estudio según el personaje. El botón **Probar voz IA** permite escuchar una muestra.
4. El motor respeta las duraciones existentes si caben las voces, amplía las escenas demasiado cortas y desplaza las posteriores, preservando sus pausas y los eventos absolutos. No acelera el diálogo para meterlo a la fuerza. Se mantiene un límite de 300 s por proyecto.
5. Reproduce y exporta MP4 o WAV. Los clips IA usan lip-sync por envolvente de audio; no es sincronización fonética completa. Tras sintetizar, se libera el modelo GPU antes del render.

## Voces y privacidad
- Los cinco perfiles Estudio son variantes de una voz sintética de base con ajustes de tono y formantes. No son cinco personas entrenadas por separado ni se promete acento dominicano perfecto.
- Para una identidad verdaderamente distinta, registra una referencia WAV PCM16 mono/estéreo, 16–48 kHz, 3–30 segundos y hasta 6 MB, únicamente cuando tengas autorización expresa de la persona. Escribe su nombre y confirma el permiso. El perfil se guarda como `ref-…` solo en tu PC y puede asignarse a cualquier personaje. No se importa automáticamente ninguna grabación del usuario.
- El audio generado y la caché se guardan en `%LOCALAPPDATA%\\M2VoiceEngine`, fuera del repositorio. El servicio está ligado a 127.0.0.1, rechaza solicitudes de otros orígenes y no transmite texto ni audios a Internet.
- El JSON guarda la selección del perfil, no los archivos de voz. Al abrirlo nuevamente en el editor local, los clips se regeneran o se recuperan de la caché. Exporta un WAV para entregar el audio a otra persona.
- El sitio estático de GitHub Pages conserva la animación y el TTS de previsualización, pero no ejecuta Python ni Chatterbox. En móvil y otros equipos, usa los WAV exportados o ejecuta su propia instalación local. No se abre ningún puerto en la red.
- Los clips manuales permanecen como prioridad; no se reemplazan por IA. Si modificas texto, perfil, emoción o velocidad, genera nuevamente. El tono tradicional TTS/clip no modifica el audio IA ya procesado. Para no duplicar diálogos, quita un maestro en modo audio viral antes de sintetizar por escenas.
- Los carteles no se narran automáticamente; las escenas con texto y sin personaje usan una narración neutra.

## Prueba del vecino
Abre `demos/voz-ia-vecino.json` en el nuevo editor. Usa tres perfiles, siete diálogos, y el guion de comedia **El plomero y el pijama**.

## Validación
`node tests/voice-engine.test.mjs` comprueba perfiles persistentes, firma de voz, extensión temporal, límites y demos.
Con el servicio local encendido, `node tests/voice-e2e.mjs` prueba la importación automática, tres voces, mezcla WAV, lip-sync, liberación de VRAM y MP4 H.264/AAC.
