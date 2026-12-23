# Observatorio Electoral de Boyacá

Visor de resultados electorales oficiales de los 123 municipios de Boyacá, 2010–2026, y desde 2016 puesto por puesto. Tiene dos propósitos que pesan igual: pieza de portafolio del autor (Santiago Hernández Rincón, politólogo) y herramienta de análisis real para campañas y organizaciones. Sitio: https://santiagohernandezrincon.github.io/observatorio-electoral-boyaca/

Todo el proyecto (código, comentarios, commits, interfaz) está en español.

## Cómo trabajar aquí

- Antes de cambiar **qué mide** una vista o **cómo se interpreta** un dato, pregunta al autor su hipótesis y discútela. Él decide las preguntas de fondo; las decisiones de ingeniería se pueden tomar y explicar.
- Si algo parece un error en los datos, verifica contra el crudo y contra la lógica del sistema electoral antes de "corregirlo". Ejemplo real: se trató el voto de lista como error y la mayoría eran listas cerradas legítimas (ver *Reglas metodológicas*).
- Declara lo que no verificaste. Nunca rellenes cifras de memoria.

## Correr y publicar

- Sitio estático, sin build. Servir por HTTP: `python -m http.server 8000` y abrir `http://localhost:8000` (con `file://` el navegador bloquea los `fetch`).
- Publicar = `git push` a `main`. GitHub Pages despliega en ~1 minuto.
- **Al cambiar `js/` o `style.css`, sube el `?v=` de todas sus etiquetas en `index.html` y en el README.** Pages guarda los archivos 10 minutos en el navegador; sin el cambio, el visitante mezcla HTML nuevo con JS viejo.
- Antes de cada commit: `python scripts/validar.py` (o `--rapido` para saltarse las huellas de los crudos). En Claude Code corre solo, como hook (`.claude/settings.json`), y bloquea el commit si falla.
- Verifica en un navegador: consola sin errores en las 6 vistas, la escala Puestos y un enlace compartido (`#anio=…&cargo=…&mun=…`).

## Estructura

| Ruta | Qué es |
|---|---|
| `index.html`, `style.css` | Página única; vistas Mapa, Trayectoria, Actor, Competitividad, Comparar y Series |
| `js/globals.js` | Estado global, `DATOS_DISPONIBLES`, formato numérico (`fmtNum`, `fmtPct`, `fmtPts`), mapa base (`agregarMapaBase`) |
| `js/data.js` | Carga de CSV, `resolverPartido`, listas cerradas/abiertas, ganadores por municipio |
| `js/map.js`, `js/ui.js`, `js/charts.js` | Mapas, paneles e interacción, gráficos (Chart.js se carga bajo demanda) |
| `js/puestos.js` | Escala Puestos: modos Ganador, Partido, Cambio y Participación; ranking |
| `js/resumen.js` | Resumen departamental del panel derecho |
| `js/arraigo.js` | Vista Arraigo: cociente de localización por ciclo, categorías, concentración del voto preferente, comparación entre cargos |
| `js/estado_url.js` | Estado en el hash (`#anio=…&cargo=…`). **Todo estado nuevo que deba compartirse se agrega aquí** |
| `js/colores_partido.js`, `js/candidatos_partido.js`, `js/alias_identidad.js` | Tablas mantenidas **a mano**: colores y alias de partidos, avales por candidato, fusión de nombres |
| `data/votos_*_municipio_*.csv` | Resultados por municipio que consume el sitio (`;`, UTF-8) |
| `data/puestos/` | DIVIPOLE extraídas y resultados por puesto (JSON), generados por scripts |
| `data/raw/` | `MANIFEST.csv` (fuente, filas y SHA-256 de cada crudo). Los crudos están en el Release `crudos-v1`, no en git: `python scripts/descargar_crudos.py` |
| `scripts/` | Pipeline en Python (ver abajo) |
| `docs/PENDIENTES.md` | Bitácora de decisiones y pendientes; léela antes de tocar datos |

## Datos y pipeline

- `scripts/extraer_divipole.py <pdf> congreso|presidencia`: puestos, censo, mesas y coordenadas desde la DIVIPOLE (PDF) a `data/puestos/divipole_*.csv`.
- `scripts/procesar_puestos.py`: resultados por puesto de cada elección con datos mesa a mesa (2016, 2019, 2022, 2023, 2026) → `data/puestos/resultados_*.json`. Imprime la conciliación con los CSV por municipio; debe dar diferencia 0.
- `scripts/procesar_raw.py`: crudos → CSV por municipio. **No lo corras de punta a punta para regenerar los CSV existentes**: no reproduce byte a byte 2010–2018 y los CSV committeados son la fuente de verdad aceptada (ver `docs/PENDIENTES.md`, "Drift entre pipelines"). Corrige con ediciones puntuales y documéntalas.
- `scripts/descargar_crudos.py`: baja los crudos del Release `crudos-v1` y verifica sus huellas (`--verificar` solo revisa).
- Formatos de crudo: 2010–2018 por municipio (CEDAE, `coddpto`/`codmpio`); 2019–2023 mesa a mesa (`Código Departamento`…); 2026 mesa a mesa (`DEP`, `PUESNOMBRE`…; presidencia con `;`). En los formatos mesa a mesa, Boyacá se filtra **por nombre**: el código de la Registraduría es 07, no el 15 de DANE.

## Reglas metodológicas (invariantes)

- **Listas cerradas y abiertas.** Una fila de plancha (`esFilaDeLista`) es una lista cerrada si el partido no tiene ningún voto a candidato en Boyacá (`calcularListasCerradas`). En los modos por candidato compiten personas y listas cerradas; el voto sin preferencia de una lista abierta (`esVotoSinPreferencia`) no compite. Solo aplica a Cámara, Senado, Asamblea, Concejo y JAL.
- **Porcentajes sin voto en blanco.** El denominador es "votos a candidatos y listas". Nunca rotularlo "votos válidos" (en Colombia los válidos incluyen el blanco).
- **Participación solo con el censo de esa elección**: Congreso 2026 y Presidencia 2026 tienen DIVIPOLE propia (campo `cen` por puesto). Sin DIVIPOLE de la elección, no hay participación.
- **Puestos se cruzan por código** (municipio-zona-puesto), nunca por nombre. Si el nombre de esa elección difiere del de 2026, el panel avisa que la sede pudo cambiar.
- **Partidos**: el texto crudo se normaliza en JS (`resolverPartido` → `normalizePartido`). Un aval nuevo en `CANDIDATOS_PARTIDO` necesita fuente externa verificable, anotada en `docs/PENDIENTES.md`.
- **Números a la vista** con `fmtNum`/`fmtPct`/`fmtPts` (coma decimal, punto de miles). Valores para CSS o Chart.js siguen siendo números.
- **Neutralidad**: los ejemplos por defecto se eligen por tamaño (partido más votado, par más reciente), no por preferencia.
- **Registro académico, no de campaña.** El sitio es portafolio y ejercicio académico: ningún texto de la interfaz se dirige a un actor ("tu partido", "dónde buscar votos", "el voto es de X"). Se describen mediciones (arraigo, concentración, cociente de localización). La lectura estratégica se hace en conversación, no en la herramienta.
- **Arraigo** (js/arraigo.js): medida relativa (cociente de localización), mismo cargo por defecto; un ciclo sin el partido no es cero; umbrales en `ARR_UMBRAL` y explicados en Metodología. Si cambian, cambia también el texto.

## Pendientes actuales

Ver la sección "Prioridades actuales" al inicio de `docs/PENDIENTES.md`.
