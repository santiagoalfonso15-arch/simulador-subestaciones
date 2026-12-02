# Cómo publicar el simulador en GitHub Pages

1. Entre a https://github.com e inicie sesión (o cree una cuenta gratuita).
2. Botón **New repository**. Nombre sugerido: `simulador-subestaciones`. Márquelo **Public** y créelo.
3. En el repositorio nuevo: **Add file → Upload files**. Descomprima el zip y arrastre **todo el contenido de la carpeta** (index.html, simulador.html, los .js, la carpeta img y el archivo .nojekyll). Botón **Commit changes**.
   - Si el archivo `.nojekyll` no se ve en su explorador (está oculto), no pasa nada: la página funciona igual.
4. Vaya a **Settings → Pages**. En *Build and deployment*, *Source* = **Deploy from a branch**, *Branch* = **main** y carpeta **/ (root)**. Guardar.
5. Espere uno o dos minutos. La dirección queda así: `https://SU-USUARIO.github.io/simulador-subestaciones/`
6. Para entregarlo al profesor: **Settings → General → Danger Zone → Transfer ownership** y escriba el usuario de GitHub del profesor. También puede solo compartirle el enlace.

Para probarlo sin internet en el computador basta con abrir `index.html` con doble clic (el patio 3D sí necesita internet para cargar Three.js).
