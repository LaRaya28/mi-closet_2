# De dónde salen los pesos del estampado

`verEstampado` (en `app/js/logica.js`) es una regresión logística sobre los 8 rasgos de `rasgosTela`.

- Fotos: [clothing-dataset-small](https://github.com/alexeygrigorev/clothing-dataset-small), `validation` completo y 25 por categoría de `test`, sin zapatos ni gorras, recortadas con la misma app. No están en este repositorio.
- Etiquetas puestas a ojo: estampado = dibujo en casi toda la prenda. Un logo o un dibujo al centro cuenta como liso. Las dudosas quedaron por fuera.
- 398 prendas, 113 con estampado. Validación cruzada de 10 partes: 92 % de acierto; 15 lisas marcadas como estampadas y 15 al revés.
- Falla con camisas muy arrugadas (las ve estampadas) y con franjas muy anchas o dibujos muy tenues (las ve lisas). Por eso la casilla se puede cambiar a mano.
