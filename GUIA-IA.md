# M2 Ciudad Animada · Guía para generar JSON con IA

**Versión local 3.0** · Incluye **M2 Character Engine V3** (anatomía paramétrica independiente, rostros con formas de cabeza/mandíbula/nariz/labios/ojos/cejas/orejas, ojeras, arrugas y papada, peinados en 3 capas frontal/lateral/posterior + línea de nacimiento, gestos de manos, reacciones cómicas, narrativa con `reaction`, `interrupt`, `silence`, `cameraCut` y [Laboratorio de Personajes V3](character-lab.html)) y **M2 World & Props Engine V3** (escenarios modulares por categoría, habitaciones personalizadas por dimensiones/materiales/luces/puertas, objetos compuestos con geometrías `parts` o `sprite`, acciones `useDoor`, `store`, `consume`, `lock`, `unlock`, `ageCharacter`, diálogos superpuestos `subDialogue`, cámara `followObject` y biblioteca visual con presets JSON). Conserva compatibilidad total con proyectos 1.0, 2.0 y 2.1. Para otro entorno, usa los códigos de su propio [capabilities.json](capabilities.json).

## M2 Sitcom Director V4 · Astra

La expansión conserva el esquema del proyecto. Abre [El grupo equivocado](demos/astra-v4.json) para ver la actuación con cuatro actores o [El administrador](demos/episodio-v4.json) para probar la producción con 78 WAV. Las historias anteriores pueden omitir los campos nuevos.

### Que se vea el mensaje

Para screen.type chat, viewer y messages[].from son etiquetas de texto: la burbuja propia se detecta por coincidencia EXACTA. Ejemplo viewer:"Ciwa" y from:"Ciwa" es válido; no es una referencia de actor. En videoCall, viewer sí resuelve el ID o nombre exacto; se recomienda el ID estable.

En una escena usa `actions:["typePhone"]`. En la siguiente pon este campo dentro de la escena. Los tiempos `at` de mensajes son segundos **desde el inicio del plano**.

    "screen": {
      "type": "chat", "title": "Equipo del restaurante", "viewer": "Ciwa", "thread": "fiesta",
      "messages": [
        {"from":"Alex","text":"¿Ya se lo dijiste a Joan?"},
        {"from":"Ciwa","at":0.65,"text":"¡Ni se les ocurra invitar a Joan al grupo! Es su fiesta sorpresa."}
      ]
    }

En el plano del receptor usa `"screen":{"type":"notification","thread":"fiesta","title":"Ciwa · Equipo del restaurante"}`. El hilo recupera el último mensaje visible. Luego usa `readPhone` y un plano silencioso con `camera:"reaction"`, `speaker:-1` y `text:""`. Para escoger a un actor concreto sirve un evento `cameraCut` con `actor`. También se admiten `call`, `post` y `tv` con `title`, `text` y `status`. Son inserciones de pantalla para la película. La televisión enmarca la toma actual con el rótulo editable.

### Interpretación y continuidad

Las acciones nuevas son `typePhone`, `readPhone`, `readPaper`, `searchPocket`, `openDrawer`, `serveFood` y `playGuitar`.

- Usa `searchPocket` con `retrieve` para sacar una pertenencia guardada. Combina `openDrawer` con un evento `open` sobre `cashRegister`. Encuadra la apertura con `camera:"detail"` y `focusObject` igual al ID de la caja.
- En `serveFood`, usa un objeto `plate` con dueño y un `drop` al extender el brazo hacia la mesa. El ejemplo deja el plato en el tablero a 0.92 m. Para caminar y hablar combina un recorrido manual con `speaker` y `talk`. Termina el recorrido en la posición de la silla antes de aplicar su anclaje.
- Usa `playGuitar` como acción o `layers[].upperAction`. Las manos mantienen el instrumento mientras `lookAt`, `headAction` y el diálogo dirigen la mirada, la cabeza y la boca. La actuación de guitarra es visual.
- Con `autoReact:true`, un evento `interrupt` reparte gestos escalonados entre los oyentes disponibles. Usa `frameMode:"group"` para proteger los cuerpos en vertical. El detalle y los primeros planos permiten recortes intencionales.
- Activa `metadata.continuity:true` para heredar las posiciones finales manuales en la misma ubicación. **Guardar próximo capítulo** descarga un JSON de cinco segundos que conserva el reparto, vestuario, pertenencias, vehículos, ubicación, expresiones y posturas de reposo del último plano. Las voces se vuelven a vincular por separado.

### Preparar un episodio

1. Nombra cada WAV con el ID de su escena o interrupción, por ejemplo `voz01.wav`. Usa un ZIP sin contraseña, almacenado o Deflate, de hasta 256 MB descomprimidos y 64 MB por archivo. Evita ID duplicados. Si ya tienes las voces, desmarca la generación automática antes de importar el JSON.
2. Para una cabecera después del hook añade `"metadata":{"intro":{"after":"voz01","duration":3.6,"title":"ASTRA"}}`. Puedes incluir `m2_intro.wav`. **Importar voces ZIP** coloca el intertítulo una sola vez, mide los WAV y ajusta las tomas según `pauseAfter`. **Insertar intro** también funciona sin ZIP.
3. Para sincronizar risas, usa eventos `audio` con `track:"laughs"`, `sound:"laugh"`, `cue:"voz06"`, `atPercent:0.8` y `duration:1.5`. Exporta MP4 para mezclar las pistas y grabar los subtítulos visibles. El botón SRT permite guardar texto aparte.

En la prueba de duración, 78 WAV de 3.6 s más 0.2 s de pausa por línea y 3.6 s de intro suman 300 s. El ejemplo incluye el guion, sin voces grabadas.

## Cómo usar esta guía

Adjunta esta guía a la IA y, si puedes, también el catálogo de la instalación. Para modificar una historia adjunta además su archivo de **Guardar JSON**. Prueba con este pedido.

> Crea una historia dominicana de 24 segundos para M2. Tito llega al colmado y le devuelve unas llaves a Luna. Raúl escucha, se acomoda los lentes y al final descubre que son las llaves equivocadas. Alterna un plano general, diálogo, entrega y reacción. Usa gestos naturales en las pausas, sin obligar a todos a gesticular. Entrega solamente el proyecto JSON completo conforme a la guía.

En **Escenario** usa **Pegar JSON → Cargar JSON pegado** o **Abrir JSON** con un archivo UTF-8. Usa Validar sin cargar para revisar el JSON pegado. El panel Validador JSON muestra todos los errores, avisos y ajustes de normalización con su ruta; los errores bloquean importación y exportación MP4. El modo estricto bloquea también los avisos y ajustes, excepto conversiones equivalentes de identificadores de actor y números. Descarga el informe y devuélvelo a la IA para corregir el guion. En modo normal se permiten advertencias y ajustes visibles. Los proyectos 1.0, 2.0 y 2.1 siguen siendo compatibles. Reproduce, revisa los planos y guarda. El JSON conserva los parámetros. Vuelve a adjuntar los archivos de audio y las imágenes. El formato vertical, horizontal, cuadrado o cine se escoge en la interfaz.

**Proyectos para probar** · [Universo M2 · Locaciones Cap. 2](demos/universo-cap2-locaciones.json) · [Elenco V3 (Siluetas y Comedia)](demos/elenco-v3-siluetas.json) · [Cara Demo (Parecido Facial)](demos/cara-demo-parecido.json) · [Capítulo del Infierno (V3)](demos/capitulo-infierno.json) · [Ya te la sabes (V2.1)](demos/ya-te-la-sabes.json) · [Gestos de espera](demos/gestos-espera.json) · [Cruce y entrega](demos/prueba-movimiento.json) · [Hogar](demos/hogar.json) · [Cámara libre](demos/camara-libre.json) · [Mapa](demos/tour-barrio-3d.json) · [Sonido](demos/audio-cc0-demo.json).

### Validación desde terminal / automatizaciones

Antes de renderizar, ejecutar `node validate-project.mjs guion.json --strict`. Devuelve código 0 si pasa, 2 si queda bloqueado y 1 si no puede leer el archivo. Añadir `--json` para informe legible por otra IA. El render local `python render.py --project guion.json --strict-json` bloquea los problemas antes de empezar los fotogramas; sin el flag permite avisos y ajustes, nunca errores. En el editor, `M2.inspectProjectText(texto)` valida sin cargar y `M2.importProjectText(texto)` respeta el modo estricto del panel. `M2.setProject` sigue disponible como API de bajo nivel para pruebas y compatibilidad: valida primero. El preflight no reemplaza la revisión visual.

## Instrucciones para la IA

Las tablas exhaustivas se generan desde el catálogo real con node sync-guide-catalog.mjs --write; node sync-guide-catalog.mjs comprueba que no hayan quedado códigos fuera. Usa capabilities.json de la instalación activa; opciones de catálogo no equivalen a calidad visual verificada.

Devuelve un solo objeto JSON válido, sin texto externo, comentarios, comas finales ni bloques Markdown. Usa comillas dobles, números con punto decimal y booleanos sin comillas. Conserva los identificadores y los ajustes que no se pidió cambiar. Los códigos distinguen mayúsculas. Omite campos opcionales desconocidos. Una acción específica, como tocarse la gorra en un segundo exacto, solo puede programarse si existe como código de acción. Los gestos de espera se eligen automáticamente.

### Proyecto completo de referencia

Este ejemplo puede importarse directamente. La bolsa se representa por un único objeto que cambia de dueño en el segundo 6. El último plano deja que el reparto reaccione.

```json
{
  "schemaVersion": "3.0",
  "title": "El encargo",
  "duration": 12,
  "demo": false,
  "seed": 6,
  "setting": "laia",
  "place": 0,
  "idleMode": "natural",
  "characters": [
    {"id": "tito", "name": "Tito", "headwear": "cap"},
    {"id": "luna", "name": "Luna", "style": "puffs"}
  ],
  "objects": [
    {"id": "pedido", "type": "bag", "owner": "tito"}
  ],
  "events": [
    {"id": "entrega", "type": "give", "objectId": "pedido", "actor": "tito", "to": "luna", "at": 6}
  ],
  "captions": [
    {
      "id": "llegada", "start": 0, "end": 4,
      "zone": 0, "space": "inside", "camera": "establishing", "move": "push",
      "speaker": 0, "text": "Luna, te traje el encargo.",
      "actions": ["talk", "idle"], "expressions": ["happy", "neutral"]
    },
    {
      "id": "pase", "start": 4, "end": 8,
      "zone": 0, "space": "inside", "camera": "duo",
      "speaker": -1, "text": "", "actions": ["idle", "idle"]
    },
    {
      "id": "cierre", "start": 8, "end": 12,
      "zone": 0, "space": "inside", "camera": "free",
      "rig": {
        "follow": -1, "fit": true, "animate": true,
        "a": {"yaw": -24, "pitch": 9, "radius": 7, "fov": 44, "x": 0, "y": 1.5, "z": 0, "roll": 0},
        "b": {"yaw": -10, "pitch": 5, "radius": 6, "fov": 44, "x": 0, "y": 1.5, "z": 0, "roll": 0}
      },
      "speaker": 1, "text": "¿Y el pan? ¡Era lo único que pedí!",
      "actions": ["idle", "talk"], "expressions": ["neutral", "confused"]
    }
  ]
}
```

### 1. Proyecto y tiempo

- El importador exige `duration` numérica y las listas `characters` y `captions` con al menos un elemento cada una. El texto pegado admite hasta 1 000 000 de caracteres. Incluye `"schemaVersion":"3.0"`, `"demo":false`, `title`, `setting` y `place`. Sin `demo:false` se activa la demostración. El título admite 75 caracteres. Usa hasta 28 para el mapa o una cadena vacía para omitirlo.
- Duración de 5 a 600 s. Cada elemento de `captions` representa un plano. Pon `id` único, `start`, `end`, `zone`, `space`, `camera`, `speaker` y `text`. Usa segundos absolutos desde 0. Haz coincidir el final de cada plano con el inicio del siguiente y el último con `duration`. Evita huecos y solapamientos. Solo se muestra el primer plano activo.
- Un hablante principal por plano (además de `interrupt` en `events` o `subDialogue`). Usa `speaker` desde 0 según el orden del reparto, o el ID exacto. Para narrar usa -1. Para silencio usa -1 y `"text":""`. Máximo 320 caracteres. Escribe solo el diálogo, calcula unas dos palabras por segundo y deja pausas. Los objetos no necesitan un actor hablando.
- `seed` entera fija el entorno y la variación de gestos. `labels` controla los rótulos del mapa, `showHud` la información de escena, `traffic` los vehículos ambientales y `crowd` de 0 a 60 los extras. `palette` acepta `wall`, `roof`, `accent`, `sky` y `road` en "#RRGGBB". `metadata` admite anotaciones en un objeto.
- `cameraSpeed` 0.4–2, `shake` 0–1 y `powerCut` ≤ `lightReturn` dentro del proyecto ajustan la demostración. Para un apagón escrito por ti usa `light` en el plano.

### 2. Reparto y actuación

Usa de 1 a 8 personajes. Dales un `id` único y estable en minúsculas sin acentos ni espacios, `name` de 1 a 24 caracteres y, si interesa, `role` de hasta 40 y `personality` de hasta 80. Los dos últimos sirven para escribir la historia. `size` admite 0.72–1.22, con 1 como estatura normal. Para elenco V3 define `anatomy.height` (0.70–1.35) y deja `size` en 1: height gobierna proporciones y escala. Si height está explícito, la escala mundial es clamp(height × (1 + 0.4 × (sizeLimitado − 1)), 0.66, 1.42), con sizeLimitado en 0.72–1.22. Sin anatomy, se usa sizeLimitado; si existe anatomy pero faltó height, se toma el valor que normaliza build. Son factores de escala, no metros. Colores `color` para la ropa, `skin`, `hair` y `pants` en "#RRGGBB". `earrings` y `freckles` son booleanos. `headwear` y `eyewear` tienen prioridad sobre `cap` y `glasses`.

| Campo | Códigos admitidos |
|---|---|
| `gender` | `neutral`, `female`, `male` |
| `age` | `adult`, `kid`, `elder` |
| `build` | `average`, `slim`, `athletic`, `muscular`, `stocky`, `obese`, `short`, `tall` |
| `style` | `short`, `puffs`, `curls`, `long`, `bald`, `buzz`, `fade`, `lowFade`, `highFade`, `curlyFade`, `afro`, `afroPuff`, `flatTop`, `tightCurls`, `bob`, `ponytail`, `bun`, `braids`, `cornrows`, `boxBraids`, `dreadlocks`, `spiky`, `sidepart`, `wavy`, `longStraight`, `longCurly`, `receding`, `monkBald`, `mullet`, `mohawk`, `slickBack`, `pompadour` |
| `facialHair` | `none`, `stubble`, `mustache`, `handlebar`, `soulPatch`, `goatee`, `vanDyke`, `chinCurtain`, `beard`, `fullBeard` |
| `outfit` | `hoodie`, `jacket`, `tee`, `plainTee`, `shirt`, `suit`, `dress`, `tank`, `sweater`, `polo`, `crop`, `coat`, `vest`, `jersey`, `uniform`, `doctor`, `overalls`, `pajamas`, `superhero`, `school`, `cloak`, `tattered`, `gothic`, `tactical`, `armor`, `gi`, `leather`, `gown`, `tuxedo`, `trench`, `cardigan` |
| `bottom` | `pants`, `shorts`, `skirt`, `longSkirt`, `joggers` |
| `shoes` | `sneakers`, `boots`, `formal`, `heels`, `sandals` |
| `headwear` | `none`, `cap`, `propeller`, `beanie`, `hat`, `bandana`, `headband`, `bow`, `ears`, `hijab`, `crown`, `helmet`, `hood`, `mask`, `horns`, `tacticalHelmet`, `balaclava`, `headset`, `beret`, `veil`, `tiara` |
| `eyewear` | `none`, `glasses`, `sunglasses`, `round`, `visor`, `goggles` |
| `accessory` | `none`, `chain`, `scarf`, `tie`, `bowtie`, `backpack`, `watch` |

#### Personajes V3: Anatomía, Rostro y Peinado en 3 Capas

Cada entrada de `characters[]` admite además los bloques opcionales `anatomy`, `face`, `hairConfig` y `silhouetteOnly` (booleano para renderizar silueta pura sin vestuario ni colores). Si se omiten, se derivan automáticamente de `build`, `age`, `style` y `size` conservando compatibilidad total con proyectos anteriores. Usa [character-lab.html](character-lab.html) para diseñarlos visualmente y exportar su JSON.

- **`anatomy`**: `height` (0.70–1.35), `weight` (0.60–1.85), `shoulders` (0.70–1.55), `belly` (0.65–1.95), `waist` (0.65–1.65), `neckWidth` (0.65–1.65), `neckLength` (0.55–1.45), `legLength` (0.72–1.32), `armLength` (0.75–1.30), `muscle` (0–1), `tail` (`none`, `devil`).
- **`face`**: `headShape` (`oval`, `round`, `square`, `pear`, `heart`, `long`, `diamond`, `angular`), `headWidth` (0.78–1.28), `headHeight` (0.82–1.24), `jawShape` (`soft`, `square`, `pointed`, `wide`, `heavy`), `jawWidth` (0.72–1.35), `chinShape` (`rounded`, `pointed`, `square`, `cleft`, `wide`, `receded`), `chinLength` (0.75–1.35), `cheekFullness` (0–1), `cheekbones` (0–1), `doubleChin` (0–1, papada), `noseShape` (`button`, `broad`, `long`, `pointed`, `hooked`, `flat`, `roman`, `upturned`), `noseWidth` (0.65–1.55), `noseLength` (0.70–1.45), `eyeShape` (`round`, `almond`, `hooded`, `narrow`, `wide`, `droopy`, `sharp`), `eyeSize` (0.68–1.38), `eyeSpacing` (0.80–1.25), `eyeTilt` (−0.35…0.35), `eyeColor` ("#RRGGBB" opcional), `browShape` (`natural`, `thick`, `arched`, `flat`, `angled`, `bushy`, `thin`, `unibrow`), `browThickness` (0.55–1.85), `lipShape` (`classic`, `full`, `thin`, `wide`, `bow`, `smirk`, `plump`), `lipFullness` (0–1.5), `mouthWidth` (0.72–1.35), `earShape` (`normal`, `round`, `pointed`, `protruding`, `small`), `earSize` (0.60–1.45), `eyeBags` (0–1, ojeras), `wrinkles` (0–1, arrugas), `complexion` (`smooth`, `warmBlush`, `freckles`, `weathered`, `rosy`, `blemished`, `scar`, `ashen`, `glow`).
- **`hairConfig`**: separa el cabello en 3 capas y línea de nacimiento: `front` (`auto`, `none`, `bangs`, `curtain`, `curlyTop`, `quiff`, `spiky`, `sideSweep`, `dreadsFront`, `braidsFront`, `afroCrown`, `slickBack`, `widowPeak`, `buzz`), `sides` (`auto`, `none`, `shaved`, `taperFade`, `highFade`, `short`, `curls`, `sideburns`, `bob`, `braids`, `dreads`, `long`, `afro`), `back` (`auto`, `none`, `short`, `taper`, `afro`, `curls`, `bob`, `long`, `wavy`, `ponytail`, `bun`, `puffs`, `braids`, `dreads`, `mullet`), `hairline` (`natural`, `straight`, `rounded`, `widowPeak`, `receding`, `high`) y `volume` (0.6–1.6).

**Personajes que esperan.** En el editor abre **Escenario → Gestos de personajes en espera**. En JSON usa `idleMode` en la raíz o en un plano para sustituir allí el ajuste global.

| Código | Uso |
|---|---|
| `natural` | Predeterminado. Cambios de apoyo, miradas y gestos ocasionales. |
| `subtle` | Conversaciones serias. Respiración, pequeñas miradas y asentimientos. |
| `lively` | Pausas largas con gestos más frecuentes. |
| `off` | Desactiva los gestos espontáneos. El parpadeo y las acciones escritas se mantienen. |

Deja `actions` en `idle` o `auto` para quien escucha. Los actores libres se turnan para rascarse la cabeza o la nuca, tocarse la barbilla, acomodarse el cuello de la ropa, ajustar lentes o gorra y mover el pie. La elección depende del reparto, el vestuario, el tiempo y la semilla. Un actor con las manos ocupadas puede respirar y cambiar el apoyo. No fuerces gestos durante el diálogo del propio actor, una caminata, un intercambio, una acción dirigida o un viaje. Para asentir a propósito usa `"layers":[null,{"headAction":"nod"}]` con dos personajes. `scratchHead` y `adjustCap` son gestos internos, no valores válidos de `actions`.

Las listas siguientes tienen una entrada por personaje en el orden de `characters`, incluso para los ocultos. `angles` orienta al personaje en el escenario, mientras `camera` mueve la mirada del espectador. No mezcles objetos de mano con objetos del suelo.

| Campo | Códigos admitidos |
|---|---|
| `actions` | `typePhone`, `readPhone`, `readPaper`, `searchPocket`, `openDrawer`, `serveFood`, `playGuitar`, `auto`, `idle`, `right`, `left`, `runRight`, `runLeft`, `wave`, `point`, `talk`, `think`, `crossed`, `celebrate`, `handsOnHead`, `shock`, `laugh`, `sad`, `jump`, `sit`, `crouch`, `lean`, `standUp`, `ride`, `fall`, `lie`, `limp`, `hug`, `argue`, `eat`, `drink`, `carry`, `work`, `punch`, `dodge`, `aim`, `shoot`, `takeCover`, `grapple`, `shove`, `block`, `hitReact`, `dash`, `combo`, `kick`, `uppercut`, `clash`, `parry`, `knockback`, `powerUp`, `phone`, `dance`, `clap`, `kneel`, `facepalm`, `shrug`, `sneak`, `sneakLeft`, `bow`, `stretch`, `salute`, `panic`, `doubleTake`, `bellyLaugh`, `faint`, `interrupt`, `whisper`, `flex`, `dramaticGasp`, `slowClap`, `eyebrowRaise` |
| `angles` | `auto`, `front`, `left`, `right`, `profileLeft`, `profileRight`, `backLeft`, `backRight`, `back`, `camera`, `away`, `partner` |
| `expressions` | `auto`, `neutral`, `happy`, `angry`, `sad`, `cry`, `shock`, `fear`, `anxious`, `confused`, `tired`, `nervous`, `sarcastic`, `suspicious`, `shy`, `wink`, `terrified`, `possessed`, `creepy`, `determined`, `smirk`, `battleCry`, `heartbroken`, `inLove`, `betrayed`, `melancholy`, `jawDrop`, `eyePop`, `deadpan`, `disgusted`, `cringe`, `evilGrin`, `exhausted`, `starstruck` |
| `props` | `none`, `gun`, `phone`, `keys`, `wallet`, `money`, `card`, `backpack`, `purse`, `bag`, `glassesProp`, `capProp`, `watchProp`, `umbrella`, `headphones`, `chainProp`, `remote`, `lamp`, `broom`, `bucket`, `clothes`, `towel`, `domino`, `creditBook`, `pencil`, `shoppingBag`, `bottle`, `can`, `bread`, `cannedFood`, `box`, `waterJug`, `tray`, `menu`, `plate`, `cutlery`, `glass`, `cup`, `pitcher`, `napkin`, `apron`, `pan`, `receipt`, `posTerminal`, `wine`, `food`, `apple`, `cake`, `icecream`, `lollipop`, `guitar`, `mic`, `micStand`, `midiKeyboard`, `laptop`, `cables`, `audioInterface`, `sheetMusic`, `instrumentCase`, `thermometer`, `stethoscope`, `medicine`, `medicalChart`, `dumbbell`, `barbell`, `waterBottle`, `medkit`, `clipboard`, `trafficCone`, `cardboardBox`, `toolbox`, `wrench`, `torch`, `paper`, `ball`, `teddy`, `balloon`, `kite`, `gift`, `wand`, `book`, `crayon`, `magnifying`, `map`, `flower`, `lantern`, `candle`, `knife`, `axe`, `skull`, `cross`, `grimoire`, `radio`, `rifle`, `katana`, `shield`, `grenade`, `bat`, `briefcase`, `detonator`, `rose`, `ring`, `letter`, `photo`, `tissue`, `suitcase`, `bouquet`, `cameraProp`, `trophy`, `cigarette`, `cigar`, `cigarBox`, `lighter`, `toy`, `document` |
| `emotes` | `none`, `question`, `excl`, `wtf`, `sweat`, `anger`, `heart`, `stars`, `sparkle`, `music`, `idea`, `sleep`, `rainbow`, `ghost`, `skull`, `scream`, `target`, `boom`, `fire`, `brokenHeart`, `teardrop`, `gasp` |

**Trayectorias.** En `blocking` usa `{"visible":false}` para ocultar. Para caminar usa `{"manual":true,"x":-2,"z":0,"endX":1,"endZ":0.2}`. X va de −5 a 5 y Z de −1.22 a 2.96. En exteriores, el tablero de edición limita Z a −0.8…0.2. Especifica ambos extremos, iguálalos si está quieto y repite el destino al comienzo del siguiente plano. La marcha acelera y frena. `angles` en `auto` sigue la ruta. Para correr usa `runLeft` o `runRight`. `jump` produce un salto por plano. La separación automática ayuda al cruzarse, pero un personaje aún puede tapar a otro en cámara. Revisa muebles, puertas y cruces desde un ángulo oblicuo.

**Capas.** Usa `layers` por plano o `events` con `type:"actorLayer"`, `actor`, `start` y `end` para combinar `locomotion`, `upperAction`, `expression`, `prop`, `emote`, `intensity` de 0.2 a 2 y `lookAt` (ID de actor u objeto, `"camera"` o [x,z]). Para apuntar a una posición deja `angles` en `auto`. Usa `null` para un actor sin capa. `locomotion` y `upperAction` reutilizan los códigos de la tabla actions; no inventes un vocabulario aparte. Para locomotion prioriza auto, idle, right, left, runRight, runLeft, limp, sneak, sneakLeft, sit, standUp, crouch, lean, kneel, jump y ride según escena. Los movimientos right/left/runRight/runLeft/limp/sneak/sneakLeft son los que originan desplazamiento horizontal; usa moveTo/moveFrom para destino explícito. Para upperAction usa gestos de torso/brazos (talk, point, wave, think, crossed, shock, laugh, handsOnHead, readPhone, typePhone, readPaper, openDrawer, searchPocket, serveFood, playGuitar, facepalm, shrug, dramaticGasp, doubleTake, etc.); no mueve al actor por sí solo. Ambos campos admiten null. El código no impone dos listas separadas: la semántica y combinación se comprueban en el rig.

| Campo | Códigos admitidos |
|---|---|
| `headAction` | `nod`, `shake`, `lookUp`, `lookDown`, `tiltLeft`, `tiltRight` |
| `torsoAction` | `leanForward`, `leanBack`, `slouch`, `tense` |

#### Transiciones de postura y expresión

En **Historia → Transición de personajes** ajusta los tiempos en el plano que recibe el cambio. Se aplican a todo el reparto y a las entradas y salidas de capas de actuación. Ambos campos se expresan en segundos, de 0 a 1.5. Usa 0 para un cambio inmediato.

| Campo del plano | Valor inicial | Qué cambia |
|---|---|---|
| `poseSeconds` | 0.32 | Brazos, torso, postura y piernas |
| `faceSeconds` | 0.24 | Cejas, párpados, mirada, rubor y boca |

Para una sorpresa rápida prueba `"poseSeconds":0.17,"faceSeconds":0.13`. Para una sonrisa gradual prueba `"poseSeconds":0.54,"faceSeconds":0.48`. Mantén seguidos los planos en el mismo lugar. En tomas muy breves el editor acorta la transición para alcanzar la pose final. Cambiar de lugar, ocultar al personaje o cambiar de asiento o anclaje interrumpe la mezcla. El audio con sincronización labial dirige la boca. Las transiciones de cámara e imagen usan campos diferentes.

[Proyecto de ejemplo con ocho poses](demos/transiciones.json) · [Secuencia de fotogramas](demos/transiciones.png)

### 3. Barrio y escenarios

Elige `"setting":"laia"` con `place` de 0 a 11. En cada plano indica el número `zone` y `space`. Pasa de la fachada `outside` al interior `inside` con un corte en la misma zona.

| zone | Lugar | inside |
|---|---|---|
| 0 | Colmado Laia | Mostrador |
| 1 | Iglesia Fuente de Liberación Central | Templo |
| 2 | Ferretería Fernández Cuevas | Tienda |
| 3 | Colmado Altura y Clase | Área de dominó |
| 4 | Kanajo | Comedor |
| 5 | Casa · C. M4 | Sala |
| 6 | Parque y Cancha · C. 1ª | Glorieta |
| 7 | Barbería El Corte · C. 2da | Barbería |
| 8 | Salón Bella · C. M6 | Salón |
| 9 | Café La Esquina · Las Torres | Cafetería |
| 10 | Parada de Guaguas · C. 22 | Oficina |
| 11 | Callejón Norte · C. 1ª | Estudio |

En la casa de la zona 5 también existen `kitchen` y `bedroom`. Usa `zone:-1` para heredar el escenario general. Para un punto del mapa selecciona `zone:-1`, `space:"outside"`, `mapPoint:[468,336]` y `mapYaw` en grados entre −180 y 180. Los límites de la imagen son X 10–796 e Y 10–581. `map` y `fly` son vistas aéreas del barrio.

**Otros mundos y habitaciones personalizadas (V3).** `setting` acepta `laia`, `barrio`, `downtown`, `costero` y los arquetipos siguientes. Para elegir otro mundo por plano usa `world`, que tiene prioridad sobre `zone`. También admite el ID de una entrada de `worlds` con `id`, `name`, `archetype`, `inside`, `dimensions` (`{w,h,d}`), `material` (`matte`, `glossy`, `metal`, `wood`, `stone`), `roomLight` (`{color,intensity,x,y,z}`), `floorColor`, `wallColor`, `accentColor`, `skyColor`, `doors` (puertas de estructura), `furniture` (muebles con anclajes automáticos) y hasta 80 elementos en `props`. Cada elemento de decorado admite `shape` (box, cylinder, cone o sphere), `x,y,z`, `w,h,d`, `color` y `rotY`. Usa `objects` para elementos interactivos, puertas funcionales (`useDoor`), objetos compuestos con `parts` o sprites personalizados con `sprite`.

| Campo | Códigos admitidos |
|---|---|
| `world` | `casaCrisExt`, `casaCrisInt`, `casaCiwaExt`, `casaCiwaInt`, `casaJabreuExt`, `estudioJabreuInt`, `parqueCancha`, `paseoBarrio`, `carroConchoInt`, `guaguaInt`, `restauranteExt`, `restauranteComedor`, `restauranteCocina`, `restauranteAlmacen`, `fightClub`, `rooftop`, `warehouse`, `hospital`, `school`, `police`, `office`, `abandoned`, `lab`, `highway`, `beach`, `forest`, `mountain`, `tunnel`, `castle`, `fantasy`, `bedroom`, `kitchenWorld`, `livingRoom`, `patio`, `workshop`, `street`, `alley`, `shop`, `supermarket`, `prison`, `hotel`, `bathroom`, `gym`, `restaurant`, `bank`, `courtroom`, `subway`, `carInterior`, `busInterior`, `airplane`, `ship`, `library`, `cinema`, `club`, `garage`, `cave`, `river`, `desert`, `hell`, `heaven`, `dimension`, `custom` |
| `actionMode` | `off`, `duel`, `crossfire`, `ambush`, `tactical` |

### 4. Cámaras

Presenta el lugar con `establishing`, usa `duo` para el grupo, `speaker` para quien habla y `otsLeft` o `otsRight` para el diálogo. `director` elige planos automáticamente y `sitcom` dirige conversaciones con plano/contraplano (eje 180°), corte a `reaction` en remates y plano general cuando hay entradas o acciones físicas simultáneas (además activa reacciones sutiles del oyente, controlables con `autoReact`). Para aislar un personaje usa `one`, `two` o `actor2` a `actor7` según su índice. No enfoques actores ocultos. one=índice 0, two=1, actor2=2 (tercero) hasta actor7=7 (octavo); solo si existe el actor.

| Campo | Códigos admitidos |
|---|---|
| `camera` | `free`, `director`, `sitcomMaster`, `sitcomTwo`, `sitcomThree`, `sitcomSingle`, `sitcomReaction`, `sitcomOTS`, `sitcomInsert`, `sitcom`, `auto`, `map`, `fly`, `aerialOrbit`, `aerialSweep`, `aerialTop`, `extremeWide`, `establishing`, `wide`, `duo`, `american`, `medium`, `diagLeft`, `diagRight`, `left`, `right`, `otsLeft`, `otsRight`, `back`, `high`, `bird`, `low`, `worm`, `dutch`, `pov`, `security`, `follow`, `followVehicle`, `followObject`, `detail`, `ecu`, `speaker`, `reaction`, `twoShotTight`, `dialogueCycle`, `faceDetail`, `handDetail`, `silhouetteWide`, `one`, `two`, `actor2`, `actor3`, `actor4`, `actor5`, `actor6`, `actor7` |
| `move` | `still`, `smart`, `push`, `pull`, `dollyZoom`, `tracking`, `truckLeft`, `truckRight`, `craneLeft`, `craneRight`, `pan`, `panLeft`, `panRight`, `craneUp`, `craneDown`, `orbit`, `orbitRev`, `handheld` |

En planos convencionales ajusta `zoom` 0.7–1.6, `camYaw` −180 a 180, `camPitch` −35 a 45 y `camRoll` −20 a 20 en grados. `autoFrame` ayuda a mantener los actores dentro del cuadro. Revisa el resultado especialmente en vertical. `frameMode` admite `auto`, `face`, `fullBody`, `group` y `object`. Para enfocar un objeto usa `camera:"detail"` con `focusObject` y su ID.

**Cámara libre.** Usa `camera:"free"` y `rig`. Define el encuadre inicial en `a` y el final en `b`. Activa `animate:true` para interpolar. El giro sigue el arco corto. Si incluyes `b`, especifica todos los valores que quieras conservar. `follow` vale −2 para centro fijo, −1 para centro del grupo visible o un índice de actor. En seguimiento `x` y `z` son desplazamientos relativos. `fit:true` ayuda a incluir al reparto.

| Campo de a y b | Rango y significado |
|---|---|
| yaw | −180…180°, 0 frente, ±90 lateral y 180 reverso |
| pitch, roll | Elevación −38…83° e inclinación −30…30° |
| radius, fov | Distancia 1…21 y campo de visión 20…90° |
| x, y, z | Centro horizontal −10…10, altura 0.15…6 y profundidad −5…8 |

### 5. Objetos interactivos, manos, entregas y continuidad

Para un objeto decorativo de mano en un solo plano usa la lista `props`. Para un objeto con continuidad narrativa (que cambia de dueño, se guarda, se saca, se pierde y otro personaje lo encuentra) usa una sola entrada en `objects` con `id`, `type`, `owner` (actor o −1 en el suelo) y opcionalmente `hand` (`"right"`, `"left"` o `"auto"`) y `containerId` (si empieza guardado dentro de una mochila, caja o gaveta). Un actor puede sostener **dos objetos a la vez**, uno en la mano izquierda y otro en la mano derecha.

- En el escenario coloca `x` de −6 a 6, `y` de 0 a 4 y `z` de −3.5 a 4. `zone:-1` y `space:"any"` permiten varios lugares. Para mantenerlo en una sola habitación especifica ambos (o `world`). `state` admite `intact`, `open`, `closed`, `hidden`, `broken`, `occupied`, `stored` y `consumed`.
- **Acciones coherentes por tipo:** cada objeto del catálogo admite solo las acciones que tienen sentido físico (`pickup`, `drop`, `give`, `store`, `retrieve`, `switchHand`, `open`, `close`, `consume`, `break`, `turnOn`, `turnOff`, `lock`, `unlock`, `occupy`, `vacate`, `useDoor`). Por ejemplo, un mueble (`sofa`, `bed`, `stretcher`, `shelf`) se ocupa pero no se agarra, y una bebida o alimento se consume pero unas llaves no.
- **Guardar y sacar:** `store` guarda un objeto en el bolsillo del personaje o dentro de un contenedor (`containerId`, p. ej. `backpack`, `purse`, `shoppingBag`, `cardboardBox`, `toolbox`, `instrumentCase`, `cashRegister`, `wardrobe`, `trashCan`). `retrieve` lo saca de nuevo a la mano (`hand: "left"` o `"right"`). `switchHand` pasa un objeto de una mano a la otra.
- **Entregas y extravíos persistentes:** `give` transfiere la propiedad de `actor` a `to` (con `hand` opcional para la mano receptora) con animación de contacto (±0.85 s). `drop` suelta el objeto con caída por gravedad y fija su ubicación exacta (`zone`, `space`, `setting`, `world`) hasta que otro personaje haga `pickup`, evitando apariciones o desapariciones mágicas.
- Programa los cambios persistentes en `events` con `id`, `type`, `at` en segundos absolutos y `objectId` cuando corresponda. Las interacciones de objetos también se pueden escribir en `captions[].interactions`. No dupliques un evento en los dos sitios. En eventos globales puedes usar `after` con el ID de un evento anterior y `delay` desde su final, sin `at` ni `start`.
- `moveObject` usa `at`, `end`, `x,y,z` y `endX,endY,endZ`; opcionalmente `yaw` y `endYaw` en grados (giro por arco corto). Las sillas modulares pueden desplazarse y girarse antes de ocuparlas; el anclaje sentado usa su centro, altura y orientación actual. No es todavía arrastre automático con manos ni reposicionamiento de sillas fijas del escenario. `hide`, `show`, `open`, `close`, `break`, `occupy` y `vacate` cambian el estado. `changeOutfit` requiere `actor` y los atributos de vestuario que cambian. Un evento de tipo `actorLayer` o `crowd` debe tener duración con `start,end` o `at,duration`.

#### Biblioteca de objetos interactivos (7 categorías narrativas, ejemplos; tabla exhaustiva en la sección 8)

| Categoría | Códigos en `objects[].type` |
|---|---|
| Personales | `phone`, `keys`, `wallet`, `money`, `card`, `backpack`, `purse`, `bag`, `glassesProp`, `capProp`, `watchProp`, `umbrella`, `headphones` |
| Casa | `drawerCabinet`, `door`, `windowObj`, `sofa`, `bed`, `chair`, `table`, `fridge`, `tv`, `remote`, `fan`, `lamp`, `outlet`, `broom`, `bucket`, `clothes`, `towel` |
| Colmado | `domino`, `creditBook`, `pencil`, `cashRegister`, `shoppingBag`, `bottle`, `can`, `bread`, `cannedFood`, `box`, `shelf`, `waterJug` |
| Restaurante | `tray`, `menu`, `plate`, `cutlery`, `glass`, `cup`, `pitcher`, `napkin`, `apron`, `pot`, `pan`, `bottle`, `receipt`, `posTerminal` |
| Música y estudio | `guitar`, `mic`, `micStand`, `midiKeyboard`, `computer`, `laptop`, `studioMonitor`, `cables`, `audioInterface`, `sheetMusic`, `instrumentCase` |
| Hospital y gimnasio | `thermometer`, `stethoscope`, `medicine`, `stretcher`, `wheelchair`, `medicalChart`, `dumbbell`, `barbell`, `weightBench`, `waterBottle` |
| Calle | `bench`, `trashCan`, `trafficCone`, `streetPole`, `trafficSign`, `cardboardBox`, `toolbox`, `wrench` (y vehículos `motorcycle`, `car`, `bicycle` en `vehicles`) |

#### Objetos del hogar

Añade los modelos de escenario en `objects` en la raíz del proyecto. Cada uno necesita un `id` único, `type`, `zone`, `space` y posición `x`, `y`, `z`. La base se coloca en `y: 0.15` para el piso y en `y: 1.28` sobre un `counter` colocado en ese piso. Admite `color` hexadecimal, `scale` de 0.3 a 2 y `yaw` de −180 a 180 grados. En cambio, `objects[].parts[].rotY` y `worlds[].props[].rotY` usan RADIANES (1.5708 = 90 grados). `vehicles[].yaw` y `vehicleMove.yaw` usan RADIANES. `rig.a` / `rig.b`, `camYaw` y `mapYaw` usan GRADOS; los turns del rig unificado usan RADIANES relativos a cámara. Estos objetos permanecen en el escenario y no se llevan en la mano.

| Modelos | Controles disponibles |
|---|---|
| stove, washer, microwave, riceCooker | Abrir, cerrar, encender y apagar |
| fridge, pot | Abrir y cerrar |
| fan, tv, waterDispenser, blender, coffeeMaker | Encender y apagar |
| dishRack, fruitBowl, gasTank | Decoración |

El estado inicial admite `powered: true` y `state: "open"`. Para animar usa eventos con `at` en segundos absolutos. Reserva 0.55 segundos por apertura o cierre. El microondas y la lavadora suspenden su funcionamiento con la puerta abierta. En un plano usa `"camera":"detail","focusObject":"lavadora_1"` para encuadrar el aparato. Este fragmento se integra en la raíz del proyecto.

```json
{
  "objects": [
    {"id":"lavadora_1","type":"washer","zone":5,"space":"inside","x":-2.6,"y":0.15,"z":0.65}
  ],
  "events": [
    {"type":"open","objectId":"lavadora_1","at":0},
    {"type":"close","objectId":"lavadora_1","at":2},
    {"type":"turnOn","objectId":"lavadora_1","at":2.6},
    {"type":"turnOff","objectId":"lavadora_1","at":5}
  ]
}
```

El proyecto [Hogar](demos/hogar.json) muestra los 14 modelos, uno por toma.

### 6. Muebles y vehículos

Usa `anchors` por plano, con una entrada por actor, por ejemplo `["sofa_left",null]`. En la casa prueba `sofa_left`, `sofa_center`, `sofa_right`, `sofa_lie` en la sala, `bed` y `bed_edge` en el dormitorio, `counter` y `stove` en la cocina. También puedes anclar a un mueble modular usando su ID. Para ajustar una postura usa `{"target":"sofa_left","mode":"sit","dx":0,"dz":0}`. Deja la acción en `auto` para adoptar la postura. Usa `anchor` con `actor` y `anchorId` y después `releaseAnchor` en los eventos globales para mantenerla entre tomas. Verifica el espacio libre al cambiar de habitación.

| Campo | Códigos admitidos |
|---|---|
| `Muebles` | `bed`, `sofa`, `chair`, `plasticChair`, `stool`, `bench`, `table`, `desk`, `counter`, `workbench`, `stretcher`, `wheelchair`, `weightBench` |
| `mode` | `sit`, `lie`, `lean`, `stand` |

`drawerCabinet` es un mueble interactivo en objects[].type (cajón open/close, colisión y almacenamiento cuando corresponda); no pertenece al registro modularFurniture de anclajes automáticos que muestra la fila Muebles. No lo uses como anclaje de asiento. `domino` es tanto objeto como prop manipulable.

En `vehicles` añade por ejemplo `{"id":"moto","type":"motorcycle","driver":"tito","passengers":["luna"],"x":-4,"z":0.4,"yaw":1.57,"lights":true}`. La orientación inicial de vehículos se mide en **radianes**. La bicicleta admite un ocupante, la moto y la pasola dos, el pickup tres, el carro, taxi, patrulla y SUV cuatro, el `carroConcho` siete (1 chofer + 2 pasajeros delante + 4 atrás), y la `guagua` / `bus` ocho (chofer + cobrador en la puerta + 6 pasajeros). El asiento 0 es el del conductor. Deja libre el asiento antes de subir a otra persona.

Usa `vehicleId` en los eventos. Ejemplo de desplazamiento dentro del plano exterior, `{"id":"viaje","type":"vehicleMove","vehicleId":"moto","at":1,"end":5,"endX":4,"endZ":0.4}`. Para subir, bajar o encender las luces usa `boardVehicle` con `actor,seat`, `exitVehicle` con `actor` o `vehicleLights` con `lights` booleano. Baja a los ocupantes antes de pasar a un interior. Para seguir el vehículo usa `camera:"followVehicle"` con `focusVehicle:"moto"`.

**Motocicleta Cartoon9 (rig anatómico v1):** utiliza los anclajes físicos del asiento, dos reposapiés por persona y los dos puños del guía del conductor. El pasajero conserva las manos independientes; no agarra el guía. El cuerpo sigue el giro de la moto aunque el plano pida otro ángulo, y las piernas se ordenan por profundidad en relación con el chasis 3D. El modelo redondeado está inspirado en los dibujos originales de Jabreu de 2024. Probado con conductor y pasajero en varios ángulos, parados y en marcha. Usa `actions:["ride","ride"]` o `auto`, sin obligar a los actores a mirar a cámara. `boardVehicle` y `exitVehicle` aún cambian de estado instantáneamente: no prometen una transición animada de subir/bajar. Otros vehículos conservan su implementación anterior.

### 7. Ambiente, ritmo y sonido

- `lightTo` interpola desde una luz explícita. `fade` va de 0 a 1 s y `transitionDur` de 0.08 a 1.2 s. `blur`, `dof` y `sceneShake` van de 0 a 1. `timeScale` 0.2–2.5 afecta a la animación visual, sin reescribir las marcas del guion ni retimar el audio.
- `crowdOn` y `trafficOn` permiten ocultar el fondo. `crowdDensity` 0–1, `crowdSpeed` 0.2–3 y `crowdFocus` ("actors" o X de −10 a 10) controlan extras. Un evento `crowd` usa `mode`, `speed`, `density` y `focus`. `idleMode` controla al reparto principal.
- En `fx` escribe una lista de efectos con `type,start,end`. Para pantalla usa `x,y` de 0 a 1. Para fijar un efecto a una posición 3D usa `worldPos:[x,y,z]`. Opcionales `scale`, `intensity` 0.1–2 y `color`. Para coreografía usa `combat` como lista con `attacker`, `defender`, `move`, `start`, `end`, `defense` (block, dodge, parry o hit), `knockback` 0–4.5 y `color`.
- Un `sfx` y un `ambience` por plano, con `sfxGain` y `ambienceGain` 0–1.5. Hay 424 muestras locales CC0. Para pedir una concreta copia el código completo de `sfx` en el catálogo, por ejemplo `sample:field/dog`. [Banco de sonidos](assets/sfx-library/manifest.json).
- `voiceGain` 0.2–2 y `voiceStyle` pertenecen al plano. `characters[].voice` acepta `uri` (cadena vacía si se desconoce), `pitch` 0.6–1.6, `rate` 0.7–1.4, `fx` y `profile`. `dubTts:true` permite la voz del navegador durante la reproducción sin clip. Para generar doblaje local usa **Abrir-Editor-Con-Voces.cmd** y los perfiles instalados. Un perfil `ref-*` requiere una referencia autorizada registrada. No inventes su ID. [Manual de voces](VOICE-ENGINE.md).
- Para sincronizar audio adjunto, usa `lipSyncOffset` de −0.5 a 0.5 s y `audioMarkers` con `id,time,label`. Los marcadores ayudan a montar, no sustituyen los eventos. El modo de sincronización por audio utiliza la pista cargada y los visemas calculados por el editor.

| Campo | Códigos admitidos |
|---|---|
| `voice.fx` | `none`, `phone`, `echo`, `robot` |
| `voice.profile` | `auto`, `studio-neutral`, `studio-grave`, `studio-aguda`, `studio-calma`, `studio-clara`, `ref-*` |
| `voiceStyle` | `normal`, `whisper`, `shout`, `inner`, `offscreen`, `phone` |

### 8. Catálogo de referencia

Usa exactamente estos códigos. Los nombres de la izquierda identifican el campo o el contexto. Los efectos de sonido indicados aquí son los preajustes. Las muestras individuales se consultan en el catálogo externo.

| Campo | Códigos admitidos |
|---|---|
| `light` | `auto`, `day`, `dawn`, `warm`, `overcast`, `night`, `off`, `dramatic`, `horror`, `neon`, `emergency`, `backlight` |
| `weather` | `clear`, `rain`, `storm`, `snow`, `wind`, `fog` |
| `filter` | `none`, `pastel`, `dreamy`, `melancholy`, `goldenHour`, `tealOrange`, `thermal`, `vhs`, `horror`, `nightVision`, `cinema`, `warm`, `cold`, `noir`, `sepia`, `speed`, `security` |
| `textStyle` | `subtitle`, `bubble`, `card` |
| `transition` | `cut`, `fade`, `flash`, `whipLeft`, `whipRight`, `wipeLeft`, `wipeRight`, `iris`, `starWipe`, `circlePop`, `bloodWipe`, `staticCut`, `slashCut`, `shatter`, `dissolve`, `curtain`, `glitchCut` |
| `blurMode` | `none`, `soft`, `radial`, `motion`, `depth` |
| `crowdMode` | `normal`, `auto`, `gossip`, `watch`, `run`, `panic`, `shock`, `cheer`, `protest`, `scatter` |
| `crowdType` | `mixed`, `kids`, `adults`, `families`, `passengers`, `spectators` |
| `ambience` | `none`, `city`, `rain`, `night`, `wind`, `indoor`, `tension`, `park`, `motorbike`, `truck`, `train` |
| `sfx` | `none`, `pop`, `boing`, `whoosh`, `hit`, `gunshot`, `burst`, `ricochet`, `struggle`, `animeClash`, `flashStep`, `powerAura`, `glass`, `door`, `footstep`, `heartbeat`, `siren`, `thunder`, `horn`, `bell`, `dramatic`, `applause`, `crowdMurmur`, `crowdGasp`, `crowdPanic`, `heavyHit`, `slash`, `drawWeapon`, `reload`, `metalClash`, `bodyFall`, `explosion`, `bigExplosion`, `concreteHit`, `woodHit`, `woodBreak`, `metalHit`, `footstepWood`, `footstepGrass`, `footstepCarpet`, `doorOpen`, `knock`, `creak`, `metalLatch`, `coin`, `paper`, `fabric`, `typing`, `alarm`, `dog`, `birds`, `motorbike`, `truck`, `train`, `laugh`, `scratch`, `question`, `error`, `notification`, `laser`, `laserHeavy`, `digital`, `computer`, `sample:impact-sounds/footstep_carpet_000`, `sample:impact-sounds/footstep_carpet_001`, `sample:impact-sounds/footstep_carpet_002`, `sample:impact-sounds/footstep_carpet_003`, `sample:impact-sounds/footstep_carpet_004`, `sample:impact-sounds/footstep_concrete_000`, `sample:impact-sounds/footstep_concrete_001`, `sample:impact-sounds/footstep_concrete_002`, `sample:impact-sounds/footstep_concrete_003`, `sample:impact-sounds/footstep_concrete_004`, `sample:impact-sounds/footstep_grass_000`, `sample:impact-sounds/footstep_grass_001`, `sample:impact-sounds/footstep_grass_002`, `sample:impact-sounds/footstep_grass_003`, `sample:impact-sounds/footstep_grass_004`, `sample:impact-sounds/footstep_snow_000`, `sample:impact-sounds/footstep_snow_001`, `sample:impact-sounds/footstep_snow_002`, `sample:impact-sounds/footstep_snow_003`, `sample:impact-sounds/footstep_snow_004`, `sample:impact-sounds/footstep_wood_000`, `sample:impact-sounds/footstep_wood_001`, `sample:impact-sounds/footstep_wood_002`, `sample:impact-sounds/footstep_wood_003`, `sample:impact-sounds/footstep_wood_004`, `sample:impact-sounds/impactBell_heavy_000`, `sample:impact-sounds/impactBell_heavy_001`, `sample:impact-sounds/impactBell_heavy_002`, `sample:impact-sounds/impactBell_heavy_003`, `sample:impact-sounds/impactBell_heavy_004`, `sample:impact-sounds/impactGeneric_light_000`, `sample:impact-sounds/impactGeneric_light_001`, `sample:impact-sounds/impactGeneric_light_002`, `sample:impact-sounds/impactGeneric_light_003`, `sample:impact-sounds/impactGeneric_light_004`, `sample:impact-sounds/impactGlass_heavy_000`, `sample:impact-sounds/impactGlass_heavy_001`, `sample:impact-sounds/impactGlass_heavy_002`, `sample:impact-sounds/impactGlass_heavy_003`, `sample:impact-sounds/impactGlass_heavy_004`, `sample:impact-sounds/impactGlass_light_000`, `sample:impact-sounds/impactGlass_light_001`, `sample:impact-sounds/impactGlass_light_002`, `sample:impact-sounds/impactGlass_light_003`, `sample:impact-sounds/impactGlass_light_004`, `sample:impact-sounds/impactGlass_medium_000`, `sample:impact-sounds/impactGlass_medium_001`, `sample:impact-sounds/impactGlass_medium_002`, `sample:impact-sounds/impactGlass_medium_003`, `sample:impact-sounds/impactGlass_medium_004`, `sample:impact-sounds/impactMetal_heavy_000`, `sample:impact-sounds/impactMetal_heavy_001`, `sample:impact-sounds/impactMetal_heavy_002`, `sample:impact-sounds/impactMetal_heavy_003`, `sample:impact-sounds/impactMetal_heavy_004`, `sample:impact-sounds/impactMetal_light_000`, `sample:impact-sounds/impactMetal_light_001`, `sample:impact-sounds/impactMetal_light_002`, `sample:impact-sounds/impactMetal_light_003`, `sample:impact-sounds/impactMetal_light_004`, `sample:impact-sounds/impactMetal_medium_000`, `sample:impact-sounds/impactMetal_medium_001`, `sample:impact-sounds/impactMetal_medium_002`, `sample:impact-sounds/impactMetal_medium_003`, `sample:impact-sounds/impactMetal_medium_004`, `sample:impact-sounds/impactMining_000`, `sample:impact-sounds/impactMining_001`, `sample:impact-sounds/impactMining_002`, `sample:impact-sounds/impactMining_003`, `sample:impact-sounds/impactMining_004`, `sample:impact-sounds/impactPlank_medium_000`, `sample:impact-sounds/impactPlank_medium_001`, `sample:impact-sounds/impactPlank_medium_002`, `sample:impact-sounds/impactPlank_medium_003`, `sample:impact-sounds/impactPlank_medium_004`, `sample:impact-sounds/impactPlate_heavy_000`, `sample:impact-sounds/impactPlate_heavy_001`, `sample:impact-sounds/impactPlate_heavy_002`, `sample:impact-sounds/impactPlate_heavy_003`, `sample:impact-sounds/impactPlate_heavy_004`, `sample:impact-sounds/impactPlate_light_000`, `sample:impact-sounds/impactPlate_light_001`, `sample:impact-sounds/impactPlate_light_002`, `sample:impact-sounds/impactPlate_light_003`, `sample:impact-sounds/impactPlate_light_004`, `sample:impact-sounds/impactPlate_medium_000`, `sample:impact-sounds/impactPlate_medium_001`, `sample:impact-sounds/impactPlate_medium_002`, `sample:impact-sounds/impactPlate_medium_003`, `sample:impact-sounds/impactPlate_medium_004`, `sample:impact-sounds/impactPunch_heavy_000`, `sample:impact-sounds/impactPunch_heavy_001`, `sample:impact-sounds/impactPunch_heavy_002`, `sample:impact-sounds/impactPunch_heavy_003`, `sample:impact-sounds/impactPunch_heavy_004`, `sample:impact-sounds/impactPunch_medium_000`, `sample:impact-sounds/impactPunch_medium_001`, `sample:impact-sounds/impactPunch_medium_002`, `sample:impact-sounds/impactPunch_medium_003`, `sample:impact-sounds/impactPunch_medium_004`, `sample:impact-sounds/impactSoft_heavy_000`, `sample:impact-sounds/impactSoft_heavy_001`, `sample:impact-sounds/impactSoft_heavy_002`, `sample:impact-sounds/impactSoft_heavy_003`, `sample:impact-sounds/impactSoft_heavy_004`, `sample:impact-sounds/impactSoft_medium_000`, `sample:impact-sounds/impactSoft_medium_001`, `sample:impact-sounds/impactSoft_medium_002`, `sample:impact-sounds/impactSoft_medium_003`, `sample:impact-sounds/impactSoft_medium_004`, `sample:impact-sounds/impactTin_medium_000`, `sample:impact-sounds/impactTin_medium_001`, `sample:impact-sounds/impactTin_medium_002`, `sample:impact-sounds/impactTin_medium_003`, `sample:impact-sounds/impactTin_medium_004`, `sample:impact-sounds/impactWood_heavy_000`, `sample:impact-sounds/impactWood_heavy_001`, `sample:impact-sounds/impactWood_heavy_002`, `sample:impact-sounds/impactWood_heavy_003`, `sample:impact-sounds/impactWood_heavy_004`, `sample:impact-sounds/impactWood_light_000`, `sample:impact-sounds/impactWood_light_001`, `sample:impact-sounds/impactWood_light_002`, `sample:impact-sounds/impactWood_light_003`, `sample:impact-sounds/impactWood_light_004`, `sample:impact-sounds/impactWood_medium_000`, `sample:impact-sounds/impactWood_medium_001`, `sample:impact-sounds/impactWood_medium_002`, `sample:impact-sounds/impactWood_medium_003`, `sample:impact-sounds/impactWood_medium_004`, `sample:rpg-audio/beltHandle1`, `sample:rpg-audio/beltHandle2`, `sample:rpg-audio/bookClose`, `sample:rpg-audio/bookFlip1`, `sample:rpg-audio/bookFlip2`, `sample:rpg-audio/bookFlip3`, `sample:rpg-audio/bookOpen`, `sample:rpg-audio/bookPlace1`, `sample:rpg-audio/bookPlace2`, `sample:rpg-audio/bookPlace3`, `sample:rpg-audio/chop`, `sample:rpg-audio/cloth1`, `sample:rpg-audio/cloth2`, `sample:rpg-audio/cloth3`, `sample:rpg-audio/cloth4`, `sample:rpg-audio/clothBelt`, `sample:rpg-audio/clothBelt2`, `sample:rpg-audio/creak1`, `sample:rpg-audio/creak2`, `sample:rpg-audio/creak3`, `sample:rpg-audio/doorClose_1`, `sample:rpg-audio/doorClose_2`, `sample:rpg-audio/doorClose_3`, `sample:rpg-audio/doorClose_4`, `sample:rpg-audio/doorOpen_1`, `sample:rpg-audio/doorOpen_2`, `sample:rpg-audio/drawKnife1`, `sample:rpg-audio/drawKnife2`, `sample:rpg-audio/drawKnife3`, `sample:rpg-audio/dropLeather`, `sample:rpg-audio/footstep00`, `sample:rpg-audio/footstep01`, `sample:rpg-audio/footstep02`, `sample:rpg-audio/footstep03`, `sample:rpg-audio/footstep04`, `sample:rpg-audio/footstep05`, `sample:rpg-audio/footstep06`, `sample:rpg-audio/footstep07`, `sample:rpg-audio/footstep08`, `sample:rpg-audio/footstep09`, `sample:rpg-audio/handleCoins`, `sample:rpg-audio/handleCoins2`, `sample:rpg-audio/handleSmallLeather`, `sample:rpg-audio/handleSmallLeather2`, `sample:rpg-audio/knifeSlice`, `sample:rpg-audio/knifeSlice2`, `sample:rpg-audio/metalClick`, `sample:rpg-audio/metalLatch`, `sample:rpg-audio/metalPot1`, `sample:rpg-audio/metalPot2`, `sample:rpg-audio/metalPot3`, `sample:sci-fi-sounds/computerNoise_000`, `sample:sci-fi-sounds/computerNoise_001`, `sample:sci-fi-sounds/computerNoise_002`, `sample:sci-fi-sounds/computerNoise_003`, `sample:sci-fi-sounds/doorClose_000`, `sample:sci-fi-sounds/doorClose_001`, `sample:sci-fi-sounds/doorClose_002`, `sample:sci-fi-sounds/doorOpen_000`, `sample:sci-fi-sounds/doorOpen_001`, `sample:sci-fi-sounds/doorOpen_002`, `sample:sci-fi-sounds/engineCircular_000`, `sample:sci-fi-sounds/engineCircular_001`, `sample:sci-fi-sounds/engineCircular_002`, `sample:sci-fi-sounds/engineCircular_003`, `sample:sci-fi-sounds/engineCircular_004`, `sample:sci-fi-sounds/explosionCrunch_000`, `sample:sci-fi-sounds/explosionCrunch_001`, `sample:sci-fi-sounds/explosionCrunch_002`, `sample:sci-fi-sounds/explosionCrunch_003`, `sample:sci-fi-sounds/explosionCrunch_004`, `sample:sci-fi-sounds/forceField_000`, `sample:sci-fi-sounds/forceField_001`, `sample:sci-fi-sounds/forceField_002`, `sample:sci-fi-sounds/forceField_003`, `sample:sci-fi-sounds/forceField_004`, `sample:sci-fi-sounds/impactMetal_000`, `sample:sci-fi-sounds/impactMetal_001`, `sample:sci-fi-sounds/impactMetal_002`, `sample:sci-fi-sounds/impactMetal_003`, `sample:sci-fi-sounds/impactMetal_004`, `sample:sci-fi-sounds/laserLarge_000`, `sample:sci-fi-sounds/laserLarge_001`, `sample:sci-fi-sounds/laserLarge_002`, `sample:sci-fi-sounds/laserLarge_003`, `sample:sci-fi-sounds/laserLarge_004`, `sample:sci-fi-sounds/laserRetro_000`, `sample:sci-fi-sounds/laserRetro_001`, `sample:sci-fi-sounds/laserRetro_002`, `sample:sci-fi-sounds/laserRetro_003`, `sample:sci-fi-sounds/laserRetro_004`, `sample:sci-fi-sounds/laserSmall_000`, `sample:sci-fi-sounds/laserSmall_001`, `sample:sci-fi-sounds/laserSmall_002`, `sample:sci-fi-sounds/laserSmall_003`, `sample:sci-fi-sounds/laserSmall_004`, `sample:sci-fi-sounds/lowFrequency_explosion_000`, `sample:sci-fi-sounds/lowFrequency_explosion_001`, `sample:sci-fi-sounds/slime_000`, `sample:sci-fi-sounds/slime_001`, `sample:sci-fi-sounds/spaceEngineLarge_000`, `sample:sci-fi-sounds/spaceEngineLarge_001`, `sample:sci-fi-sounds/spaceEngineLarge_002`, `sample:sci-fi-sounds/spaceEngineLarge_003`, `sample:sci-fi-sounds/spaceEngineLarge_004`, `sample:sci-fi-sounds/spaceEngineLow_000`, `sample:sci-fi-sounds/spaceEngineLow_001`, `sample:sci-fi-sounds/spaceEngineLow_002`, `sample:sci-fi-sounds/spaceEngineLow_003`, `sample:sci-fi-sounds/spaceEngineLow_004`, `sample:sci-fi-sounds/spaceEngineSmall_000`, `sample:sci-fi-sounds/spaceEngineSmall_001`, `sample:sci-fi-sounds/spaceEngineSmall_002`, `sample:sci-fi-sounds/spaceEngineSmall_003`, `sample:sci-fi-sounds/spaceEngineSmall_004`, `sample:sci-fi-sounds/spaceEngine_000`, `sample:sci-fi-sounds/spaceEngine_001`, `sample:sci-fi-sounds/spaceEngine_002`, `sample:sci-fi-sounds/spaceEngine_003`, `sample:sci-fi-sounds/thrusterFire_000`, `sample:sci-fi-sounds/thrusterFire_001`, `sample:sci-fi-sounds/thrusterFire_002`, `sample:sci-fi-sounds/thrusterFire_003`, `sample:sci-fi-sounds/thrusterFire_004`, `sample:interface-sounds/back_001`, `sample:interface-sounds/back_002`, `sample:interface-sounds/back_003`, `sample:interface-sounds/back_004`, `sample:interface-sounds/bong_001`, `sample:interface-sounds/click_001`, `sample:interface-sounds/click_002`, `sample:interface-sounds/click_003`, `sample:interface-sounds/click_004`, `sample:interface-sounds/click_005`, `sample:interface-sounds/close_001`, `sample:interface-sounds/close_002`, `sample:interface-sounds/close_003`, `sample:interface-sounds/close_004`, `sample:interface-sounds/confirmation_001`, `sample:interface-sounds/confirmation_002`, `sample:interface-sounds/confirmation_003`, `sample:interface-sounds/confirmation_004`, `sample:interface-sounds/drop_001`, `sample:interface-sounds/drop_002`, `sample:interface-sounds/drop_003`, `sample:interface-sounds/drop_004`, `sample:interface-sounds/error_001`, `sample:interface-sounds/error_002`, `sample:interface-sounds/error_003`, `sample:interface-sounds/error_004`, `sample:interface-sounds/error_005`, `sample:interface-sounds/error_006`, `sample:interface-sounds/error_007`, `sample:interface-sounds/error_008`, `sample:interface-sounds/glass_001`, `sample:interface-sounds/glass_002`, `sample:interface-sounds/glass_003`, `sample:interface-sounds/glass_004`, `sample:interface-sounds/glass_005`, `sample:interface-sounds/glass_006`, `sample:interface-sounds/glitch_001`, `sample:interface-sounds/glitch_002`, `sample:interface-sounds/glitch_003`, `sample:interface-sounds/glitch_004`, `sample:interface-sounds/maximize_001`, `sample:interface-sounds/maximize_002`, `sample:interface-sounds/maximize_003`, `sample:interface-sounds/maximize_004`, `sample:interface-sounds/maximize_005`, `sample:interface-sounds/maximize_006`, `sample:interface-sounds/maximize_007`, `sample:interface-sounds/maximize_008`, `sample:interface-sounds/maximize_009`, `sample:interface-sounds/minimize_001`, `sample:interface-sounds/minimize_002`, `sample:interface-sounds/minimize_003`, `sample:interface-sounds/minimize_004`, `sample:interface-sounds/minimize_005`, `sample:interface-sounds/minimize_006`, `sample:interface-sounds/minimize_007`, `sample:interface-sounds/minimize_008`, `sample:interface-sounds/minimize_009`, `sample:interface-sounds/open_001`, `sample:interface-sounds/open_002`, `sample:interface-sounds/open_003`, `sample:interface-sounds/open_004`, `sample:interface-sounds/pluck_001`, `sample:interface-sounds/pluck_002`, `sample:interface-sounds/question_001`, `sample:interface-sounds/question_002`, `sample:interface-sounds/question_003`, `sample:interface-sounds/question_004`, `sample:interface-sounds/scratch_001`, `sample:interface-sounds/scratch_002`, `sample:interface-sounds/scratch_003`, `sample:interface-sounds/scratch_004`, `sample:interface-sounds/scratch_005`, `sample:interface-sounds/scroll_001`, `sample:interface-sounds/scroll_002`, `sample:interface-sounds/scroll_003`, `sample:interface-sounds/scroll_004`, `sample:interface-sounds/scroll_005`, `sample:interface-sounds/select_001`, `sample:interface-sounds/select_002`, `sample:interface-sounds/select_003`, `sample:interface-sounds/select_004`, `sample:interface-sounds/select_005`, `sample:interface-sounds/select_006`, `sample:interface-sounds/select_007`, `sample:interface-sounds/select_008`, `sample:interface-sounds/switch_001`, `sample:interface-sounds/switch_002`, `sample:interface-sounds/switch_003`, `sample:interface-sounds/switch_004`, `sample:interface-sounds/switch_005`, `sample:interface-sounds/switch_006`, `sample:interface-sounds/switch_007`, `sample:interface-sounds/tick_001`, `sample:interface-sounds/tick_002`, `sample:interface-sounds/tick_004`, `sample:interface-sounds/toggle_001`, `sample:interface-sounds/toggle_002`, `sample:interface-sounds/toggle_003`, `sample:interface-sounds/toggle_004`, `sample:ui-audio/click1`, `sample:ui-audio/click2`, `sample:ui-audio/click3`, `sample:ui-audio/click4`, `sample:ui-audio/click5`, `sample:ui-audio/mouseclick1`, `sample:ui-audio/mouserelease1`, `sample:ui-audio/rollover1`, `sample:ui-audio/rollover2`, `sample:ui-audio/rollover3`, `sample:ui-audio/rollover4`, `sample:ui-audio/rollover5`, `sample:ui-audio/rollover6`, `sample:ui-audio/switch1`, `sample:ui-audio/switch10`, `sample:ui-audio/switch11`, `sample:ui-audio/switch12`, `sample:ui-audio/switch13`, `sample:ui-audio/switch14`, `sample:ui-audio/switch15`, `sample:ui-audio/switch16`, `sample:ui-audio/switch17`, `sample:ui-audio/switch18`, `sample:ui-audio/switch19`, `sample:ui-audio/switch2`, `sample:ui-audio/switch20`, `sample:ui-audio/switch21`, `sample:ui-audio/switch22`, `sample:ui-audio/switch23`, `sample:ui-audio/switch24`, `sample:ui-audio/switch25`, `sample:ui-audio/switch26`, `sample:ui-audio/switch27`, `sample:ui-audio/switch28`, `sample:ui-audio/switch29`, `sample:ui-audio/switch3`, `sample:ui-audio/switch30`, `sample:ui-audio/switch31`, `sample:ui-audio/switch32`, `sample:ui-audio/switch33`, `sample:ui-audio/switch34`, `sample:ui-audio/switch35`, `sample:ui-audio/switch36`, `sample:ui-audio/switch37`, `sample:ui-audio/switch38`, `sample:ui-audio/switch4`, `sample:ui-audio/switch5`, `sample:ui-audio/switch6`, `sample:ui-audio/switch7`, `sample:ui-audio/switch8`, `sample:ui-audio/switch9`, `sample:field/truck`, `sample:field/typing`, `sample:field/thunder`, `sample:field/dog`, `sample:field/creak`, `sample:field/train`, `sample:field/siren`, `sample:field/birds`, `sample:field/glass`, `sample:field/laugh`, `sample:field/horn`, `sample:field/bell`, `sample:field/motorbike`, `sample:field/knock`, `sample:field/night`, `sample:field/wind`, `sample:field/alarm`, `sample:field/rain`, `sample:field/applause` |
| `fx[].type` | `fire`, `smoke`, `sparks`, `muzzleFlash`, `tracers`, `shellCasings`, `debris`, `dust`, `impactLines`, `speedLines`, `explosion`, `energy`, `portal`, `shockwave`, `glitch`, `magic`, `confetti`, `bubbles`, `sparkles`, `hearts`, `stars`, `rainbow`, `notes`, `petals`, `darkFog`, `flicker`, `vignettePulse`, `lightning`, `staticNoise`, `bloodDrip`, `shadowHands`, `bats`, `slash`, `laser`, `embers`, `lensFlare`, `sniperScope`, `bulletTime`, `smokeBomb`, `rosePetals`, `bokeh`, `sunbeams`, `rainDrops`, `flashbackGlow`, `spotlight` |
| `combat[].move` | `dash`, `combo`, `kick`, `uppercut`, `clash`, `parry`, `powerUp` |
| `vehicles[].type` | `motorcycle`, `scooter`, `bicycle`, `car`, `carroConcho`, `taxi`, `policeCar`, `suv`, `pickup`, `guagua`, `bus` |
| `objects[].type` | `fridge`, `stove`, `washer`, `microwave`, `fan`, `tv`, `waterDispenser`, `blender`, `riceCooker`, `coffeeMaker`, `pot`, `dishRack`, `fruitBowl`, `gasTank`, `phone`, `keys`, `wallet`, `money`, `card`, `backpack`, `purse`, `bag`, `glassesProp`, `capProp`, `watchProp`, `umbrella`, `headphones`, `chainProp`, `door`, `windowObj`, `sofa`, `bed`, `chair`, `plasticChair`, `table`, `remote`, `lamp`, `outlet`, `broom`, `bucket`, `clothes`, `towel`, `wardrobe`, `drawerCabinet`, `desk`, `counter`, `workbench`, `stool`, `lock`, `stairs`, `elevator`, `domino`, `creditBook`, `pencil`, `cashRegister`, `shoppingBag`, `bottle`, `can`, `bread`, `cannedFood`, `box`, `shelf`, `waterJug`, `tray`, `menu`, `plate`, `cutlery`, `glass`, `cup`, `pitcher`, `napkin`, `apron`, `pan`, `receipt`, `posTerminal`, `wine`, `food`, `apple`, `cake`, `icecream`, `lollipop`, `guitar`, `mic`, `micStand`, `midiKeyboard`, `computer`, `laptop`, `studioMonitor`, `cables`, `audioInterface`, `sheetMusic`, `instrumentCase`, `thermometer`, `stethoscope`, `medicine`, `stretcher`, `wheelchair`, `medicalChart`, `dumbbell`, `barbell`, `weightBench`, `waterBottle`, `medkit`, `clipboard`, `bench`, `trashCan`, `trafficCone`, `streetPole`, `trafficSign`, `cardboardBox`, `toolbox`, `wrench`, `torch`, `paper`, `ball`, `teddy`, `balloon`, `kite`, `gift`, `wand`, `book`, `crayon`, `magnifying`, `map`, `flower`, `star`, `chest`, `lantern`, `candle`, `knife`, `axe`, `skull`, `cross`, `grimoire`, `radio`, `tombstone`, `pumpkin`, `cauldron`, `rifle`, `katana`, `shield`, `grenade`, `bat`, `briefcase`, `detonator`, `barrel`, `crate`, `barricade`, `rose`, `ring`, `letter`, `photo`, `tissue`, `suitcase`, `bouquet`, `vase`, `cameraProp`, `trophy`, `cigarette`, `cigar`, `cigarBox`, `lighter`, `toy`, `document`, `custom` |
| `events[].type` | `turnOn`, `turnOff`, `actorLayer`, `reaction`, `interrupt`, `silence`, `cameraCut`, `crowd`, `audio`, `give`, `pickup`, `drop`, `moveObject`, `break`, `open`, `close`, `hide`, `show`, `occupy`, `vacate`, `store`, `retrieve`, `switchHand`, `consume`, `lock`, `unlock`, `useDoor`, `ageCharacter`, `changeOutfit`, `vehicleMove`, `boardVehicle`, `exitVehicle`, `vehicleLights`, `anchor`, `releaseAnchor` |
| `interactions[].type` | `turnOn`, `turnOff`, `give`, `pickup`, `drop`, `moveObject`, `break`, `open`, `close`, `hide`, `show`, `occupy`, `vacate`, `store`, `retrieve`, `switchHand`, `consume`, `lock`, `unlock`, `useDoor`, `ageCharacter`, `changeOutfit`, `vehicleMove`, `boardVehicle`, `exitVehicle`, `vehicleLights`, `anchor`, `releaseAnchor` |

**Narrativa avanzada en `events[]`:**
- `reaction`: encadena reacciones entre personajes con `after` y `delay` (`actor`, `expression`, `action`/`upperAction`, `headAction`, `torsoAction`, `emote`, `lookAt`, `duration`).
- `interrupt`: interrumpe a mitad de un diálogo (`actor`, `target`, `text`, `expression`, `action`, `camera`, `start`/`after`, `duration`); gira la mirada hacia quien interrumpe y actualiza el globo/subtítulo y el lip-sync.
- `silence`: pausa dramática o cómica (`tension`: `awkward`, `tense`, `comic`; `target`, `camera`, `emote`, `start`, `end`) que suspende el diálogo y marca la tensión.
- `cameraCut`: alterna planos dentro de una misma escena larga (`camera`, `actor`/`target`, `focusObject`, `start`, `end`) entre diálogo, `reaction`, `faceDetail`, `handDetail` y `twoShotTight`.
- `audio`: dispara risas, efectos o ambiente en pistas independientes (`track`: `laughs`, `sfx`, `ambience`, `music`; `sound`, `start`/`after`, `duration`, `gain`, `pan`, `duck`). Se combina con `audioMix` en raíz (volúmenes por pista y *auto-ducking* durante el diálogo) y con `voice.pauseAfter` / `captions[].pauseAfter` para controlar las pausas de diálogo al empaquetar desde WAVs reales.
- **Anclaje de acciones simultáneas a escenas:** cualquier evento en `events[]` puede usar `cue` (+ `atPercent` 0–1 y `offset` en s) o `afterCue` (+ `delay`) para quedar atado a un diálogo y resistir re-ajustes de WAVs. Además `actorLayer` admite `moveTo: [x, z]` (y `moveFrom` opcional) para que un personaje camine mientras otro habla sin partir la escena.

## Rig 3D unificado y Cartoon9 (predeterminados; GPU opcional)

El rig 3D unificado es el valor predeterminado cuando no hay metadata explícita. Se puede apagar con enabled:false para conservar la ruta clásica. Cartoon9 es el arte predeterminado de los proyectos nuevos y antiguos sin elección explícita; GPU y luz sutil se activan por separado. Para conservar el arte anterior dentro del rig usa visualVersion:"classic". Confirma engine:"m2-unified-rig-v1"; baseVersion:"v2" es la base anatómica y no otro ID del motor. Para configurar el rig cuerpo/cabeza/dedos XYZ en personajes concretos, añade al **proyecto** (no a cada plano):

```json
{"metadata":{"m2UnifiedRig":{"enabled":true,"engine":"m2-unified-rig-v1","actors":["actora"],"emotions":{"actora":[{"at":0,"mood":"angry"},{"at":3,"mood":"deadpan","blend":0.25}]},"turns":[{"actor":"actora","start":2,"end":3,"from":-1,"to":0.1}]}}}
```

Usa los ID reales del elenco. Los tiempos son globales del proyecto; los ángulos son radianes relativos a cámara. Emociones válidas explícitas persisten en ausencia de diálogo; una emoción desconocida se resuelve como neutra, no automática. Para volver a la ruta clásica usa explícitamente `metadata.m2UnifiedRig.enabled:false`; borrar la metadata activa el rig predeterminado, también en proyectos antiguos. La anatomía v1 y mesh2 admiten la base del reparto, teléfono, plato, agarres y acciones de las fases probadas. El vaso tiene recogida y transferencia experimentales con validación de contacto. Se han ensayado monturas/vehículos, lectura y escritura VISUAL de teléfono, acciones de comedia, coreografía y guitarra; la guitarra tiene calibración específica para Japosai, no universal. Los códigos aceptados no significan que todas las combinaciones estén visualmente certificadas. La exportación desde interfaz tiene pruebas cortas MP4/H.264 y fallback; cada episodio requiere revisión visual y de audio. Ver [documentación técnica](src/animation-lab/rig3d/UNIFIED-RIG.md).

### Configuración del rig experimental integrado

Para proyectos nuevos, este es el perfil que activa el selector **Proyecto y ciudad → Animación de personajes → Rig 3D Unificado (Motor Principal M2)**:

```json
{"metadata":{"m2UnifiedRig":{"enabled":true,"engine":"m2-unified-rig-v1","baseVersion":"v2","motionVersion":"v3","skinVersion":"v3","wardrobeVersion":"v4","garmentVersion":"mesh2","anatomyVersion":"v1","visualVersion":"cartoon9","naturalActing":true}}}
```

- baseVersion:"v2", motionVersion:"v3": base de apoyo, trayectoria y continuidad.
- skinVersion:"v3", wardrobeVersion:"v4": contornos y tenis con talón, planta, metatarso, punta y tobillo articulados.
- garmentVersion:"mesh2": vestuario ponderado con los mismos huesos de los siete actores; mesh1 conserva el short experimental de Ciwa.
- anatomyVersion:"v1": límites de hombro, codo, pronación, muñeca, cadera, rodilla y tobillo; permite teléfono y plato sostenidos además del vaso. anatomyLimits es una sobreescritura avanzada, no necesaria.
- naturalActing:true: contrapeso, torso, mirada al interlocutor, escucha, microgestos y parpadeo.
- acting, emotions, turns, interactions y supports: pistas opt-in. interactions conserva el vaso como objeto único y gestiona sus transferencias; el teléfono admite lectura y escritura visual en casos ensayados, pero no se garantiza transferencia física de cualquier objeto.
- surfaceVersion:"v1", qualityVersion:"v1", continuityVersion:"v1" e interactionVersion:"v1" permiten aislar módulos anteriores para comparaciones.
- Cambiar de modo conserva los flags importados. Los proyectos antiguos y configuraciones parciales completan los flags ausentes con el rig unificado y Cartoon9 predeterminados. Para conservar el arte clásico dentro del rig usa visualVersion:"classic"; para desactivar todo el rig usa enabled:false. El guard puede usar el render clásico ante acciones, objetos o prendas incompatibles. Con anatomyVersion v1 y mesh2 hay soporte para los códigos del catálogo: no equivale a validación visual universal.
- Validar cada escena por actor, acción, objeto, posición, ángulo y tiempo. Las pruebas de laboratorio y exportaciones cortas no equivalen a calidad artística ni certifican un capítulo completo.

### Recogida inteligente experimental (autoría)

El editor local expone M2.compilePickupApproach({actor, objectId, contact, hand}) para generar una **copia JSON** con una trayectoria alrededor de muebles, giro hacia el vaso, postura baja si corresponde y recogida. No modifica automáticamente el proyecto actual. La primera versión exige un vaso libre, un único actor visible, sin asiento, y un último plano silencioso. Devuelve ok:false si la ruta/altura/tiempo no permiten el intento; ok:true incluye requiresContactValidation:true. Antes de aprobar la copia, revisar las métricas del contacto real del rig y la imagen. No activar en capítulos anteriores, no generalizar a recogida de cualquier objeto ni a escenas con diálogo o varios actores. La pista interactions conserva el objeto único y el giro anticipado hacia su centro.


### Arte Cartoon9 (predeterminado, con fallback)
En un proyecto con rig unificado activado, añadir `metadata.m2UnifiedRig.visualVersion: "cartoon9"` junto con garmentVersion mesh2, skinVersion v3, baseVersion v2. Se activa en Ciwa, Cris, Japosai, Joan, Alex, Lía y Yeya con sus propios rasgos. Malla facial calibrada, oclusión real de orejas, ropa y tenis; no cubre todas las prendas/accesorios. Sin visualVersion se aplica Cartoon9 automáticamente. Los flags antiguos ausentes toman los valores predeterminados actuales; los flags explícitos y enabled:false se respetan, y no se sobrescribe el archivo original. Para conservar el arte anterior usa visualVersion:"classic". Los personajes no calibrados, con sombrero/gorra o lentes usan cabeza clásica para preservar su identidad; mallas compatibles de cuerpo/ropa pueden usar Cartoon9. No sustituir capítulos ni prometer calidad sin revisión de cada plano.

Cartoon9 rendimiento: durante Reproducir, el editor usa muestreo interno 1x; al solicitar fotogramas deterministas o exportar, usa 2x automáticamente. El rig, articulaciones, contacto de suela y geometría no cambian entre ambos. En pantalones/joggers Cartoon9 hay anillos adicionales de rodilla y corrección local ligada a fémur/tibia, con limitador de áreas. El modo anterior mantiene su topología y el proyecto original no se modifica.

## Cartoon9 GPU (experimental, 2026-12-29)
En metadata.m2UnifiedRig, visualVersion: cartoon9 y visualBackend: gpu habilitan rasterizado de profundidad, contorno y sombreado WebGL2 en rostro, camiseta, pantalón y tenis. Si WebGL2/EXT_color_buffer_float no funciona vuelve a CPU; los huesos, costuras, oclusión entre prendas y contactos conservan el mismo cálculo. La iluminación ambiental sutil sigue en CPU. La casilla del editor permite activar o apagar la GPU. La exportación MP4 prueba primero H.264 con preferencia por hardware y conserva la configuración original si no funciona; no garantiza NVENC ni 24 FPS. En render.py se usa el adaptador nativo por defecto cuando esté disponible, con --gpu software para forzar SwiftShader. Verifica el equipo y cada toma.


## Continuidad, mirada, teléfono y videollamada (2026-12-29)
- Las transiciones de yaw usan el último estado real del plano anterior, determinista al buscar cualquier fotograma. En el EP4 se detectaron 77 saltos >0.25 rad en 194 pares visibles del mismo escenario; tras corregir, 0. Las marcas manuales diferentes siguen siendo cambios narrativos: el validador advierte desplazamientos contiguos >0.20 m; escribe caminata/recorrido o corte temporal explícito. No asumir que el movimiento por el escenario se resuelve por sí solo.
- Usa angles: partner y layers[i].lookAt con ID del interlocutor para mirada horizontal y altura entre ojos. Los personajes que leen el celular usan readPhone/typePhone/phone: la pantalla apunta hacia el actor, la muñeca real posiciona el objeto, y los dedos/teléfono se rasterizan juntos. Se comprobó en Japosai, Ciwa y Cris a 5 ángulos; penetración máxima de prueba 0.118 unidades del rig, agarre exacto. No afirmar contacto perfecto en otros objetos ni múltiples manos. El reloj anatómico está anclado a antebrazo y ordenado en profundidad.
- Cartoon9 boca perfil: mandíbula abre y gira con bisagra local; cavidad, dientes y lengua se recortan en profundidad contra cráneo visible a izquierda/derecha; la boca no aparece en espalda y se conserva el contorno cerrado. Textura interior estilizada, no malla volumétrica de cada diente.
- Videollamada narrativa: por cue, screen:{type:"videoCall",thread:"japo-cris",viewer:"japosai",participants:[{actor:"japosai",background:"office"},{actor:"chris",background:"room",camera:true,muted:false}],state:"connected"}. Estados ringing|connected|ended, active ID/index opcional, participantes y active aceptan ID/nombre exacto/índice; viewer exige una cadena (ID o nombre exacto, no índice), camera:false (avatar), fondos room/office/street/neutral. El ID del personaje Cris es `chris` en el elenco aprobado (su nombre visible es Cris). Mantén thread para reloj persistente; el hablante del guion controla retrato/visema. Demo demos/video-call.json, no es una llamada real ni webcam externa, se renderiza dentro de la narración.

- Revisión Final 4: manga larga sigue eje del antebrazo, capado de muñeca elíptico y banda del reloj adaptada a su ancho/grosor; contorno manga/torso por material y diferencia de profundidad. La boca lateral fue validada también a 55/60/65 grados sin doble dibujo; queda una pequeña variación de forma entre 37 y 38 grados a pulir. No afirmar que todas las poses/oclusiones del reparto son perfectas.


- Solapamiento de teléfono resuelto con profundidad compartida: los dedos y el sólido del celular se comparan por píxel contra el z-buffer real de manga y torso. Probado en 15 vistas (perfil visible; detrás oculto cuando el torso lo tapa). La mano libre conserva la composición anatómica anterior.


### Manos a la cabeza (Cartoon9)
Acción `handsOnHead` con expresión shock: palmas en sienes, clavículas móviles, profundidad compartida de manga y cabeza.

### Agarre rígido de vaso (Cartoon9/anatomía)
El vaso sostenido adopta el marco de muñeca alcanzable y un sólido de colisión compartido con la mano. Pickup/drop mantienen la propiedad; la caída del vaso parte de una muestra determinista del último agarre y respeta coordenadas de destino si se indican. Las pistas explícitas de interacción conservan prioridad. No implica que todos los props genéricos estén validados.

### Agarres civiles específicos
Botella, waterBottle, can, money, keys y `domino` tienen sólido propio y sujeción rígida desde la muñeca; las piezas pequeñas usan contacto de pulgar e índice. Drop toma el marco del último agarre para los objetos validados, incluido phone. Guitar usa dos contactos físicos de mástil y cuerdas, calibrado visualmente para Japosai; Ciwa y Cris requieren más calibración. Las pruebas no certifican objetos genéricos fuera de esta lista ni dos props distintos simultáneos. Las pistas de mundo explícitas tienen prioridad.

### Contacto social experimental (Cartoon9)
Configura metadata.m2UnifiedRig.socialContacts: una lista de {kind,a,b,start,contact,release,end}. Los tipos handshake, cheekKiss, romanticKiss y hug admiten personajes adultos visibles, libres, de pie. cheekKiss acepta cheek left o right. Usa poses idle y marcas cercanas, sin objeto en mano para saludo/abrazo; los tiempos deben incluir aproximación y separación. El sistema adapta altura con flexión de cuello, torso y rodillas, orienta labios y mejilla y mide el error de contacto. Demo demos/social-contact-demo.json; aún experimental para manos cruzadas, abrazo y contactos extremos; aproximación no sustituye locomoción dedicada.

### Luz ambiental sutil Cartoon9
Activa checkbox en Proyecto y ciudad o metadata.m2UnifiedRig.sceneLighting = "subtle", con visualVersion = "cartoon9". Usa las luces direccionales, hemisferica y puntual de la escena; normales de profundidad en cara, prendas y manos. Modula colores como maximo -12%/+10% por canal respecto al arte base, conserva tinta y silueta. No es iluminacion global fisica ni sombras proyectadas; el efecto de luz nuevo se calcula en CPU incluso si el rostro usa backend GPU.

### Cobertura multicámara sitcom
En interiores camera:"sitcom" selecciona planos de estudio por acción, diálogo y reacción. Planos manuales: `sitcomMaster` (cuerpo completo / grupo), `sitcomTwo` (dos), `sitcomThree` (tres), `sitcomSingle` (medio individual, quien habla), `sitcomReaction` (oyente), `sitcomOTS` (contraplano con actor en primer término cuando no tapa la cara; si no, plano medio limpio), `sitcomInsert` (focusObject, objeto libre visible). Todos mantienen la cámara del lado abierto del set, encuadran según altura real y proporción 16:9/9:16, y prueban ángulos alternativos contra obstáculos de escena. Con `move:"still"` (valor predeterminado) mantiene exactamente el encuadre fijo anterior. Usa `move:"smart"` para acercamientos suaves en diálogo/reacción, seguimiento en desplazamientos y grúa sutil en planos de establecimiento; las acciones con objetos conservan más aire de manos. `push`, `pull`, `truckLeft`, `truckRight`, `craneLeft`, `craneRight`, `craneUp`, `craneDown`, `orbit` y otros movimientos del catálogo funcionan también con planos sitcom. Las trayectorias se limitan según encuadre, obstáculos y línea de mirada; si no son viables quedan fijas. El subtítulo y el espacio para los gestos tienen prioridad frente al movimiento. Para coreografía de cámara completamente autoral utiliza `free`. No promete que todos los objetos sean visibles si el bloqueo escénico es imposible. Los planos anteriores siguen disponibles.

El mueble editable `drawerCabinet` tiene cajón y colisión; `domino` se admite como objeto y prop.

## Elasticidad expresiva Cartoon9 (piloto Ciwa)

Opt-in, no activada por defecto. Añadir a `metadata.m2UnifiedRig`:

```json
"cartoonElasticity": {"cues":[{"actor":"ciwa","start":1.0,"duration":1.6,"strength":1}]}
```

Requiere engine m2-unified-rig-v1, baseVersion v2 (no es la versión del engine), anatomyVersion v1, garmentVersion mesh2 y visualVersion cartoon9. Un cue de 0.75–4 segundos anticipa, comprime (hasta 80%), estira (hasta 124%), rebota y retorna a neutral. La geometría se recalcula antes de IK; cabeza, huesos de extremidades y objetivos originales de manos/pies se conservan. Usar únicamente con Ciwa de pie en reacción libre (sin objetos, interacción, asiento, salto, marcha, contacto social ni cambios de pose incompatibles). No superponer cues. Otros actores o escenas sin cues no se modifican. Las costuras aún requieren revisión visual; no se garantiza contacto con objetos durante deformación. Demo: demos/ciwa-elasticidad.json.

## Acomodo autónomo de silla (experimental)

La silla de madera modular `chair` y la silla plástica blanca dominicana `plasticChair` son muebles reales del escenario. No se llevan en inventario. Para que un personaje las acomode, crea una escena silenciosa de preparación (preferiblemente 12–16 s), coloca al actor libre, la silla sin ocupar y el interlocutor inmóvil. En el editor abre **Acomodar silla automáticamente** o ejecuta:

```js
const r = M2.compileChairApproach({actor:"yeya", objectId:"silla_blanca", lookAt:"ciwa", cueId:"setup"});
if (r.ok) M2.setProject(r.project);
```

La función devuelve una copia normalizada, sin modificar el original: caminar hacia el respaldo, alcanzar ambas manos, mover/girar el mueble por una trayectoria despejada, liberar, rodear, alinear, sentarse y mantener el asiento. El compilador puede rechazar el caso si el respaldo es inaccesible, la silla estrecha, falta tiempo u otros muebles/personajes bloquean el recorrido. Usa el JSON generado (ejemplo `demos/silla-plastica-rd.json`), no inventes la estructura de `metadata.m2UnifiedRig.chairArrangements`. En escenas posteriores conserva `anchors[].target` de la silla con `mode:"sit"` mientras el personaje siga sentado. Las sillas fijas horneadas en una escenografía no son arrastrables; deben reemplazarse por un objeto modular. El contacto de manos se reevalúa en cada cuadro y conserva límites articulares. Verifica los encuadres; no equivale a física de cuerpos rígidos generalizada.

## Objetos 3D funcionales (Etapa 1: funda plástica negra, botellas y vasos)

Los objetos `shoppingBag`, `bag`, `bottle`, `waterBottle` y `glass` comparten la misma geometría 3D procedural entre el escenario Three.js y el objeto sostenido en Cartoon9 (profundidad compartida con dedos y prendas, determinista en CPU y GPU).

- **Funda plástica negra flexible (`shoppingBag`, `bag`)**: color negro plástico por defecto (`#1d2129`, editable con `color`), asas enganchadas en los dedos con postura de agarre `bagHandle`, pliegues/arrugas, deformación por contenido y gravedad (admite `fill` 0–1, `mass` en kg o contenido guardado con `store`/`containerId`), balanceo por inercia al caminar y reposo colapsado con asas caídas al apoyarse en el suelo o mesa. Ejemplo completo: [Alex y la funda negra](demos/alex-funda-negra.json).
- **Botellas y vasos (`bottle`, `waterBottle`, `glass`)**: malla 3D torneada compartida (cuerpo, hombro, cuello, etiqueta, tapa removible en `state:"open"`, vaso cónico con líquido y borde). Admiten agarre anatómico en mano izquierda y derecha, **sostener dos objetos simultáneos** (uno en cada mano), `pickup`, `drop` con caída y asentamiento determinista, `give` (intercambio) y `switchHand`.
- `M2.compilePickupApproach` admite también `shoppingBag`, `bag`, `bottle` y `waterBottle` además de `glass`.

### Revisión final antes de entregar

1. Comprueba que el objeto se pueda leer como JSON y contenga al menos un personaje y un plano. Ningún final puede superar `duration`.
2. Comprueba IDs, turnos de diálogo, posición de cada actor en las listas y continuidad de manos, ropa, asientos y utilería.
3. Revisa las referencias de `focusObject`, `focusVehicle`, `lookAt`, `owner`, `to`, `after` y anclajes. No uses nombres de gestos internos como acciones.
4. Para código desconocido elige un valor admitido o déjalo fuera. Preflight muestra errores, avisos y ajustes de normalización de valores escritos; utiliza modo estricto y corrige el informe antes de cargar o exportar. Devuelve solo el objeto final.


## Compositor cinematográfico M2 v1

La pista opcional metadata.m2Compositor añade textos animados de pantalla, placas de pared/suelo insertadas en 3D, efectos temporizados y divisiones horizontal/vertical/PiP. Consulta [M2-COMPOSITOR.md](M2-COMPOSITOR.md) para el contrato JSON, sus límites y el ejemplo demos/compositor-m2.json. La validación estricta revisa intervalos, nombres y fuentes. Los proyectos sin esta pista no requieren cambios de JSON; usan subtítulos cinematográficos ligeros. Los rótulos de pantalla respetan el área segura por defecto. Opciones de pantalla: `role` free/title/lowerThird/caption, `align` left/center/right, `safeArea` auto/frame/off; no se aplican a pared/suelo. El editor muestra una guía de área segura que no forma parte del MP4.


## Cartoon9: personalización extendida
Cualquier ID nuevo con accesorios compatibles usa Cartoon9. El objeto opcional characters[].cartoon9Look añade gafas, gorras, marcas faciales, piercings, cadenas en capas, reloj, peinados detallados y tatuajes de brazo. grooming y armTattoos son opcionales. Consulta [CARTOON9-PERSONALIZACION.md](CARTOON9-PERSONALIZACION.md) y el proyecto [demos/cartoon9-satira-artistas.json](demos/cartoon9-satira-artistas.json). Los accesorios especializados no migrados mantienen fallback V3.


### Papel y documentos: agarre 3D
Usa `readPaper` con `prop:"paper"` o `document` (también letter, receipt, sheetMusic, map, photo). Los objetos comparten malla entre escenario y mano, tienen borde agarrable, siguen el movimiento anatómico y conservan su orientación al soltarse. Las hojas grandes en lectura procuran apoyo con la otra mano libre; no se inventa un segundo agarre cuando la geometría no alcanza. `pickup`, `give`, `switchHand` y `drop` siguen siendo los eventos de propiedad.

## Cadencia Cartoon9 expresiva (opt-in)

Usa metadata.m2UnifiedRig.cartoonTiming: "expressive" (o la casilla Cadencia cartoon expresiva en el editor). El video sigue exportando a 24 FPS: poses ordinarias en doses (12), pausas en tres/cuatro cuadros (8/6), anticipacion y reaccion en unos (24) en el golpe comico. Las muestras no cruzan cortes y son deterministas al buscar. Marcha, asientos, sujetos con objetos, manos en contactos fisicos, vehiculos, interacciones sociales y combate permanecen continuos. La camara, audio, subtitulos, labios muestreados y mundo usan el tiempo real. "continuous" o ausencia del campo conserva el comportamiento anterior. No se cambian guiones anteriores automaticamente.

El acabado opt-in metadata.m2UnifiedRig.cartoonFinish: "sitcom" conserva la cabeza Cartoon9 y aplica los ojos estilizados del recorrido de Ciwa. Con sceneLighting: "subtle" aplica el sombreado plano suave aprobado. "original" o ausencia del flag deja el arte previo intacto. No activa las vistas 2D dibujadas del laboratorio.
