# Prueba Tester

Aplicación web universal para probar teléfonos nuevos. Sin dependencias: HTML + CSS + JS.

## Pruebas incluidas
Colores/píxeles muertos, degradados, multitáctil, dibujo, cuadrícula, brillo, sensores, audio estéreo, vibración, cámara, batería/red e información del dispositivo.

## Uso
- **⛶ Pantalla completa**: botón en el menú y en la barra de cada prueba (en iPhone: Compartir → *Añadir a pantalla de inicio*).
- **🔗 Generar URL**: copia/comparte un enlace directo a la prueba actual (`#test=colors`, `#test=touch`, …).

## Ejecutar
Local: `python3 -m http.server 8000` y abrir `http://IP-DE-TU-PC:8000` en el teléfono.
Público: activar GitHub Pages (Settings → Pages → rama `main`, carpeta `/`) → `https://manuelbuapmx.github.io/Prueba-tester/`.

> Cámara, sensores y service worker requieren HTTPS (GitHub Pages lo incluye) o `localhost`.
