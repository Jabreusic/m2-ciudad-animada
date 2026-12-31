# Sprint 03 — Ropa y cara Cartoon9

Base d12921a. No cambia el esqueleto, las voces, las acciones ni los proyectos existentes.

- La cara de tres cuartos ahora corrige el plano de la órbita lejana para que el iris, párpado y ceja conserven dibujo, separación del otro ojo y una salida progresiva hacia el perfil. Se respeta el material de cabeza y profundidad; de espaldas no dibuja ojos ni boca. La nariz conserva más detalle de 3/4 y la cavidad bucal se aleja levemente del contorno en el rango intermedio. Es un ajuste gráfico de cartoon, no un sistema nuevo de anatomía facial.
- Variación de holgura por corte de prenda, con armholes soldados y pesos originales. Costura de dobladillo, panel lateral, pequeños pliegues que responden a elevación de brazo y flexión de cadera. El modelo urbano conserva su propia geometría.
- Los estampados de torso se ajustan al espacio real del cuerpo: camiseta mediana; polo, camisa y blusa como insignia más discreta; uniformes y batas como distintivo pequeño. Se recortan en el material y profundidad del torso. La tinta hereda luz/dye de tela y reduce saturación en prendas estructuradas; no se toca el icono original ni el JSON de cada episodio. Se respeta un x explícito fuera de la zona central y se restringe al panel. Este cambio limita tamaños grandes antiguos a propósito; no es aún un diseñador de patrones completo ni simulación física de tela.
- Las pruebas mantienen vía CPU y GPU comunes para la composición facial y la impresión. No se alteran activos de decoración.

## Evidencia y ejecución

`node tests/ropa-cara-sprint03.mjs` crea matrices ANTES y DESPUÉS en demos/ropa-cara-sprint03/ (evidencia local no versionada). 70 cabezas y 49 cuerpos por versión, siete actores, ángulos ±30/45/60/90, frontal y trasero; cuerpo agachado, celebrando, giro y habla. 70/70 cabezas y 49/49 cuerpos con GPU activa, sin fallback; a ±45 área del ojo lejano aprox. 59% del próximo. Comparación CPU/GPU de 35 vistas de cabeza y 14 poses de cuerpo: máximo de píxeles con diferencia >15 = 0.1252% cabeza y 0.0279% cuerpo. Los máximos no representan naturalidad; se revisaron los PNG visualmente.
    
Regresiones verificadas: astra-art, urban, cartoon9-mouth-profile (9 pruebas); manga/calzados (3 pruebas); cartoon9-editor y cartoon9-gpu-editor (3 pruebas). No se ha reexportado ningún episodio completo ni evaluado todos los actores personalizados.
