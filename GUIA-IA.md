# M2 Ciudad Animada | Guía para generar proyectos JSON

## Cómo pedir una historia

Adjunta este documento a tu IA. El ejemplo completo viene al final. Copia el siguiente pedido y cambia la historia, los personajes y la duración.

> Usa la guía de M2 Ciudad Animada adjunta. Crea un proyecto de 30 segundos en español dominicano. Tito y Luna salen de la cocina de su casa rumbo al Colmado Laia y descubren que ambos olvidaron el dinero. Abre con un plano de situación, alterna diálogo y reacciones, incluye un movimiento de cámara libre y cierra con un remate visual. Entrega únicamente el JSON válido, sin explicaciones ni bloques Markdown.

Guarda la respuesta como historia.json en UTF-8. En el editor pulsa **Abrir JSON**, elige el archivo y pulsa **Reproducir**. Para cambiar una historia existente, adjunta también el archivo obtenido con **Guardar JSON** e indica qué quieres conservar.

## Instrucciones para la IA

Devuelve un único objeto JSON. Usa comillas dobles, números con punto decimal, true y false sin comillas. Sin comentarios, comas finales ni campos inventados. Las claves y los códigos distinguen mayúsculas. Los nombres y diálogos pueden llevar tildes. Si editas un proyecto, conserva los identificadores de los planos que se mantienen y los ajustes que el usuario no haya pedido cambiar.

### 1. Proyecto

- Incluye `title` (hasta 75 caracteres, mejor hasta 28 para el título en pantalla), `duration` (5–300 segundos), `demo: false`, `setting: "laia"`, `place` (0–5), `characters` y `captions`. Si omites demo se activa la secuencia de demostración. Usa un título vacío para ocultarlo.

- Opcionales · `labels` activa rótulos, `crowd` es un entero de 0 a 60, `traffic` activa vehículos y `seed` es una semilla entera. Mantén la semilla para conservar el entorno. `palette` admite wall, roof, accent, sky y road como colores "#RRGGBB".

- `cameraSpeed` 0.4–2, `shake` 0–1, `powerCut` y `lightReturn` en segundos ordenados dentro de la duración son ajustes del recorrido original. Para dirigir un apagón en una historia usa light por plano.

- `dubTts: true` solicita voz automática al reproducir escenas sin clip. Depende de las voces del dispositivo. El JSON guarda ajustes. Imágenes, grabaciones y pistas se adjuntan por separado. El formato horizontal o vertical se selecciona en el editor.

### 2. Reparto

Usa de 1 a 8 objetos en `characters`. Cada posición hereda los valores de su modelo si omites atributos. Los modelos por orden son Tito, Luna, Raúl, Sofía, Mateo, Camila, Don Carlos y Valeria. Para personalizar incluye `name` (1–24 caracteres), `size` (0.72–1.22, normal 1), colores `color` (ropa), `skin`, `hair`, `pants` (prenda inferior) en "#RRGGBB" y booleanos `earrings` (aros), `freckles` (pecas) — además de los retrocompatibles `cap` y `glasses`.

**gender** · `neutral` (Neutro), `female` (Femenino), `male` (Masculino).

**age** · `adult` (Joven / Adulto), `kid` (Niño / Niña), `elder` (Mayor).

**build** · `average` (Estándar), `slim` (Delgado/a), `athletic` (Atlético/a), `stocky` (Robusto/a).

**style** · `short` (Corto), `puffs` (Dos moños), `curls` (Rizos), `long` (Largo), `bald` (Calvo), `buzz` (Fade / Rapado), `afro` (Afro), `bob` (Media melena), `ponytail` (Coleta), `bun` (Moño alto), `braids` (Trenzas / Dreads), `spiky` (De punta / Anime), `sidepart` (Raya al lado), `wavy` (Ondulado largo).

**facialHair** · `none` (Sin barba), `stubble` (Barba de días), `mustache` (Bigote), `goatee` (Candado / Chiva), `beard` (Barba completa).

**outfit** · `hoodie`, `jacket`, `tee`, `shirt`, `suit`, `dress`, `tank`, `sweater`, `polo`, `crop`, `coat`, `vest`, `jersey`, `uniform`, `doctor`, `overalls` (overol infantil), `pajamas` (pijama), `superhero` (superhéroe), `school` (escolar), `cloak` (túnica oscura), `tattered` (ropa rasgada), `gothic` (gótico/vampiro), `tactical` (chaleco táctico/SWAT), `armor` (armadura sci-fi), `gi` (kimono artes marciales), `leather` (chaqueta de cuero), `gown` (vestido de gala/novia), `tuxedo` (esmoquin), `trench` (gabardina), `cardigan` (cárdigan).

**bottom** · `pants` (Pantalón), `shorts` (Shorts), `skirt` (Falda), `longSkirt` (Falda larga), `joggers` (Deportivo / Joggers).

**shoes** · `sneakers` (Tenis), `boots` (Botas), `formal` (Zapatos formales), `heels` (Tacones), `sandals` (Sandalias).

**headwear** · `none`, `cap`, `propeller` (hélice), `beanie`, `hat`, `bandana`, `headband`, `bow` (lazo), `ears` (orejitas), `hijab`, `crown`, `helmet`, `hood` (capucha oscura), `mask` (máscara de terror), `horns` (cuernos), `tacticalHelmet` (casco táctico), `balaclava` (pasamontañas), `headset` (comunicador), `beret` (boina), `veil` (velo), `tiara` (tiara).

**eyewear** · `none`, `glasses`, `sunglasses`, `round`, `visor` (visor cyberpunk), `goggles` (gafas tácticas).

**accessory** · `none` (Ninguno), `chain` (Cadena / Collar), `scarf` (Bufanda), `tie` (Corbata), `bowtie` (Corbatín), `backpack` (Mochila), `watch` (Reloj).

El objeto opcional `voice` acepta `uri` (deja "" si no conoces la voz instalada), `pitch` 0.6–1.6, `rate` 0.7–1.4 y `fx` entre none, phone, echo y robot.

### 3. Tiempo y diálogo

Cada elemento de `captions` es un plano. Incluye `id` único como "p01", `start` y `end` en segundos absolutos, `zone`, `space`, `camera`, `speaker` y `text`. Comienza en 0, encadena cada inicio con el final anterior y termina en duration. Cada final debe superar su inicio. Evita solapamientos porque se reproduce el primer plano coincidente.

Usa un hablante por plano. `speaker` es el índice entero del personaje desde 0. Usa -1 para narración y -1 con `text: ""` para silencio. Escribe solo lo que se dice, sin nombres prefijados ni acotaciones. Máximo 180 caracteres. Calcula unas dos palabras por segundo y deja margen para reacciones. Divide los intercambios en planos consecutivos. `voiceGain` admite 0.2–2.

### 4. Lugares

| zone | Exterior (outside) | Interior (inside) |
|---|---|---|
| 0 | Colmado Laia | Mostrador |
| 1 | Iglesia Fuente de Liberación Central | Templo |
| 2 | Ferretería Fernández Cuevas | Tienda |
| 3 | Colmado Altura y Clase | Área de dominó |
| 4 | Kanajo | Comedor |
| 5 | Casa · C. M4 | Sala |

Usa `space: "kitchen"` con `zone: 5` para la cocina. Una zona explícita 0–5 selecciona Laia. Para usar el escenario global elige `zone: -1` y `space: "outside"` con setting laia, barrio, downtown o costero. En Laia, place es el destino predeterminado. Para entrar a un edificio corta de outside a inside conservando el número de zona.

### 5. Dirección de personajes

Los campos siguientes son listas opcionales. Si incluyes una lista, coloca una entrada por personaje en el orden de characters, incluso para los ocultos. Por ejemplo, con tres actores y el segundo saludando usa `"actions": ["idle","wave","idle"]`. Emplea auto para decisiones automáticas y none para quitar objetos o iconos.

**actions** · `auto` (Automático), `idle` (En reposo), `right` (Caminar →), `left` (Caminar ←), `runRight` (Correr →), `runLeft` (Correr ←), `wave` (Saludar), `point` (Señalar), `talk` (Gesticular), `think` (Pensar), `crossed` (Brazos cruzados), `celebrate` (Celebrar), `shock` (Sorpresa), `laugh` (Reír), `sad` (Tristeza), `jump` (Saltar), `sit` (Sentado), `crouch` (Agachado), `fall` (Caída / Tropiezo), `punch` (Golpe / Acción), `dodge` (Esquivar / Guardia), `phone` (Mirar celular).

**angles** · `auto` (Automático), `front` (De frente), `left` (Tres cuartos ←), `right` (Tres cuartos →), `profileLeft` (Perfil ←), `profileRight` (Perfil →), `backLeft` (Espalda ¾ ←), `backRight` (Espalda ¾ →), `back` (De espaldas).

**expressions** · `auto`, `neutral`, `happy`, `angry`, `sad`, `cry`, `shock`, `fear`, `anxious`, `confused`, `tired`, `nervous`, `sarcastic`, `suspicious`, `shy`, `wink`, `terrified`, `possessed`, `creepy`, `determined`, `smirk`, `battleCry`, `heartbroken` (corazón roto), `inLove` (enamorado/a), `betrayed` (traicionado), `melancholy` (melancolía).

**props** · `none`, `phone`, `cup`, `bag`, `torch`, `paper`, `umbrella`, `mic`, `money`, `keys`, `box`, `bottle`, `gun`, `ball`, `teddy`, `balloon`, `kite`, `gift`, `wand`, `book`, `crayon`, `magnifying`, `map`, `guitar`, `icecream`, `lollipop`, `apple`, `cake`, `flower`, `lantern`, `candle`, `knife`, `axe`, `skull`, `cross`, `grimoire`, `radio`, `rifle`, `katana`, `shield`, `grenade`, `bat`, `briefcase`, `detonator`, `medkit`, `rose` (rosa), `ring` (anillo), `letter` (carta sellada), `photo` (foto), `tissue` (pañuelo), `wine` (copa de vino), `suitcase` (maleta), `bouquet` (ramo).

**emotes** · `none`, `question`, `excl`, `wtf`, `sweat`, `anger`, `heart`, `stars`, `sparkle`, `music`, `idea`, `sleep`, `rainbow`, `ghost`, `skull`, `scream`, `target`, `boom`, `fire`, `brokenHeart` (corazón roto), `teardrop` (lágrima), `gasp` (revelación dramática).

Para colocar actores usa `blocking`, una lista de objetos. `{"visible":false}` oculta al actor en ese plano. `{"manual":true,"x":-2,"z":0,"endX":1,"endZ":0.5}` lo desplaza linealmente. X va de -5 a 5 y Z de -1.22 a 2.96. Usa angles auto para orientar la marcha. Con manual activo, iguala inicio y fin para dejar al actor quieto. Repite el destino como inicio del plano siguiente para conservar la posición. Comprueba que los recorridos no atraviesen muebles.

### 6. Cámara y montaje

Elige un código de cámara por plano. map y fly muestran el barrio desde el aire. Para ver actores corta a otro plano. Usa speaker cuando habla un personaje visible. one y two apuntan al primer y segundo actor. Para los siguientes usa actor2, actor3, actor4 y actor5 solo si existen.

**camera** · `free` (Cámara libre · A/B), `auto` (Recorrido original), `map` (Vista aérea), `fly` (Sobrevuelo), `establishing` (Plano general abierto), `wide` (General), `duo` (Plano de dos), `medium` (Plano medio), `diagLeft` (Diagonal ¾ izquierdo), `diagRight` (Diagonal ¾ derecho), `left` (Lateral izquierdo), `right` (Lateral derecho), `otsLeft` (Sobre el hombro · izq → der), `otsRight` (Sobre el hombro · der → izq), `back` (Desde atrás), `high` (Picado), `bird` (Cenital (desde arriba)), `low` (Contrapicado), `worm` (Contrapicado extremo), `dutch` (Plano holandés), `speaker` (Primer plano · Quien habla), `one` (Primer plano · 1), `two` (Primer plano · 2).

**move** · `still` (Fija), `push` (Acercamiento), `pull` (Alejamiento), `pan` (Desplazamiento), `panLeft` (Paneo ←), `panRight` (Paneo →), `craneUp` (Grúa ↑), `craneDown` (Grúa ↓), `orbit` (Órbita →), `orbitRev` (Órbita ←), `handheld` (Cámara en mano).

En planos convencionales puedes ajustar `zoom` 0.7–1.6, `camYaw` −180 a 180, `camPitch` −35 a 45 y `camRoll` −20 a 20 en grados. Para una conversación establece primero las posiciones, alterna hombros y primeros planos y vuelve al conjunto para mostrar la reacción. Evita mover la cámara en cada frase.

Con `camera: "free"` usa `rig` en lugar de move, zoom y los ángulos convencionales. `rig.a` es el encuadre inicial. Para mover la cámara activa `rig.animate` e incluye `rig.b` completo. Los atributos omitidos dentro de b recuperan valores por defecto. El giro recorre el arco más corto.

- `follow` dentro de rig vale -2 para centro fijo, -1 para el promedio de actores visibles o el índice desde 0 para seguir a alguien. Con seguimiento, x y z son desplazamientos relativos. Usa `fit: true` para mantener el grupo en cuadro y false para aislar un rostro.

- Cada encuadre admite `yaw` −180 a 180 (0 frontal, ±90 lateral, 180 reverso), `pitch` −38 a 83 (positivo desde arriba), `roll` −30 a 30, `radius` 1–21, `fov` 20–90 y centro `x` −10 a 10, `y` 0.15–6, `z` −5 a 8. Ángulos en grados. Revisa los giros amplios en interiores por posibles obstáculos.

### 7. Ambiente por plano

Estos campos reciben un solo código cada uno. `fade` mide el fundido de entrada y salida en segundos de 0 a 1. `sceneShake` va de 0 a 1. `crowdOn` y `trafficOn` permiten ocultar peatones y vehículos en una toma.

**light** · `auto` (Del proyecto), `day` (Día), `warm` (Atardecer), `night` (Noche), `off` (Apagón).

**weather** · `clear` (Despejado), `rain` (Lluvia), `fog` (Neblina / Drama).

**filter** · `none` (Normal), `cinema` (Cine (letterbox)), `warm` (Cálido / Nostalgia), `cold` (Frío / Tensión), `noir` (Blanco y negro), `sepia` (Flashback (sepia)), `speed` (Líneas de acción).

**textStyle** · `subtitle` (Subtítulo cine), `bubble` (Globo de cómic), `card` (Cartel / Intertítulo).

**sfx** · `none` (Sin sonido), `pop` (Pop cómico), `boing` (Boing / Rebote), `whoosh` (Whoosh / Acción), `hit` (Golpe / Impacto), `thunder` (Trueno), `horn` (Bocina de carro), `bell` (Timbre / Campana), `dramatic` (Suspenso dramático), `applause` (Celebración).

### Comprobación antes de entregar

Verifica que el objeto se pueda leer como JSON, que captions tenga al menos un plano, que no falte tiempo, que los índices existan y que cada lista coincida con el reparto. Revisa continuidad de luz, ropa, objetos y posiciones. Si se pide algo sin código disponible, representa la intención con acciones, planos y diálogo compatibles. El editor puede sustituir silenciosamente valores desconocidos.

## Ejemplo importable · El mandado

El primer plano muestra la llegada. El segundo entra al colmado y mueve la cámara. El tercero muestra el celular y el último reúne a los dos personajes para el remate.

```json
{
  "title": "El mandado",
  "duration": 15,
  "demo": false,
  "setting": "laia",
  "place": 0,
  "labels": false,
  "crowd": 12,
  "traffic": true,
  "dubTts": true,
  "characters": [
    {"name": "Tito", "style": "short", "outfit": "hoodie", "color": "#f4ac41", "cap": true, "size": 1},
    {"name": "Luna", "style": "puffs", "outfit": "jacket", "color": "#7e80ee", "cap": false, "size": 1}
  ],
  "captions": [
    {
      "id": "mandado_01", "start": 0, "end": 3,
      "zone": 0, "space": "outside", "light": "warm",
      "camera": "establishing", "move": "push",
      "speaker": -1, "text": "",
      "actions": ["right", "wave"],
      "blocking": [
        {"manual": true, "x": -4, "z": -0.4, "endX": -1.4, "endZ": -0.4},
        {"manual": true, "x": 1.4, "z": -0.2, "endX": 1.4, "endZ": -0.2}
      ]
    },
    {
      "id": "mandado_02", "start": 3, "end": 7,
      "zone": 0, "space": "inside", "light": "warm",
      "camera": "free",
      "rig": {
        "follow": -1, "fit": true, "animate": true,
        "a": {"yaw": -30, "pitch": 10, "radius": 7, "fov": 44, "x": 0, "y": 1.5, "z": 0, "roll": 0},
        "b": {"yaw": -12, "pitch": 5, "radius": 5.8, "fov": 44, "x": 0, "y": 1.5, "z": 0, "roll": 0}
      },
      "speaker": 1, "text": "Tito, ¿trajiste la lista de la compra?",
      "actions": ["think", "talk"], "angles": ["right", "left"],
      "expressions": ["suspicious", "neutral"], "emotes": ["none", "question"]
    },
    {
      "id": "mandado_03", "start": 7, "end": 11,
      "zone": 0, "space": "inside", "light": "warm",
      "camera": "one", "speaker": 0, "text": "¡Claro! Le tiré una foto con el celular.",
      "actions": ["phone", "idle"], "props": ["phone", "none"],
      "expressions": ["happy", "suspicious"]
    },
    {
      "id": "mandado_04", "start": 11, "end": 15,
      "zone": 0, "space": "inside", "light": "warm",
      "camera": "duo", "move": "pull",
      "speaker": 1, "text": "¡Pero esa es la lista del mes pasado!",
      "actions": ["shock", "laugh"], "props": ["phone", "none"],
      "expressions": ["shock", "happy"], "emotes": ["sweat", "none"], "sfx": "pop"
    }
  ]
}
```

## Expansión Universal · Estándar JSON v2 (Fase 1 · Retrocompatible)

El motor mantiene compatibilidad total con guiones v1 y añade capacidades narrativas avanzadas declarativas (ver manifiesto vivo en `capabilities.json` y demo en `demos/fase1-libertad-narrativa.json`):

- **Identificadores permanentes de personajes (`characters[].id`)**: Cada personaje puede incluir `id` (p. ej. `"tito"`, `"luna"`), `role` y `personality`. En `speaker`, `objects[].owner`, `events` y `lookAt` puedes usar tanto el índice (`0`, `1`) como el `id`.
- **Objetos interactivos y continuidad (`objects` + `events` / `captions[].interactions`)**:
  - Tipos de objeto: `phone`, `cup`, `bag`, `torch`, `paper`, `umbrella`, `mic`, `money`, `keys`, `box`, `bottle`, `chair`, `door`, `custom`.
  - Interacciones persistentes: `give` (cambia de propietario), `pickup` (recoge del escenario), `drop` (deja en `(x, y, z)`), `moveObject` (desplaza suavemente de `x,y,z` a `endX,endY,endZ`), `break` (rompe el objeto y deja restos visibles en escenas posteriores), `open`/`close`, `hide`/`show` y `changeOutfit` (cambia `outfit`, `color`, `pants`, `cap`, `glasses`, `earrings` de forma persistente).
- **Eventos encadenados y capas simultáneas (`events` y `captions[].layers`)**:
  - Los eventos admiten `after: "<eventId>"` y `delay` en segundos para encadenar acciones automáticamente.
  - Con `type: "actorLayer"` o `captions[].layers` un personaje puede **caminar** (`locomotion`), **gesticular con brazos** (`upperAction`), **expresar una emoción** (`expression`), **mirar a un objetivo** (`lookAt`: `actorId`, `objectId`, `"camera"` o `[x, z]`) y **cargar un objeto** simultáneamente.
- **Nuevas emociones y objetos de mano**:
  - Emociones añadidas: `fear`, `anxious`, `confused`, `tired`, `nervous`, `sarcastic`.
  - Objetos de mano añadidos: `money`, `keys`, `box`, `bottle`.

## Calidad Cinematográfica (Fase 2)

- **Director automático y nuevos planos (`camera`)**: `director` (elige encuadre según acción/emoción/diálogo), `extremeWide`, `american` (plano americano), `ecu` (primerísimo primer plano), `detail` (plano detalle), `pov` (cámara subjetiva), `security` (cámara CCTV con HUD), `follow` (seguimiento).
- **Nuevos movimientos (`move`) y cámara lenta**: `dollyZoom` (efecto vértigo), `tracking` (travelling lateral), `timeScale` (`0.2`–`2.5`, p. ej. `0.4` para cámara lenta) y `dof` (`0`–`1` para profundidad de campo).
- **Nuevas acciones físicas (`actions`)**: `lie` (acostado), `limp` (cojear), `hug` (abrazar), `argue` (discutir), `eat` (comer), `drink` (beber), `carry` (cargar), `work` (trabajar).
- **Iluminación atmosférica y transición en escena (`light` y `lightTo`)**: `dawn`, `overcast`, `dramatic`, `horror`, `neon`, `emergency`, `backlight`. Puedes usar `lightTo` para cambiar gradualmente la luz durante una misma escena.
- **Audio cinematográfico (`ambience`, `voiceStyle` y nuevos `sfx`)**:
  - `ambience`: `none`, `city`, `rain`, `night`, `wind`, `indoor`, `tension`.
  - `voiceStyle`: `normal`, `whisper`, `shout`, `inner`, `offscreen`, `phone`.
  - Nuevos `sfx`: `glass`, `door`, `footstep`, `heartbeat`, `siren`.

## Expansión de Universos y VFX (Fase 3)

- **Escenarios universales (`world` por escena o `setting` global)**:
  - 14 arquetipos listos sin código: `hospital`, `school`, `police`, `office`, `abandoned`, `lab`, `highway`, `beach`, `forest`, `mountain`, `tunnel`, `castle`, `fantasy`, `custom`.
  - Escenarios 100 % personalizados mediante `worlds: [{ id, name, archetype, inside, floorColor, wallColor, accentColor, skyColor, props: [{ shape, x, y, z, w, h, d, color, rotY }] }]`, referenciables por su `id` en `captions[].world`.
- **Nuevos climas (`weather`)**: `storm` (tormenta eléctrica con relámpagos), `snow` (nieve), `wind` (viento).
- **Efectos visuales parametrizables (`captions[].fx`)**: Lista de `{ type, x, y, scale, intensity, color, direction, rate, start, end }`.
  - Tipos disponibles: `fire`, `smoke`, `sparks`, `muzzleFlash`, `tracers`, `shellCasings`, `debris`, `dust`, `impactLines`, `speedLines`, `explosion`, `energy`, `portal`, `shockwave`, `glitch`, `magic`, `confetti`, `bubbles`, `sparkles`, `hearts`, `stars`, `rainbow`, `notes`, `petals`, `darkFog`, `flicker`, `vignettePulse`, `lightning`, `staticNoise`, `bloodDrip`, `shadowHands`, `bats`, `slash`, `laser`, `embers`, `lensFlare`, `sniperScope`, `bulletTime`, `smokeBomb`, `rosePetals`, `bokeh`, `sunbeams`, `rainDrops`, `flashbackGlow`, `spotlight`.
- **Filtros y transiciones por género**: infantiles (`pastel`, `dreamy`, `starWipe`, `circlePop`), terror (`vhs`, `horror`, `nightVision`, `bloodWipe`, `staticCut`), acción (`tealOrange`, `thermal`, `slashCut`, `shatter`) y drama (`melancholy`, `goldenHour`, `dissolve`, `curtain`).
- **Blur real y efectos de velocidad**: `blur` (`0`–`1`) con `blurMode`: `none`, `soft`, `radial` (velocidad/impacto), `motion` (motion blur direccional), `depth` (enfoque selectivo en bordes).
- **Transiciones cinematográficas (`transition` + `transitionDur`)**: `cut`, `fade`, `flash` (destello blanco), `whipLeft`, `whipRight` (barrido rápido con blur), `wipeLeft`, `wipeRight`, `iris`, `glitchCut`.
- **Tomas aéreas de dron sobre cualquier escenario 3D (`camera`)**: `aerialOrbit`, `aerialSweep`, `aerialTop`.
- **Acciones de tiroteo y forcejeo (`actions` + `props`)**: `aim`, `shoot` (con retroceso y destello), `takeCover`, `grapple` (forcejeo cuerpo a cuerpo), `shove`, `block`, `hitReact`, y objeto `gun`. SFX añadidos: `gunshot`, `burst`, `ricochet`, `struggle`.
- **Combate anime coreografiado (`captions[].combat`)**:
  - Lista de intercambios sincronizados `{ start, end, attacker, defender, move, defense, knockback, behind, color }`.
  - Movimientos coreografiados (`move`): `dash` (flash-step), `combo` (3 golpes fluidos con defensa automática), `kick` (patada alta con hitstop y knockback), `uppercut` (gancho ascendente con lanzamiento parabólico), `clash` (choque de fuerzas en el centro con chispas y ondas), `parry` (desvío y contraataque), `powerUp` (carga de aura).
  - Acciones individuales también usables directo en `actions[]`: `dash`, `combo`, `kick`, `uppercut`, `clash`, `parry`, `knockback`, `powerUp`.
  - Incluye **hitstop** automático (congelación de impacto de 60–90 ms), **smear arcs** en golpes, **auras** y SFX `animeClash`, `flashStep`, `powerAura`. Ver demo `demos/combate-anime-coreografiado.json`.
- **Control de multitudes y reacciones (`crowdMode`, `crowdDensity`, `crowdSpeed`, `crowdFocus` y eventos `type: "crowd"`)**:
  - Por plano en `captions[]`: `crowdMode` elige el comportamiento de los peatones (`normal`, `auto` reacción automática a disparos/explosiones/peleas/apagones/celebraciones, `gossip` chismear en parejas con globos `···`, `watch` curiosear/bochinche apuntando o grabando con celular, `run` correr rápido, `panic` huir en pánico con brazos arriba y `!`, `shock` congelados en sorpresa con `?!`, `cheer` celebrar/aplaudir saltando, `protest` protesta/agitación, `scatter` dispersarse y vaciar la calle).
  - Parámetros opcionales por plano: `crowdDensity` (`0`–`1`), `crowdSpeed` (`0.2`–`3`), `crowdFocus` (`"actors"` o coordenada X de `-10` a `10`).
  - Cambios a mitad de plano con `events`: `{"type": "crowd", "start": 7.5, "end": 12, "mode": "panic", "speed": 1.4, "focus": 0}` (admite `after` y `delay`).
  - Nuevos SFX de multitud: `crowdMurmur`, `crowdGasp`, `crowdPanic`. Ver demo `demos/control-multitudes.json`.


### Sonido CC0 integrado (M2)

- 424 muestras locales: selección exacta con `sfx:"sample:impact-sounds/footstep_concrete_000"` o `sfx:"sample:field/dog"`. Consulta `assets/sfx-library/manifest.json` para todos los IDs (añadir prefijo sample:).
- Presets SFX con variaciones: `pop`, `boing`, `whoosh`, `hit`, `glass`, `door`, `doorOpen`, `knock`, `creak`, `footstep`, `footstepWood`, `footstepGrass`, `siren`, `thunder`, `horn`, `bell`, `applause`, `laugh`, `dog`, `alarm`, `typing`, `coin`, `paper`, `fabric`, `woodHit`, `metalHit`, `metalLatch`, `explosion`, `laser`, `digital`, `notification`, `motorbike`, `truck`, `train`, `birds`. Los anteriores siguen disponibles.
- Ambientes grabados: `rain`, `wind`, `night`, `park`, `motorbike`, `truck`, `train`. City, indoor, tension conservan sintetizador.
- `sfxGain` y `ambienceGain`: 0–1.5, por defecto 1. Se reproducen y exportan con la escena. Ejemplo: `{"sfx":"doorOpen","ambience":"rain","sfxGain":0.8,"ambienceGain":0.5}`.


## Motor de voz IA local (M2 Voice Engine)

En Windows abre `Abrir-Editor-Con-Voces.cmd`. El generador local lee los diálogos de cada escena, añade audio real y ajusta su duración; los carteles quedan silenciosos. En `characters[].voice.profile` usa `auto`, `studio-neutral`, `studio-grave`, `studio-aguda`, `studio-calma`, `studio-clara` o un ID local `ref-…` de una voz expresamente autorizada. Cada perfil se mantiene entre escenas. `voice.rate` controla velocidad IA, `captions[].voiceStyle` guía la energía y tratamiento del diálogo. La duración no se comprime; si hace falta, se amplía la escena y se desplazan las posteriores sin superar 300 segundos. Los WAV generados entran en la mezcla offline y el MP4, a diferencia de la TTS del navegador. GitHub Pages no ejecuta el backend Python; usa la instalación local o importa WAV previamente generados. [Guía del motor de voz](VOICE-ENGINE.md).
