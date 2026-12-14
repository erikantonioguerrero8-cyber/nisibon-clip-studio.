# Nisibon Clip Studio

Aplicación web en español para seleccionar un fragmento de video y descargarlo como archivo WebM. Los videos se procesan localmente en el navegador; no se suben a un servidor.

## Ejecutar

Abre `index.html` en un navegador moderno o sirve este directorio con un servidor estático, por ejemplo:

```sh
python3 -m http.server 8000
```

Después visita `http://localhost:8000`. La exportación usa `MediaRecorder` y captura de video del navegador; se recomienda una versión reciente de Chrome, Edge o Firefox.
