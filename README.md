# Observatorio Electoral de Boyacá

Visualizador interactivo de resultados electorales de Boyacá (Colombia), con mapas por municipio, provincia y puesto de votación, trayectorias de partidos/candidatos a través del tiempo, análisis de competitividad, comparación entre elecciones y arraigo territorial de los partidos.

**Sitio publicado:** https://santiagohernandezrincon.github.io/observatorio-electoral-boyaca/

## Datos

Resultados oficiales de la **Registraduría Nacional del Estado Civil** para los 123 municipios de Boyacá, 2010–2026: Cámara, Senado, Presidencia, Alcaldía, Gobernación, Asamblea, Concejo y plebiscito, según disponibilidad por año (ver `js/globals.js`, `DATOS_DISPONIBLES`).

**Nivel de detalle.** Todas las elecciones están por municipio. Por **puesto de votación** solo hay datos donde los crudos vienen mesa a mesa: 2016 (plebiscito), 2019, 2022, 2023 y 2026. Los crudos de 2010, 2011, 2014, 2015 y 2018 vienen agregados por municipio.

**Puestos.** Ubicación, censo y mesas de los 398 puestos vienen de la [DIVIPOLE de Congreso 2026](https://wapp.registraduria.gov.co/electoral/2026/congreso-de-la-republica/IMG/pdf/Divipole_definitiva_%20Elecciones_Congreso_2026_GEO_CITREP_Exterior_L_V_v5.pdf) (corte 30/01/2026). Los puestos de cada elección se cruzan por código (municipio-zona-puesto); entre 98 % y 100 % encuentran pareja. La participación por puesto se calcula para Congreso 2026 y Presidencia 2026, cada una con su propia DIVIPOLE ([Presidencia](https://www.registraduria.gov.co/IMG/pdf/divipole_definitiva_2026.pdf), corte 26/04/2026: 1.039.293 personas y 3.126 mesas en Boyacá, igual que el boletín oficial). Ver `scripts/extraer_divipole.py` y `scripts/procesar_puestos.py`.

**Listas.** Una lista cerrada (sin voto preferente) compite como unidad también en los modos por candidato; el voto sin preferencia de una lista abierta cuenta para el partido pero no compite como persona. El tipo de lista se deduce de los votos: es cerrada si no tiene ningún voto a candidato en Boyacá.

**Votos.** Los porcentajes del sitio se calculan sobre los votos a candidatos y listas, sin el voto en blanco. Por eso no coinciden exactamente con los porcentajes oficiales, que se calculan sobre votos válidos (incluye el blanco).

### Fuentes de los crudos

Los crudos no viven en el repositorio sino en el Release [`crudos-v1`](https://github.com/santiagohernandezrincon/observatorio-electoral-boyaca/releases/tag/crudos-v1) (zip de 28 MB); `python scripts/descargar_crudos.py` los baja a `data/raw/` y verifica sus huellas. `data/raw/MANIFEST.csv` lista cada archivo con su formato, nivel, número de filas, huella SHA-256 y la fuente identificada. Los crudos vienen en tres formatos:

| Años | Formato | Nivel | Fuente | Estado |
|---|---|---|---|---|
| 2010–2018 | `coddpto`, `codmpio`, `primer_apellido`, `curules` | municipio | [Descarga de datos del CEDAE](https://cedae.registraduria.gov.co/datos-para-la-democracia/resultados-electorales/descarga-datos) (Registraduría) | confirmada para Concejo 2011 (archivo idéntico); probable para el resto |
| 2019–2023 | `Código Departamento`, `Nombre Puesto`, `Total Votos` | mesa | [Visor de histórico de resultados](https://observatorio.registraduria.gov.co/views/electoral/historicos-resultados.php) del Observatorio de la Registraduría (archivos MMV) | probable para 2019 y 2023; 2022 por confirmar |
| 2026 | `DEP`, `PUESNOMBRE`, `CANNOMBRE`, `VOTOS` | mesa | Registraduría, resultados mesa a mesa | portal por confirmar |
| 2016 | columnas `Cod...n` (exportado con R) | mesa | Registraduría, plebiscito | portal por confirmar |

"Probable" quiere decir que el formato y las notas del pipeline apuntan a esa fuente, pero no se ha comparado un archivo descargado de nuevo contra la huella del manifiesto.

## Cómo correrlo localmente

No requiere build ni dependencias — es HTML/CSS/JS estático. Solo necesita servirse por HTTP (abrir `index.html` directamente como archivo `file://` no funciona, porque el navegador bloquea el `fetch()` de los CSV/GeoJSON).

```bash
python -m http.server 8000
```

y abrir `http://localhost:8000` en el navegador.

**Antes de cada commit** corre `python scripts/validar.py`: revisa nombres de municipio, que los resultados por puesto sumen lo mismo que los municipales, participación por encima del 100 %, el `?v=` y las huellas de los crudos. En [Claude Code](https://code.claude.com/docs/es/overview) corre solo antes de cada commit (`.claude/settings.json`); las reglas del proyecto para Claude están en `CLAUDE.md`.

**Al publicar cambios** en `js/` o `style.css`, cambia el número `?v=` de sus etiquetas en `index.html` (hoy `?v=20261223d`). GitHub Pages guarda esos archivos 10 minutos en el navegador; sin el cambio, un visitante puede recibir el HTML nuevo con el JS viejo.

## Estructura de carpetas

| Carpeta | Contenido |
|---|---|
| `data/` | CSV procesados (`votos_partido_municipio_*.csv`, `votos_candidato_municipio_*.csv`) listos para consumir en el front-end |
| `data/raw/` | Solo `MANIFEST.csv` (fuente y huella de cada crudo); los crudos se bajan del Release con `scripts/descargar_crudos.py` |
| `data/puestos/` | Puestos de la DIVIPOLE 2026 y resultados por puesto de cada elección con datos por mesa |
| `geojson/` | Geometría de municipios y provincias de Boyacá |
| `js/` | Lógica del front-end (carga de datos, mapas Leaflet, gráficos, UI) |
| `scripts/` | Pipeline en Python para procesar los crudos de `data/raw/` y generar los CSV de `data/` |

## Licencia

Este proyecto está bajo [Creative Commons Atribución-NoComercial 4.0 Internacional (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/deed.es). Ver [LICENSE](LICENSE).
