"""
validar.py
Revisiones rápidas que deben pasar antes de cada commit. Atrapan los errores
que ya ocurrieron en este proyecto y pasaron en silencio:

  1. Nombres de municipio dañados o fuera de los 123 (caso 'BRICE?O', 2022).
  2. Resultados por puesto que no suman lo mismo que los CSV por municipio.
  3. Participación por puesto por encima del 100 % (censo equivocado).
  4. ?v= desigual en index.html, o JS/CSS cambiado sin subir ?v= (los
     visitantes recibirían HTML nuevo con JS viejo durante 10 minutos).
  5. Crudos presentes cuya huella no coincide con data/raw/MANIFEST.csv.
  6. Errores de sintaxis en js/ (solo si Node está instalado).

Uso:
    python scripts/validar.py            # todo
    python scripts/validar.py --rapido   # sin huellas de crudos (los 400 MB)
    python scripts/validar.py --hook     # modo hook de Claude Code: lee el
                                         # comando de stdin y solo actúa ante
                                         # `git commit`; sale con 2 si falla

Solo biblioteca estándar: corre igual en Windows, macOS y Linux.
"""
import csv
import glob
import hashlib
import json
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')

# Participación >100 % conocida y explicada (probable voto de jurados).
# Agregar aquí solo con explicación en docs/PENDIENTES.md.
MAS_DE_100_CONOCIDOS = {
    ('2026', 'presidencia_1v'): {'001-02-11', '112-99-20'},
    ('2026', 'presidencia_2v'): {'001-02-11', '112-99-20'},
}
# Variantes de nombre que la interfaz ya resuelve (normalizarNombre en js/data.js)
ALIAS_MUNICIPIO = {'GUICAN': 'GUICAN DE LA SIERRA', 'VILLA DE LEIVA': 'VILLA DE LEYVA',
                   'AQUITANIA PUEBLOVIEJO': 'AQUITANIA', 'AQUITANIA (PUEBLOVIEJO)': 'AQUITANIA'}

errores, avisos = [], []


def norm(x):
    x = unicodedata.normalize('NFD', str(x).upper().strip())
    x = ''.join(c for c in x if not unicodedata.combining(c))
    x = re.sub(r'\s+', ' ', x)
    return ALIAS_MUNICIPIO.get(x, x)


def leer_csv(ruta):
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


def municipios():
    gj = json.load(open(BASE / 'geojson' / 'boyaca_municipios_simple.geojson', encoding='utf-8'))
    return {norm(f['properties']['MPIO_CNMBR']) for f in gj['features']}


def revisar_municipios():
    validos = municipios()
    for ruta in sorted(glob.glob(str(BASE / 'data' / 'votos_*_municipio_*.csv'))):
        nombres = {r['MUNNOMBRE'] for r in leer_csv(ruta)}
        danados = sorted(n for n in nombres if '?' in n or '\ufffd' in n)
        fuera = sorted(n for n in nombres if norm(n) not in validos and n not in danados)
        nombre = Path(ruta).name
        if danados:
            errores.append(f'{nombre}: nombres dañados {danados}')
        if fuera:
            errores.append(f'{nombre}: municipios que no existen en el GeoJSON {fuera[:5]}')


def revisar_puestos():
    for ruta in sorted(glob.glob(str(BASE / 'data' / 'puestos' / 'resultados_*.json'))):
        d = json.load(open(ruta, encoding='utf-8'))
        anio, cargo = d['anio'], d['cargo']
        nombre = Path(ruta).name
        suma = sum(v for p in d['puestos'].values() for _, v in p['par'])
        ref = BASE / 'data' / f'votos_partido_municipio_{anio}_{cargo}.csv'
        if ref.exists():
            total = sum(int(r['VOTOS']) for r in leer_csv(ref))
            if suma != total:
                errores.append(f'{nombre}: por puesto suma {suma:,} y por municipio {total:,} (dif {suma - total:+,})')
        if d.get('censo_valido'):
            conocidos = MAS_DE_100_CONOCIDOS.get((anio, cargo), set())
            nuevos = [c for c, p in d['puestos'].items() if p.get('cen') and p['suf'] > p['cen'] and c not in conocidos]
            if nuevos:
                errores.append(f'{nombre}: participación >100 % en {nuevos[:5]} (¿censo de otra elección?)')


def revisar_version():
    html = (BASE / 'index.html').read_text(encoding='utf-8')
    versiones = set(re.findall(r'(?:js/[\w]+\.js|style\.css)\?v=([\w.-]+)', html))
    sin_version = re.findall(r'<script src="js/[\w]+\.js"', html)
    if sin_version:
        errores.append(f'index.html: {len(sin_version)} script(s) de js/ sin ?v=')
    if len(versiones) > 1:
        errores.append(f'index.html: ?v= distintos {sorted(versiones)}; deben ser iguales')
    # ¿Cambió JS/CSS en lo que se va a commitear sin cambiar ?v=?
    if not shutil.which('git'):
        return
    try:
        cambiados = subprocess.run(['git', 'diff', '--cached', '--name-only'], cwd=BASE,
                                   capture_output=True, text=True, check=True).stdout.split()
    except (subprocess.CalledProcessError, OSError):
        return
    toca_assets = any(c.startswith('js/') or c == 'style.css' for c in cambiados)
    if toca_assets:
        diff = subprocess.run(['git', 'diff', '--cached', '-U0', '--', 'index.html'], cwd=BASE,
                              capture_output=True, text=True).stdout
        if '?v=' not in diff:
            errores.append('Cambiaste js/ o style.css sin subir ?v= en index.html (y en el README)')


def revisar_crudos():
    manifest = BASE / 'data' / 'raw' / 'MANIFEST.csv'
    if not manifest.exists():
        return
    for fila in leer_csv(manifest):
        ruta = BASE / 'data' / 'raw' / fila['archivo']
        if not ruta.exists():
            continue  # tras el Release los crudos viven fuera del repo
        h = hashlib.sha256(ruta.read_bytes()).hexdigest()
        if h != fila['sha256']:
            errores.append(f'data/raw/{fila["archivo"]}: la huella no coincide con MANIFEST.csv')


def revisar_js():
    node = shutil.which('node')
    if not node:
        avisos.append('Node no está instalado: no se revisó la sintaxis de js/')
        return
    for ruta in sorted((BASE / 'js').glob('*.js')):
        r = subprocess.run([node, '--check', str(ruta)], capture_output=True, text=True)
        if r.returncode != 0:
            errores.append(f'{ruta.name}: error de sintaxis\n{r.stderr.strip()[:400]}')


def main():
    hook = '--hook' in sys.argv
    if hook:
        try:
            comando = json.load(sys.stdin).get('tool_input', {}).get('command', '')
        except (json.JSONDecodeError, AttributeError):
            comando = ''
        if not re.search(r'(^|[;&|]\s*)git\s+commit\b', comando):
            return 0
    revisar_municipios()
    revisar_puestos()
    revisar_version()
    revisar_js()
    if '--rapido' not in sys.argv and not hook:
        revisar_crudos()
    salida = sys.stderr if hook else sys.stdout
    for a in avisos:
        print(f'aviso: {a}', file=salida)
    if errores:
        print('Validación fallida:', file=salida)
        for e in errores:
            print(f'  ✗ {e}', file=salida)
        return 2 if hook else 1
    if not hook:
        print('Validación OK')
    return 0


if __name__ == '__main__':
    sys.exit(main())
