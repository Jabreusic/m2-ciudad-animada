# M2 Unified Rig v1 — ruta experimental (2026-12-28)

> **Estado actual (29 dic 2026):** este documento conserva el historial del laboratorio y las pruebas de su etapa opt-in. El editor de producción usa el rig unificado y Cartoon9 por defecto mediante la nueva resolución de configuración. Para regresar al arte clásico usa visualVersion:classic; para desactivar el rig, enabled:false. GPU y contactos experimentales conservan sus opciones. La referencia vigente es GUIA-IA.md y capabilities.json en la raíz del proyecto. Las limitaciones históricas de este documento no describen necesariamente las capacidades actuales.

Activación explícita en JSON:
```json
{"metadata":{"m2UnifiedRig":{"enabled":true,"engine":"m2-unified-rig-v1","actors":["ciwa","joan"],"emotions":{"joan":[{"at":0,"mood":"angry"},{"at":3,"mood":"deadpan","blend":0.3}]},"turns":[{"actor":"ciwa","start":2,"end":3,"from":-1.15,"to":0.12}]}}}
```

El motor estándar sigue siendo la ruta predeterminada. Sin metadata explícita no se utiliza el nuevo render. La selección se evalúa por actor; unsupportedUnifiedReason indica las acciones, prendas y props no validados y delega al render anterior. No se cambia ningún episodio existente. La información de depuración se encuentra en engine.actors[i].unifiedReport.

Conecta el editor/exportador existente (CityEngine.renderAt -> actor.update): reutiliza body-rig 3D (torso/cabeza extremidades XYZ e IK), mano con dedos 3D/anclaje de vaso y profundidad, performance-engine/config y foot-lock, acting-director opcional (metadata.m2UnifiedRig.acting). Expresión explícita persistente; valores inválidos no activan auto. Mano anatómica derecha -> slot izquierdo en vista frontal, sin espejar geometría al girar. Pies calculados en distancia recorrida, no reloj; fase de apoyo cancela desplazamiento LINEAL idealizado; no se garantiza pisada para todas curvas/cámaras/escalas. Transición de asiento reduce pelvis y mantiene rodillas hacia delante.

Alcance comprobado visualmente: tres actores y sus rostros homologados; caminar, giro, asiento y vaso sostenido. Limitaciones: no pickup/handover física; no teléfono, moto, combate, instrumentos, todos los vestuarios ni interacción compleja; plano de la silla y contorno simplificado de la ropa requieren refinamiento. Los gestos todavía son simples y pueden existir contactos torso/brazo en algunas poses. El nuevo render no se ha aprobado para producción. La prueba 30 s es muda con subtítulos originales; no representa un capítulo final. El director opcional está conectado pero esta demo usa cues y emociones persistentes, no un guion adicional de acting.

Pruebas: node --test tests/unified-rig.test.mjs tests/rig3d*.test.mjs tests/acting-episode.test.mjs tests/performance-engine.test.mjs tests/character-v4-limbs.test.mjs (29 pasadas).
