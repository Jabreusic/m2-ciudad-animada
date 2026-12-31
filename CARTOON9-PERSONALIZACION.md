# Cartoon9 · Personalización de personajes

Cartoon9 ya no requiere un ID del reparto de la sitcom. Un personaje nuevo con una configuración compatible utiliza la cabeza con malla, profundidad, boca articulada y oclusión 3D. La versión clásica y los perfiles aprobados se conservan. Esta versión aún no hace reconstrucción automática de una persona desde fotografías: se configura una caricatura paramétrica por rasgos.

## Campos del personaje

Se conservan `face`, `anatomy`, `hairConfig`, style, facialHair, headwear, eyewear, accessory y colores. La personalidad adicional es opcional en `characters[].cartoon9Look`.

```json
{
  "id":"nuevo_actor",
  "style":"braids",
  "headwear":"cap",
  "eyewear":"sunglasses",
  "facialHair":"goatee",
  "accessory":"chain",
  "cartoon9Look":{
    "capStyle":"backward",
    "headwearColor":"#202a35",
    "brimColor":"#496575",
    "frameColor":"#d0a357",
    "lensColor":"#98602e",
    "lensShape":"narrow",
    "metalColor":"#e8c96e",
    "earSide":"both",
    "piercings":["noseStud","earStud"],
    "marks":[{"kind":"tear","x":0,"y":-16,"size":5,"color":"#37404b"}],
    "chainLayers":3,
    "chainColor":"#e4c26e",
    "pendant":"square",
    "watch":true
  }
}
```

- capStyle: forward/backward/side. lensShape: rounded/round/narrow/square.
- Todos los colores: #RRGGBB.
- piercings: noseStud, noseRing, earStud, earHoop; earSide: left/right/both.
- marks: hasta 10. kind dot/tear/scar/bar/diamond, x -55..55 y -58..62 en coordenadas de cara; size 1..10, rotation opcional en grados.
- chainLayers 1..3, chainColor, pendant none/round/square/diamond. Para cadena usa accessory:chain. watch=true permite reloj junto con otro accesorio.
- El editor general contiene el detalle **Cartoon9 · accesorios avanzados** para aplicar JSON, y conserva estos datos al exportar, guardar o cargar la biblioteca.

## Geometría y compatibilidad

Gorra hacia delante, atrás o lateral; beanie, sombrero, bandana, diadema, headset, beret, corona, tiara, casco, casco táctico, cuernos, orejas, lazo y hélice poseen geometría de cabeza. Monturas de gafas, redondas, oscuras, visor y goggles. Lentes claros tienen marco sin cristal volumétrico; tintados son estilizados opacos. Trenzas y locs, afro, cabello largo y copete tienen volumen adicional. Los accesorios pasan por el mismo raster de profundidad, CPU o GPU. Los estilos especializados hood, veil, hijab, mask y balaclava mantienen el render calibrado V3 como fallback, no se ocultan ni se fuerzan a geometrías incorrectas.

El peinado/accesorios no tienen física secundaria de tela o pelo todavía. En ciertos perfiles se requieren ajustes artísticos finos de monturas y pelo.

## Verificación

demos/cartoon9-satira-artistas.json: dos caricaturas ilustrativas basadas en retratos públicos de Rochy RD y El Poeta Callejero. No son fotografías, imitaciones de voz ni atribuciones de hechos. Fuentes de referencia declaradas en metadata.

- 96 combinaciones de catálogo comprobadas por finitud de geometría, índices y materiales (no revisión visual de las 96).
- Ambas caricaturas renderizadas desde 0°,45°,90°,180° en GPU; desde 0°,90°,180° en CPU. Sin ojos visibles en tomas traseras.
- Editor real: el perfil con tres cadenas se editó a dos y se conservó en configuración.
- Reparto original y actor nuevo migrados por el editor; opción clásica aún funciona.

```
node --test tests/cartoon9-personalization.test.mjs tests/cartoon9-raster.test.mjs tests/cartoon9-global-default.test.mjs
node validate-project.mjs demos/cartoon9-satira-artistas.json --strict --json
```

## Grooming V2: peinados y tatuajes

Añadir `cartoon9Look.grooming` activa de forma explícita geometría de mechones anclados al cráneo, colas, moños y cerquillo con cobertura de pelo local al cráneo. Los personajes anteriores conservan su apariencia si no se configura este bloque. Los mechones giran en la misma malla, no son capas pegadas a cámara. La física secundaria dinámica todavía no está habilitada.

```json
{"cartoon9Look":{"grooming":{"fringe":"curtain","tail":"high","fade":"mid","lineup":"dominican","length":1.1},"marks":[{"kind":"star","x":-35,"y":25,"size":4}],"armTattoos":[{"kind":"rose","arm":"left","region":"forearm","position":0.5,"around":0,"size":1.3,"color":"#322b38"}]}}
```

- fringe: auto/none/wisps/bangs/curtain/sweep/locs/braids.
- tail: auto/none/high/low/twin/bun/puffs.
- fade: auto/none/low/mid/high/skin; lineup: auto/natural/straight/dominican/receding; length: 0.6–1.6.
- Nuevos marks: star/cross/heart/bolt/wave/rose.
- armTattoos: hasta 8, kind cross/star/heart/bolt/wave/rose/bands/diamond; arm left/right; region upper/forearm; position 0.15–0.85; around -180..180 grados; size 0.4–1.7; color #RRGGBB. Los tatuajes se proyectan sobre la malla del brazo en la pose real y se ocultan detrás de ropa o de otro brazo. Manga larga oculta los tatuajes de brazo.

`node --test tests/cartoon9-grooming.test.mjs tests/cartoon9-personalization.test.mjs`

En el editor abre Cartoon9 · accesorios avanzados y usa los selectores **Peinado detallado** y **Tatuaje de muestra**. El perfil JSON permite combinar y ajustar detalles sin cambiar los otros accesorios.


## Formas de cabello y barba del EP5

`cartoon9Look.hairForm: "frohawk"` con `style:"mohawk"` conserva la cresta afro original de Jabreu; `cartoon9Look.beardForm: "chinTuft"` con `facialHair:"goatee"` conserva la chiva debajo del mentón. Ambos campos admiten "default", y se conservan al abrir los proyectos del capítulo 5 sin una migración manual. Para conservar la forma exacta deja grooming sin valor; los peinados esculpidos nuevos son una opción distinta.
