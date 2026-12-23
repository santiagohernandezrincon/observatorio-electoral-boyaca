"""
procesar_puestos.py
Resultados por puesto de votación para todo Boyacá, cruzados con la
DIVIPOLE 2026 (coordenadas, censo y mesas).

Entradas
  data/puestos/divipole_2026_boyaca.csv   (ver scripts/extraer_divipole.py)
  data/raw/*.csv                          (crudos a nivel de mesa)

Salidas (data/puestos/)
  puestos_boyaca.json            un registro por puesto de la DIVIPOLE 2026
  resultados_{anio}_{cargo}.json uno por elección con datos por mesa

Solo hay crudos por mesa para 2016 (plebiscito), 2019, 2022, 2023 y 2026.
Los de 2010-2018 vienen agregados por municipio y no sirven aquí.

Cruce: por código de la Registraduría (municipio-zona-puesto), no por
nombre. Un código puede cambiar de sede entre elecciones; cuando el nombre
del puesto en esa elección se parece poco al de la DIVIPOLE 2026 se marca
`sede` con la similitud (0-1) para que la interfaz avise.

Censo: cada elección usa la DIVIPOLE de esa elección (Congreso 2026, corte
30/01/2026; Presidencia 2026, corte 26/04/2026). Cuando hay censo, cada
puesto lleva `cen` y la elección `censo_valido` = True; si no, la interfaz
no calcula participación.

Definiciones (por puesto)
  suf  sufragantes: todas las tarjetas (candidatos, listas, blanco, nulos,
       no marcados), sumando todas las circunscripciones
  bl, nu, nm   votos en blanco, nulos y no marcados
  par  [[partido_crudo, votos], ...]  votos por partido/lista (incluye el
       voto solo por la lista), de mayor a menor
  can  [[candidato, partido_crudo, votos], ...] los 10 más votados
       (todos, en cargos de un solo elegido; sin filas de voto solo por la lista)
El nombre del partido se deja como viene en el crudo, igual que en los CSV
por municipio: la normalización final la hace resolverPartido() en JS.

Uso:  python scripts/procesar_puestos.py
"""
import csv
import json
import re
import sys
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from procesar_raw import formatear_nombre  # noqa: E402

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / 'data' / 'raw'
OUT = BASE / 'data' / 'puestos'
DIVIPOLE = OUT / 'divipole_2026_boyaca.csv'                 # ubicación base (Congreso 2026)
DIVIPOLE_PRESIDENCIA = OUT / 'divipole_2026_presidencia_boyaca.csv'

CARGO = {'alcaldia': 'alcalde', 'gobernacion': 'gobernador', 'asamblea': 'asamblea', 'concejo': 'concejo',
         'camara': 'camara', 'senado': 'senado', 'presidencia_1v': 'presidencia_1v', 'presidencia_2v': 'presidencia_2v',
         'jal': 'jal', 'consultas': 'consultas'}
# Censo por puesto de cada elección: solo donde hay una DIVIPOLE de esa elección.
# Con el censo de Congreso, la presidencial daba puestos muy por encima del
# 100 %; con el suyo (corte 26/04/2026) cuadra con el boletín oficial.
CENSO_POR_ELECCION = {
    ('2026', 'camara'): 'congreso', ('2026', 'senado'): 'congreso',
    ('2026', 'presidencia_1v'): 'presidencia', ('2026', 'presidencia_2v'): 'presidencia',
}
FUENTES_CENSO = {
    'congreso': 'DIVIPOLE Congreso 2026, corte 30/01/2026',
    'presidencia': 'DIVIPOLE Presidencia 2026, corte 26/04/2026',
}
FUENTE_CENSO = FUENTES_CENSO['congreso']
TOP_CANDIDATOS = 10
# En cargos de un solo elegido se guardan todos los candidatos: la interfaz
# arma el resultado del puesto a partir de ellos (el partido sale del
# candidato, como en el resto del sitio).
UNINOMINALES = {'alcalde', 'gobernador', 'presidencia_1v', 'presidencia_2v'}

ESPECIALES = {'VOTOS EN BLANCO': 'bl', 'VOTOS NULOS': 'nu', 'VOTOS NO MARCADOS': 'nm', 'TARJETAS NO MARCADAS': 'nm'}


def norm(x):
    x = unicodedata.normalize('NFD', str(x).upper())
    x = ''.join(c for c in x if not unicodedata.combining(c))
    return re.sub(r'\s+', ' ', re.sub(r'[^A-Z0-9 ]', ' ', x)).strip()


def norm_sede(x):
    x = norm(x)
    for a, b in [('INSTITUCION EDUCATIVA', 'IE'), ('COLEGIO', 'COL'), ('ESCUELA', 'ESC'),
                 ('CONCENTRACION', 'CONC'), ('SEDE', 'SD')]:
        x = x.replace(a, b)
    return x


def tipo_especial(candidato):
    c = norm(candidato)
    for k, v in ESPECIALES.items():
        if c.startswith(k):
            return v
    return None


def leer_divipole():
    dv = pd.read_csv(DIVIPOLE, sep=';', dtype=str)
    for c in ['MUJERES', 'HOMBRES', 'CENSO', 'MESAS']:
        dv[c] = dv[c].astype(int)
    dv['COD'] = dv.MUN + '-' + dv.ZONA + '-' + dv.PUESTO
    return dv


def nombres_municipio():
    """La DIVIPOLE trunca algunos nombres ('SAN PABLO DE BO'); se toman del crudo 2026."""
    d = pd.read_csv(RAW / '2026_camara.dta.csv', dtype=str, usecols=['MUN', 'MUNNOMBRE'])
    return dict(d.drop_duplicates('MUN').values)


def cargar_mesa(ruta):
    """Devuelve un DataFrame uniforme: COD, PUESNOMBRE, PARCOD, PARNOMBRE, CANCOD, CANNOMBRE, VOTOS."""
    nombre = ruta.name
    if nombre.startswith('2016_plebiscito'):
        d = pd.read_csv(ruta, dtype=str)
        d = pd.DataFrame({'MUN': d['Cod...3'], 'ZONA': d['Cod...5'], 'PUESTO': d['Cod...7'],
                          'PUESNOMBRE': d['Puesto'], 'PARCOD': d['Tipo de votación'],
                          'PARNOMBRE': d['Tipo de votación'], 'CANCOD': d['Tipo de votación'],
                          'CANNOMBRE': d['Tipo de votación'], 'VOTOS': d['Total']})
    else:
        sep = ';' if open(ruta, encoding='utf-8').readline().count(';') > 3 else ','
        d = pd.read_csv(ruta, dtype=str, sep=sep)
        if 'DEPNOMBRE' in d.columns:
            d = d[d.DEPNOMBRE.str.strip().str.upper() == 'BOYACA']
            d = d.rename(columns={'PAR': 'PARCOD', 'CAN': 'CANCOD'})
        else:
            d = d[d['Nombre Departamento'].str.strip().str.upper() == 'BOYACA']
            d = d.rename(columns={'Código Municipio': 'MUN', 'Código Zona': 'ZONA', 'Código Puesto': 'PUESTO',
                                  'Nombre Puesto': 'PUESNOMBRE', 'Código Partido': 'PARCOD',
                                  'Nombre Partido': 'PARNOMBRE', 'Código Candidato': 'CANCOD',
                                  'Nombre Candidato': 'CANNOMBRE', 'Total Votos': 'VOTOS'})
    d = d.copy()
    d['COD'] = d.MUN.str.zfill(3).str[-3:] + '-' + d.ZONA.str.zfill(2) + '-' + d.PUESTO.str.zfill(2)
    d['VOTOS'] = pd.to_numeric(d.VOTOS, errors='coerce').fillna(0).astype(int)
    for c in ['PARNOMBRE', 'CANNOMBRE', 'PUESNOMBRE']:
        d[c] = d[c].astype(str).str.strip()
    return d[['COD', 'PUESNOMBRE', 'PARCOD', 'PARNOMBRE', 'CANCOD', 'CANNOMBRE', 'VOTOS']]


def es_plancha(row):
    cod = str(row.CANCOD).strip()
    if cod and set(cod) == {'0'}:
        return True
    return norm(row.CANNOMBRE).replace(' ', '') == norm(row.PARNOMBRE).replace(' ', '')


def censos():
    out = {}
    for tipo, ruta in [('congreso', DIVIPOLE), ('presidencia', DIVIPOLE_PRESIDENCIA)]:
        if ruta.exists():
            d = pd.read_csv(ruta, sep=';', dtype=str)
            out[tipo] = dict(zip(d.MUN + '-' + d.ZONA + '-' + d.PUESTO, d.CENSO.astype(int)))
    return out


def procesar(ruta, anio, cargo, dv, censos_por_tipo=None):
    d = cargar_mesa(ruta)
    plebiscito = cargo == 'plebiscito'
    d['ESP'] = d.CANNOMBRE.map(tipo_especial)
    dvn = dict(zip(dv.COD, dv.PUESNOMBRE))

    tipo_censo = CENSO_POR_ELECCION.get((anio, cargo))
    censo = (censos_por_tipo or {}).get(tipo_censo) if tipo_censo else None
    puestos, sin_ubicacion = {}, []
    for cod, g in d.groupby('COD', sort=True):
        reg = {'n': g.PUESNOMBRE.iloc[0], 'suf': int(g.VOTOS.sum())}
        if censo and cod in censo:
            reg['cen'] = censo[cod]
        for k in ['bl', 'nu', 'nm']:
            reg[k] = int(g.loc[g.ESP == k, 'VOTOS'].sum())
        validos = g[g.ESP.isna()]
        par = validos.groupby('PARNOMBRE').VOTOS.sum().sort_values(ascending=False)
        reg['par'] = [[p, int(v)] for p, v in par.items() if v > 0]
        if not plebiscito:
            cand = validos[~validos.apply(es_plancha, axis=1)] if len(validos) else validos
            cand = cand.groupby(['CANNOMBRE', 'PARNOMBRE']).VOTOS.sum().sort_values(ascending=False)
            reg['can'] = [[formatear_nombre({'nombres': c, 'primer_apellido': '', 'segundo_apellido': ''}), p, int(v)]
                          for (c, p), v in (cand if cargo in UNINOMINALES else cand.head(TOP_CANDIDATOS)).items() if v > 0]
        if cod in dvn:
            generico = norm(reg['n']).startswith('PUESTO CABECERA')
            sim = SequenceMatcher(None, norm_sede(reg['n']), norm_sede(dvn[cod])).ratio()
            if not generico and sim < 0.45:
                reg['sede'] = round(sim, 2)
        else:
            sin_ubicacion.append({'cod': cod, 'n': reg['n'], 'suf': reg['suf']})
        puestos[cod] = reg

    salida = {
        'anio': anio, 'cargo': cargo,
        'censo_valido': bool(censo),
        'fuente_censo': FUENTES_CENSO[tipo_censo] if censo else None,
        'fuente_resultados': f'data/raw/{ruta.name}',
        'sin_ubicacion': sin_ubicacion,
        'puestos': puestos,
    }
    destino = OUT / f'resultados_{anio}_{cargo}.json'
    with open(destino, 'w', encoding='utf-8') as f:
        json.dump(salida, f, ensure_ascii=False, separators=(',', ':'))
    return salida, destino


def validar_contra_municipal(salida, anio, cargo, mun_cod_nombre):
    """La suma por puesto de votos a partidos debe igualar el CSV por municipio del sitio."""
    ruta = BASE / 'data' / f'votos_partido_municipio_{anio}_{cargo}.csv'
    if not ruta.exists():
        return 'sin CSV municipal para comparar'
    ref = pd.read_csv(ruta, sep=';', dtype={'VOTOS': int})
    ref_tot = ref.VOTOS.sum()
    suma = sum(v for p in salida['puestos'].values() for _, v in p['par'])
    dif = suma - ref_tot
    return f'puestos {suma:,} vs municipal {ref_tot:,} (dif {dif:+,}, {dif / ref_tot:+.3%})'


def main():
    dv = leer_divipole()
    mun = nombres_municipio()
    puestos = {}
    for r in dv.itertuples():
        puestos[r.COD] = {'mun': mun.get(r.MUN, r.MUNNOMBRE), 'n': r.PUESNOMBRE, 'dir': r.DIRECCION if isinstance(r.DIRECCION, str) else '',
                          'com': r.COMUNA if isinstance(r.COMUNA, str) else '',
                          'lat': round(float(r.LAT), 6), 'lon': round(float(r.LON), 6),
                          'censo': r.CENSO, 'muj': r.MUJERES, 'hom': r.HOMBRES, 'mesas': r.MESAS}
    with open(OUT / 'puestos_boyaca.json', 'w', encoding='utf-8') as f:
        json.dump({'fuente': FUENTE_CENSO, 'puestos': puestos}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'puestos_boyaca.json: {len(puestos)} puestos')

    tareas = [(RAW / '2016_plebiscito_boyaca.csv', '2016', 'plebiscito')]
    for ruta in sorted(RAW.glob('20*.dta.csv')):
        anio, resto = ruta.name.split('_', 1)
        cargo_raw = resto.replace('.dta.csv', '')
        if int(anio) >= 2019 and cargo_raw in CARGO:
            tareas.append((ruta, anio, CARGO[cargo_raw]))

    disponibles = {}
    cens = censos()
    for ruta, anio, cargo in tareas:
        salida, destino = procesar(ruta, anio, cargo, dv, cens)
        p = salida['puestos']
        con_ubic = len(p) - len(salida['sin_ubicacion'])
        sede = sum(1 for x in p.values() if 'sede' in x)
        if salida['censo_valido']:
            con = [x for x in p.values() if 'cen' in x]
            part = sum(x['suf'] for x in con) / sum(x['cen'] for x in con)
            mas100 = sum(1 for x in con if x['suf'] > x['cen'])
            print(f'    censo {salida["fuente_censo"]}: participación {part:.2%}, puestos >100 %: {mas100}')
        print(f'{destino.name:38} puestos {len(p):3} | ubicados {con_ubic:3} | sede distinta {sede:2} | '
              f'{destino.stat().st_size / 1024:5.0f} KB | {validar_contra_municipal(salida, anio, cargo, mun)}')
        disponibles.setdefault(anio, []).append(cargo)

    with open(OUT / 'indice.json', 'w', encoding='utf-8') as f:
        json.dump(disponibles, f, ensure_ascii=False)
    print('indice.json:', disponibles)


if __name__ == '__main__':
    main()
