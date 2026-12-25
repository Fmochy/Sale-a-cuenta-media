# Herramientas para Apify

- `bulk-file-downloader/`: descarga masiva de archivos con conversión de imágenes. Lista para publicar.

Pruebas, desde la carpeta de la herramienta y con `requirements.txt` instalado: `python tests/test_core.py` y `python tests/e2e.py`.

Los eventos de cobro (`file-downloaded`, `image-converted`) ya están en el código, pero solo actúan si en Apify se le pone precio.
