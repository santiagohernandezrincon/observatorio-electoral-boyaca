"""
extraer_divipole.py
Extrae los puestos de votación de Boyacá de una DIVIPOLE oficial de la
Registraduría (PDF, formato DEFT76) a data/puestos/.

DIVIPOLE usadas (los PDF, de 20-25 MB, no se versionan):
  congreso    Congreso 2026, corte 30/01/2026 → divipole_2026_boyaca.csv
              https://wapp.registraduria.gov.co/electoral/2026/congreso-de-la-republica/IMG/pdf/Divipole_definitiva_%20Elecciones_Congreso_2026_GEO_CITREP_Exterior_L_V_v5.pdf
  presidencia Presidente 2026, corte 26/04/2026 → divipole_2026_presidencia_boyaca.csv
              https://www.registraduria.gov.co/IMG/pdf/divipole_definitiva_2026.pdf

Para regenerar:
    pip install pdfplumber
    python scripts/extraer_divipole.py <ruta_al_pdf> congreso|presidencia

Las dos versiones del formato ordenan distinto las columnas (la de
presidencia pone censo y mesas antes de comuna y dirección); el script
detecta el orden por el encabezado de la tabla.

Una fila de datos es la que empieza con los 4 códigos dd/mm/zz/pp.
Boyacá es dd = 07 en la numeración de la Registraduría (no el 15 de DANE).

Validaciones que corre (y que deben pasar):
  - 380-420 puestos (398 en Congreso 2026), 123 municipios, sin códigos repetidos
  - mujeres + hombres = total en cada puesto
  - todos con latitud/longitud
"""
import csv
import re
import sys
from pathlib import Path

import pdfplumber

DESTINO = Path(__file__).resolve().parent.parent / 'data' / 'puestos'
SALIDAS = {'congreso': 'divipole_2026_boyaca.csv', 'presidencia': 'divipole_2026_presidencia_boyaca.csv'}
COLUMNAS = ['DEP', 'MUN', 'ZONA', 'PUESTO', 'MUNNOMBRE', 'PUESNOMBRE', 'COMUNA', 'DIRECCION',
            'MUJERES', 'HOMBRES', 'CENSO', 'MESAS', 'LAT', 'LON', 'PAGINA_PDF']


def extraer(pdf_path):
    filas = []
    orden = None   # posiciones de las columnas, leídas del encabezado
    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages):
            for tabla in page.extract_tables():
                for r in tabla:
                    c = [(x or '').replace('\n', ' ').strip() for x in r]
                    if c[:4] == ['dd', 'mm', 'zz', 'pp']:
                        low = [x.lower() for x in c]
                        idx = lambda nombre: next(j for j, x in enumerate(low) if x.startswith(nombre))
                        orden = {k: idx(k) for k in ['municipio', 'puesto', 'comuna', 'dirección', 'mujeres',
                                                     'hombres', 'total', 'mesas', 'latitud', 'longitud']}
                        continue
                    if orden and len(c) >= 15 and c[0] == '07' and all(re.fullmatch(r'\d{1,3}', x) for x in c[:4]):
                        g = lambda k: c[orden[k]]
                        filas.append([c[0], c[1], c[2], c[3], g('municipio'), g('puesto'), g('comuna'), g('dirección'),
                                      int(g('mujeres')), int(g('hombres')), int(g('total')), int(g('mesas')),
                                      g('latitud'), g('longitud'), i + 1])
    return filas


def validar(filas):
    claves = [(f[1], f[2], f[3]) for f in filas]
    assert 380 <= len(filas) <= 420, f'número de puestos inesperado: {len(filas)}'
    assert len(set(f[1] for f in filas)) == 123, 'se esperaban 123 municipios'
    assert len(set(claves)) == len(claves), 'códigos de puesto repetidos'
    assert all(f[8] + f[9] == f[10] for f in filas), 'mujeres + hombres != total'
    assert all(f[12] and f[13] for f in filas), 'puestos sin coordenadas'


if __name__ == '__main__':
    tipo = sys.argv[2] if len(sys.argv) > 2 else 'congreso'
    SALIDA = DESTINO / SALIDAS[tipo]
    filas = extraer(sys.argv[1])
    validar(filas)
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    with open(SALIDA, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(COLUMNAS)
        w.writerows(filas)
    print(f'{len(filas)} puestos → {SALIDA}  (censo total {sum(f[10] for f in filas):,}, mesas {sum(f[11] for f in filas):,})')
