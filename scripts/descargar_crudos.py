"""
descargar_crudos.py
Descarga los crudos del Release de GitHub y verifica cada archivo contra
data/raw/MANIFEST.csv (SHA-256).

Los crudos (≈414 MB sin comprimir) no viven en el repositorio: GitHub Pages
los publicaría junto con el sitio. Están en Releases de GitHub (ver PAQUETES).

Uso:
    python scripts/descargar_crudos.py            # descarga, descomprime y verifica
    python scripts/descargar_crudos.py --verificar # solo verifica lo que ya está en data/raw

Sin dependencias fuera de la biblioteca estándar.
"""
import csv
import hashlib
import io
import sys
import urllib.request
import zipfile
from pathlib import Path

REPO = 'santiagohernandezrincon/observatorio-electoral-boyaca'
# Cada Release agrega crudos; se bajan todos en orden.
#   crudos-v1: los 35 originales (≈28 MB)
#   crudos-v2: presidencia 2022, JAL 2019 y 2023, consultas 2026 (mesa a mesa, Boyacá)
PAQUETES = [('crudos-v1', 'crudos-boyaca-v1.zip'), ('crudos-v2', 'crudos-boyaca-v2.zip')]

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / 'data' / 'raw'
MANIFEST = RAW / 'MANIFEST.csv'


def sha256(ruta):
    h = hashlib.sha256()
    with open(ruta, 'rb') as f:
        for bloque in iter(lambda: f.read(1 << 20), b''):
            h.update(bloque)
    return h.hexdigest()


def verificar():
    with open(MANIFEST, encoding='utf-8') as f:
        filas = list(csv.DictReader(f, delimiter=';'))
    malos = []
    for fila in filas:
        ruta = RAW / fila['archivo']
        if not ruta.exists():
            malos.append((fila['archivo'], 'no existe'))
        elif sha256(ruta) != fila['sha256']:
            malos.append((fila['archivo'], 'huella distinta'))
    for nombre, motivo in malos:
        print(f'  ✗ {nombre}: {motivo}')
    print(f'{len(filas) - len(malos)} de {len(filas)} archivos coinciden con el manifiesto.')
    return not malos


def descargar():
    for tag, zip_ in PAQUETES:
        url = f'https://github.com/{REPO}/releases/download/{tag}/{zip_}'
        print(f'Descargando {url} …')
        try:
            with urllib.request.urlopen(url) as r:
                datos = r.read()
        except Exception as e:
            print(f'  ✗ no se pudo bajar {tag}: {e}')
            continue
        print(f'{len(datos) / 1e6:.1f} MB descargados. Descomprimiendo en {RAW} …')
        with zipfile.ZipFile(io.BytesIO(datos)) as z:
            for info in z.infolist():
                nombre = Path(info.filename).name
                if not nombre.endswith('.csv') or nombre == 'MANIFEST.csv':
                    continue  # el manifiesto del repo manda
                (RAW / nombre).write_bytes(z.read(info))


if __name__ == '__main__':
    if '--verificar' not in sys.argv:
        descargar()
    sys.exit(0 if verificar() else 1)
