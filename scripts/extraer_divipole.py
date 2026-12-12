"""
extraer_divipole.py
Extrae los puestos de votación de Boyacá de la DIVIPOLE oficial de la
Registraduría (PDF) a data/puestos/divipole_2026_boyaca.csv.

Fuente: "Divipole definitiva Elecciones Congreso 2026" (formato DEFT76,
fecha de corte 30/01/2026), publicada por la Registraduría Nacional:
https://wapp.registraduria.gov.co/electoral/2026/congreso-de-la-republica/IMG/pdf/Divipole_definitiva_%20Elecciones_Congreso_2026_GEO_CITREP_Exterior_L_V_v5.pdf

El PDF (25 MB) no se versiona. Para regenerar:
    pip install pdfplumber
    python scripts/extraer_divipole.py <ruta_al_pdf>

Una fila de datos es la que empieza con los 4 códigos dd/mm/zz/pp.
Boyacá es dd = 07 en la numeración de la Registraduría (no el 15 de DANE).

Validaciones que corre (y que deben pasar):
  - 398 puestos, 123 municipios, sin códigos repetidos
  - mujeres + hombres = total en cada puesto
  - todos con latitud/longitud
"""
import csv
import re
import sys
from pathlib import Path

import pdfplumber

SALIDA = Path(__file__).resolve().parent.parent / 'data' / 'puestos' / 'divipole_2026_boyaca.csv'
COLUMNAS = ['DEP', 'MUN', 'ZONA', 'PUESTO', 'MUNNOMBRE', 'PUESNOMBRE', 'COMUNA', 'DIRECCION',
            'MUJERES', 'HOMBRES', 'CENSO', 'MESAS', 'LAT', 'LON', 'PAGINA_PDF']


def extraer(pdf_path):
    filas = []
    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages):
            for tabla in page.extract_tables():
                for r in tabla:
                    c = [(x or '').replace('\n', ' ').strip() for x in r]
                    if len(c) >= 16 and c[0] == '07' and all(re.fullmatch(r'\d{1,3}', x) for x in c[:4]):
                        dd, mm, zz, pp, _dep, mun, puesto, comuna, direc, muj, hom, tot, mesas, lat, lon = c[:15]
                        filas.append([dd, mm, zz, pp, mun, puesto, comuna, direc,
                                      int(muj), int(hom), int(tot), int(mesas), lat, lon, i + 1])
    return filas


def validar(filas):
    claves = [(f[1], f[2], f[3]) for f in filas]
    assert len(filas) == 398, f'se esperaban 398 puestos, hay {len(filas)}'
    assert len(set(f[1] for f in filas)) == 123, 'se esperaban 123 municipios'
    assert len(set(claves)) == len(claves), 'códigos de puesto repetidos'
    assert all(f[8] + f[9] == f[10] for f in filas), 'mujeres + hombres != total'
    assert all(f[12] and f[13] for f in filas), 'puestos sin coordenadas'


if __name__ == '__main__':
    filas = extraer(sys.argv[1])
    validar(filas)
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    with open(SALIDA, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(COLUMNAS)
        w.writerows(filas)
    print(f'{len(filas)} puestos → {SALIDA}  (censo total {sum(f[10] for f in filas):,}, mesas {sum(f[11] for f in filas):,})')
