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
