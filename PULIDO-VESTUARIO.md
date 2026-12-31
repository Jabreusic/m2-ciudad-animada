# Ampliacion del vestuario Cartoon9

- Chaqueta, hoodie con panel 3D de capucha y sueter: corte individual, volumen de manga y puños; costuras y detalles anclados a la malla en vez de estampados sobre el plano de camara. Se mantiene el estilo Cartoon9.
- Calzado con pantalones, joggers o shorts: tenis previos intactos; formal, botas, sandalias y tacones pasan por el mismo bufer de profundidad que las piernas. Las suelas usan la geometria de apoyo y giran con el pie; la bota sigue la tibia. La paleta de cada tipo se comparte en CPU y GPU. No se cambia el cuerpo ni la posicion de los huesos.
- Los vestidos, faldas y otros abrigos aun usan su ruta anterior. Tampoco es una simulacion fisica de tela completa.
- Prueba: node --test tests/cartoon9-wardrobe-expanded.test.mjs. 24 muestras: cuatro combinaciones y seis acciones/angulos, sin triangulos colapsados, articulaciones identicas en CPU/GPU y busqueda determinista. Diferencia fuerte max. 0.113% de pixeles en la comparacion CPU/GPU. 
- Regresiones: 35 muestras originales con GPU activo, 112 muestras de pelvis/sentado, tests de pantalones, malla y continuidad IK. Un test previo de desvanecimiento de nariz lateral de Japosai falla identicamente en c530ca4 (0.351023 > 0.25); no es una regresion del vestuario.
