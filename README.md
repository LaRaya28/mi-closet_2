# Mi clóset

Clóset digital que se instala en el teléfono. Se toma la foto de la prenda, la app le quita el fondo y con las prendas se arman outfits.

Las fotos y los datos quedan solo en el teléfono. Este repositorio tiene el código, nada más. Para el clima, la app le manda a Open-Meteo la zona redondeada a 1 km.

- `app/`: la app. `web-extra/`: lo que la hace instalable y sin internet.
- `node armar-web.mjs` arma `web/`. Lo que se ve en la página está en la rama `gh-pages`.
- `npm test`: pruebas de la lógica.

Usa U-2-Net (Apache-2.0), ONNX Runtime Web (MIT) y Familjen Grotesk (OFL 1.1). Datos del clima: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
