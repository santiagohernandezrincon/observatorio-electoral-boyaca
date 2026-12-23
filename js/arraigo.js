// ==================== VISTA ARRAIGO TERRITORIAL ====================
// Mide dónde un partido tiene una presencia electoral estable a lo largo del
// tiempo, en un mismo cargo, y la compara opcionalmente con otro cargo.
//
// Medida base: cociente de localización (CL) por ciclo
//     CL = % del partido en el municipio ÷ % del partido en Boyacá
// CL > 1: el partido rinde por encima de su nivel departamental. Al ser
// relativa, la medida sirve igual para partidos grandes y pequeños.
//
// Por municipio, sobre los ciclos con dato:
//   promedio   % medio del partido
//   CL medio   promedio de los CL
//   constancia proporción de ciclos con CL ≥ 1
//   tendencia  pendiente del % entre ciclos (puntos por ciclo, mínimos cuadrados)
//
// Categorías (requieren al menos 2 ciclos con dato):
//   Arraigo estable          constancia ≥ 75 % y CL medio ≥ 1,2
//   Presencia baja           constancia ≤ 25 % y CL medio ≤ 0,8
//   Predominio de otra fuerza  presencia baja y otro partido con ≥ 30 % en al
//                            menos el 75 % de los mismos ciclos
//   Presencia variable       el resto
//
// Cuándo un municipio-ciclo cuenta:
//   - El partido debe haber competido en Boyacá en ese ciclo (si no existía,
//     el ciclo no cuenta: no es un cero).
//   - En cargos de tarjetón departamental o nacional (Cámara, Senado,
//     Asamblea, Gobernación) el partido está en todos los municipios: sin
//     votos es 0 %.
//   - En Alcaldía y Concejo cada municipio tiene su tarjetón: si el partido no
//     presentó candidato o lista ahí, ese municipio-ciclo no cuenta.
//
// Concentración del voto preferente (Cámara, Senado, Asamblea, Concejo con
// lista abierta): en el último ciclo con dato, qué parte de los votos a
// candidatos de la lista se llevó el más votado, y el número efectivo de
// candidatos (1 / Σ p²). Las listas cerradas no tienen voto preferente.
//
// Los nombres de partido son los normalizados del sitio (resolverPartido).
// Renombres y coaliciones quedan atribuidos al partido que la tabla de
// normalización indica; ver Metodología.

const ARR_CARGOS = ['camara', 'senado', 'asamblea', 'gobernador', 'alcalde', 'concejo'];
const ARR_TARJETON_LOCAL = new Set(['alcalde', 'concejo']);
const ARR_UNINOMINAL = new Set(['alcalde', 'gobernador']);
// constanciaAlta 0,75 = todas las elecciones menos una cuando hay 4 o más; todas cuando hay 2 o 3.
// constanciaBaja 0,25 = como máximo una por encima cuando hay 4 o más; ninguna cuando hay 2 o 3.
const ARR_UMBRAL = { constanciaAlta: 0.75, constanciaBaja: 0.25, clAlto: 1.2, clBajo: 0.8, otraFuerza: 0.30, minCiclos: 2, cambioFuerte: 10 };
const ARR_CATEGORIAS = {
    estable:   { nombre: 'Arraigo estable', orden: 0 },
    variable:  { nombre: 'Presencia variable', orden: 1 },
    baja:      { nombre: 'Presencia baja', orden: 2 },
    otra:      { nombre: 'Predominio de otra fuerza', orden: 3 },
    sin:       { nombre: 'Sin datos suficientes', orden: 4 },
};

let arrMapa = null, arrCapa = null;
let arrEstado = { cargo: 'camara', partido: '', comparar: '', mapa: 'a', orden: 'categoria', dir: 1 };
let arrResultado = null;    // { a: {...}, b: {...}|null }
let arrIniciada = false;
const arrCache = {};        // `${anio}_${cargo}` -> { porMun: Map(mun -> {total, partidos: Map}), candidatos: [...] }

function arrCiclos(cargo) {
    return Object.entries(DATOS_DISPONIBLES).filter(([, c]) => c.includes(cargo)).map(([a]) => a).sort();
}

// ---------- Carga de un ciclo ----------
const ARR_ESPECIALES = /^(CANDIDATOS TOTALES|VOTOS (EN BLANCO|NULOS|NO MARCADOS)|TARJETAS NO MARCADAS)/i;
const arrCacheCand = {};    // `${anio}_${cargo}` -> { candidatos, cerradas }

// Candidatos de un ciclo. En corporaciones solo se piden para el último ciclo
// (concentración del voto preferente); en uninominales siempre, porque el
// partido se atribuye por candidato, como en el resto del sitio.
async function arrCargarCandidatos(anio, cargo) {
    const k = `${anio}_${cargo}`;
    if (arrCacheCand[k]) return arrCacheCand[k];
    const archivos = archivosPorAnio[anio]?.[cargo];
    const texto = await (await fetch(basePath + archivos.candidato)).text();
    const candidatos = parseCandidatosCSV(texto)
        .filter(r => !ARR_ESPECIALES.test(r['CANNOMBRE'] || '') && !ARR_ESPECIALES.test(r['PARNOMBRE'] || ''))
        .map(r => ({ mun: normalizarNombre(r['MUNNOMBRE']), cand: r['CANNOMBRE'], raw: r['PARNOMBRE'],
                     partido: resolverPartido(r['PARNOMBRE'], r['CANNOMBRE'], anio, cargo), votos: r['VOTOS'],
                     _partidoRaw: r['PARNOMBRE'], CANNOMBRE: r['CANNOMBRE'], PARNOMBRE: r['PARNOMBRE'], VOTOS: r['VOTOS'] }));
    const cerradas = ARR_UNINOMINAL.has(cargo) ? new Set() : calcularListasCerradas(candidatos, cargo);
    arrCacheCand[k] = { candidatos, cerradas };
    return arrCacheCand[k];
}

// Votos por partido y municipio de un ciclo
async function arrCargarCiclo(anio, cargo) {
    const k = `${anio}_${cargo}`;
    if (arrCache[k]) return arrCache[k];
    const porMun = new Map();
    const sumar = (mun, partido, votos) => {
        if (!porMun.has(mun)) porMun.set(mun, { total: 0, partidos: new Map() });
        const m = porMun.get(mun);
        m.total += votos;
        m.partidos.set(partido, (m.partidos.get(partido) || 0) + votos);
    };
    if (ARR_UNINOMINAL.has(cargo)) {
        (await arrCargarCandidatos(anio, cargo)).candidatos.forEach(c => sumar(c.mun, c.partido, c.votos));
    } else {
        const archivos = archivosPorAnio[anio]?.[cargo];
        const texto = await (await fetch(basePath + archivos.partido)).text();
        parseCSV(texto)
            .filter(r => !ARR_ESPECIALES.test(r['PARNOMBRE'] || ''))
            .forEach(r => sumar(normalizarNombre(r['MUNNOMBRE']), resolverPartido(r['PARNOMBRE'], null, anio, cargo), r['VOTOS']));
    }
    arrCache[k] = { porMun };
    return arrCache[k];
}

// Partidos con presencia en al menos 2 ciclos del cargo, de más a menos votos
async function arrPartidosDisponibles(cargo) {
    const ciclos = arrCiclos(cargo);
    const datos = await Promise.all(ciclos.map(a => arrCargarCiclo(a, cargo)));
    const votos = new Map(), ciclosCon = new Map();
    datos.forEach(d => {
        const enCiclo = new Map();
        d.porMun.forEach(m => m.partidos.forEach((v, p) => enCiclo.set(p, (enCiclo.get(p) || 0) + v)));
        const total = [...enCiclo.values()].reduce((s, v) => s + v, 0);
        enCiclo.forEach((v, p) => {
            votos.set(p, (votos.get(p) || 0) + v);
            if (total && v / total >= 0.01) ciclosCon.set(p, (ciclosCon.get(p) || 0) + 1);
        });
    });
    return [...votos.entries()].filter(([p]) => (ciclosCon.get(p) || 0) >= 2).sort((a, b) => b[1] - a[1]).map(([p]) => p);
}

// ---------- Cálculo ----------
function pendiente(ys) {
    const n = ys.length;
    if (n < 2) return null;
    const xm = (n - 1) / 2, ym = ys.reduce((s, y) => s + y, 0) / n;
    let num = 0, den = 0;
    ys.forEach((y, x) => { num += (x - xm) * (y - ym); den += (x - xm) ** 2; });
    return den ? num / den : 0;
}

async function arrCalcular(cargo, partido) {
    const ciclos = arrCiclos(cargo);
    const datos = await Promise.all(ciclos.map(a => arrCargarCiclo(a, cargo)));
    const municipios = new Set();
    datos.forEach(d => d.porMun.forEach((_, mun) => municipios.add(mun)));

    // % departamental por ciclo (solo donde el partido estaba en el tarjetón)
    const serieDepto = datos.map(d => {
        let vp = 0, vt = 0;
        d.porMun.forEach(m => {
            const v = m.partidos.get(partido);
            if (v === undefined && ARR_TARJETON_LOCAL.has(cargo)) return;
            vp += v || 0; vt += m.total;
        });
        return vp > 0 && vt > 0 ? vp / vt : null;   // null: no compitió ese ciclo
    });

    // Candidatos solo del último ciclo en que el partido compitió en Boyacá
    const iUltimo = serieDepto.map((v, i) => v !== null ? i : -1).filter(i => i >= 0).pop();
    const anioUltimo = iUltimo === undefined ? null : ciclos[iUltimo];
    let candUltimo = null;
    if (anioUltimo && !ARR_UNINOMINAL.has(cargo)) {
        const c = await arrCargarCandidatos(anioUltimo, cargo);
        if (!c.porMun) {
            c.porMun = new Map();
            c.candidatos.forEach(x => { if (!c.porMun.has(x.mun)) c.porMun.set(x.mun, []); c.porMun.get(x.mun).push(x); });
        }
        candUltimo = c;
    }

    const filas = [];
    municipios.forEach(mun => {
        const serie = datos.map((d, i) => {
            const m = d.porMun.get(mun);
            const dep = serieDepto[i];
            if (!m || !m.total || dep === null) return null;
            const v = m.partidos.get(partido);
            if (v === undefined && ARR_TARJETON_LOCAL.has(cargo)) return null;
            const share = (v || 0) / m.total;
            return { anio: ciclos[i], share, cl: share / dep, votos: v || 0 };
        });
        const validos = serie.filter(Boolean);
        const n = validos.length;
        const f = { mun, serie, n };
        if (n) {
            f.promedio = validos.reduce((s, x) => s + x.share, 0) / n;
            f.clMedio = validos.reduce((s, x) => s + x.cl, 0) / n;
            f.constancia = validos.filter(x => x.cl >= 1).length / n;
            f.tendencia = pendiente(validos.map(x => x.share * 100));
            f.ultimo = validos[n - 1];
        }
        // Fuerza dominante distinta del partido, en los mismos ciclos
        const otras = new Map();
        datos.forEach((d, i) => {
            if (!serie[i]) return;
            const m = d.porMun.get(mun);
            m.partidos.forEach((v, p) => {
                if (p === partido) return;
                const o = otras.get(p) || { shares: [] };
                o.shares.push(v / m.total);
                otras.set(p, o);
            });
        });
        let dom = null;
        otras.forEach((o, p) => {
            const media = o.shares.reduce((s, x) => s + x, 0) / Math.max(n, 1);   // ciclos sin el partido cuentan 0
            if (!dom || media > dom.media) dom = { partido: p, media, sobre30: o.shares.filter(x => x >= ARR_UMBRAL.otraFuerza).length };
        });
        f.dominante = dom;

        // Categoría
        if (n < ARR_UMBRAL.minCiclos) f.cat = 'sin';
        else if (f.constancia >= ARR_UMBRAL.constanciaAlta && f.clMedio >= ARR_UMBRAL.clAlto) f.cat = 'estable';
        else if (f.constancia <= ARR_UMBRAL.constanciaBaja && f.clMedio <= ARR_UMBRAL.clBajo) {
            f.cat = dom && dom.sobre30 / n >= ARR_UMBRAL.constanciaAlta ? 'otra' : 'baja';
        } else f.cat = 'variable';
        // La constancia es relativa (sobre su nivel departamental); un municipio
        // puede seguir por encima y aun así caer o subir mucho. Se marca aparte.
        f.dir = f.tendencia == null ? null : f.tendencia >= ARR_UMBRAL.cambioFuerte ? 'sube' : f.tendencia <= -ARR_UMBRAL.cambioFuerte ? 'baja' : null;

        // Concentración del voto preferente en el último ciclo en que el partido compitió
        if (candUltimo && f.ultimo && f.ultimo.anio === anioUltimo) {
            const d = candUltimo;
            const filasLista = (d.porMun.get(mun) || []).filter(c => c.partido === partido);
            const cerrada = filasLista.length > 0 && filasLista.every(c => esFilaDeLista(c, cargo) && d.cerradas.has(c.raw));
            const personas = filasLista.filter(c => !esFilaDeLista(c, cargo));
            const tot = personas.reduce((s, c) => s + c.votos, 0);
            if (cerrada) f.lista = { cerrada: true, anio: f.ultimo.anio };
            else if (tot > 0) {
                const porCand = new Map();
                personas.forEach(c => porCand.set(c.cand, (porCand.get(c.cand) || 0) + c.votos));
                const orden = [...porCand.entries()].sort((a, b) => b[1] - a[1]);
                const ps = orden.map(([, v]) => v / tot);
                f.lista = {
                    anio: f.ultimo.anio, concentracion: ps[0], nEfectivo: 1 / ps.reduce((s, p) => s + p * p, 0),
                    top: orden.slice(0, 3).map(([c, v]) => ({ cand: c, p: v / tot })), candidatos: orden.length,
                };
            }
        }
        filas.push(f);
    });

    const conteo = {};
    filas.forEach(f => { conteo[f.cat] = (conteo[f.cat] || 0) + 1; });
    return { cargo, partido, ciclos, serieDepto, filas, porMun: new Map(filas.map(f => [f.mun, f])), conteo };
}

// ---------- Colores ----------
function arrColor(cat, partido) {
    const c = colorPartido(partido);
    return {
        estable: c,
        variable: `color-mix(in srgb, ${c} 42%, #ffffff)`,
        baja: '#ddd6cb',
        otra: '#8b919a',
        sin: '#ffffff',
    }[cat];
}
// Leaflet no acepta color-mix en todos los navegadores para el relleno SVG:
// mezcla en JS para el mapa
function arrMezclar(hex, peso) {
    const h = hex.replace('#', '');
    if (h.length !== 6) return hex;
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
    const m = x => Math.round(x * peso + 255 * (1 - peso)).toString(16).padStart(2, '0');
    return `#${m(r)}${m(g)}${m(b)}`;
}
function arrColorMapa(cat, partido) {
    const c = colorPartido(partido);
    return { estable: c, variable: arrMezclar(c, 0.42), baja: '#ddd6cb', otra: '#8b919a', sin: '#ffffff' }[cat];
}

// ---------- Interfaz ----------
function arrEl(id) { return document.getElementById(id); }
const arrLabel = c => (typeof LABELS_CORPORACION !== 'undefined' && LABELS_CORPORACION[c]) || c;
const ARR_CORTO = { camara: 'Cámara', senado: 'Senado', asamblea: 'Asamblea', gobernador: 'Gobernación', alcalde: 'Alcaldía', concejo: 'Concejo' };

async function arrIniciar() {
    if (arrIniciada) { arrMapa?.invalidateSize(); return; }
    arrIniciada = true;
    const selCargo = arrEl('arr-cargo'), selComp = arrEl('arr-comparar');
    selCargo.innerHTML = ARR_CARGOS.map(c => `<option value="${c}">${arrLabel(c)} (${arrCiclos(c).join(', ')})</option>`).join('');
    selCargo.value = arrEstado.cargo;
    selCargo.addEventListener('change', async () => { arrEstado.cargo = selCargo.value; arrEstado.partido = ''; await arrLlenarPartidos(); arrActualizar(); });
    arrEl('arr-partido').addEventListener('change', e => { arrEstado.partido = e.target.value; arrActualizar(); });
    selComp.addEventListener('change', () => { arrEstado.comparar = selComp.value; arrEstado.mapa = 'a'; arrActualizar(); });
    arrEl('arr-tabla-cab').addEventListener('click', e => {
        const col = e.target.closest('[data-orden]')?.dataset.orden;
        if (!col) return;
        arrEstado.dir = arrEstado.orden === col ? -arrEstado.dir : (col === 'mun' || col === 'categoria' ? 1 : -1);
        arrEstado.orden = col;
        arrRenderTabla();
    });

    arrMapa = L.map('map-arraigo', { zoomControl: true }).setView([5.75, -73.0], 8);
    agregarMapaBase(arrMapa);
    if (typeof agregarControlExportar === 'function') agregarControlExportar(arrMapa, '#obs-vista-arraigo .actor-main', 'arraigo');
    await arrLlenarPartidos();
    await arrActualizar();
}

async function arrLlenarPartidos() {
    const sel = arrEl('arr-partido');
    sel.innerHTML = '<option>Cargando…</option>';
    const partidos = await arrPartidosDisponibles(arrEstado.cargo);
    if (!partidos.includes(arrEstado.partido)) arrEstado.partido = partidos[0] || '';
    sel.innerHTML = partidos.map(p => `<option value="${p.replace(/"/g, '&quot;')}">${p}</option>`).join('');
    sel.value = arrEstado.partido;
    const comp = arrEl('arr-comparar');
    comp.innerHTML = '<option value="">Sin comparación</option>' +
        ARR_CARGOS.filter(c => c !== arrEstado.cargo).map(c => `<option value="${c}">${arrLabel(c)}</option>`).join('');
    if (arrEstado.comparar === arrEstado.cargo) arrEstado.comparar = '';
    comp.value = arrEstado.comparar;
}

async function arrActualizar() {
    if (!arrEstado.partido) return;
    arrEl('arr-cargando').style.display = 'block';
    try {
        const a = await arrCalcular(arrEstado.cargo, arrEstado.partido);
        const b = arrEstado.comparar ? await arrCalcular(arrEstado.comparar, arrEstado.partido) : null;
        arrResultado = { a, b };
        arrRenderResumen();
        arrRenderMapa();
        arrRenderTabla();
        arrEl('arr-detalle').innerHTML = '<p class="arr-nota">Selecciona un municipio en el mapa o en la tabla.</p>';
    } finally {
        arrEl('arr-cargando').style.display = 'none';
        if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
    }
}

function arrRenderResumen() {
    const { a, b } = arrResultado;
    const cats = ['estable', 'variable', 'baja', 'otra'];
    let html = `<div class="arr-leyenda">${cats.map(c => `
        <div class="arr-leyenda__item"><i style="background:${arrColor(c, a.partido)}"></i>
          <span>${ARR_CATEGORIAS[c].nombre}</span><b>${a.conteo[c] || 0}</b></div>`).join('')}
      </div>`;
    const ciclosCon = a.serieDepto.filter(x => x !== null).length;
    html += `<p class="arr-nota">${a.partido} en ${arrLabel(a.cargo)}: ${ciclosCon} elección(es) con votos en Boyacá (${a.ciclos.filter((_, i) => a.serieDepto[i] !== null).join(', ')}). Su porcentaje en todo Boyacá: ${a.serieDepto.filter(x => x !== null).map(x => fmtPct(x * 100)).join(' · ')}.</p>`;
    if (ciclosCon === 2) html += `<p class="arr-nota arr-nota--alerta">Con solo dos elecciones, todavía es pronto para hablar de constancia.</p>`;
    if (b) {
        const comunes = a.filas.filter(f => f.cat !== 'sin' && b.porMun.get(f.mun) && b.porMun.get(f.mun).cat !== 'sin');
        const iguales = comunes.filter(f => b.porMun.get(f.mun).cat === f.cat).length;
        html += `<div class="arr-comp">
            <div><b>${comunes.length ? fmtPct(iguales / comunes.length * 100, 0) : '–'}</b><span>misma categoría en ${arrLabel(b.cargo)} (${iguales} de ${comunes.length} municipios)</span></div>
            <div class="pz-seg" role="group" aria-label="Mapa">
              <button type="button" data-arr-mapa="a" class="${arrEstado.mapa === 'a' ? 'on' : ''}">${ARR_CORTO[a.cargo]}</button>
              <button type="button" data-arr-mapa="b" class="${arrEstado.mapa === 'b' ? 'on' : ''}">${ARR_CORTO[b.cargo]}</button>
            </div></div>`;
    }
    arrEl('arr-resumen').innerHTML = html;
    arrEl('arr-resumen').querySelectorAll('[data-arr-mapa]').forEach(btn => btn.addEventListener('click', () => {
        arrEstado.mapa = btn.dataset.arrMapa; arrRenderResumen(); arrRenderMapa();
    }));
}

function arrRenderMapa() {
    if (!arrMapa || !currentGeojson) return;
    const r = arrEstado.mapa === 'b' && arrResultado.b ? arrResultado.b : arrResultado.a;
    if (arrCapa) arrMapa.removeLayer(arrCapa);
    arrCapa = L.geoJSON(currentGeojson, {
        style: ft => {
            const f = r.porMun.get(normalizarNombre(ft.properties.MPIO_CNMBR));
            const cat = f ? f.cat : 'sin';
            return { fillColor: arrColorMapa(cat, r.partido), fillOpacity: 0.92, color: '#ffffff', weight: 0.8 };
        },
        onEachFeature: (ft, layer) => {
            const nombre = ft.properties.MPIO_CNMBR;
            const f = r.porMun.get(normalizarNombre(nombre));
            const lineas = [`<b>${nombre}</b>`, f ? ARR_CATEGORIAS[f.cat].nombre : 'Sin datos'];
            if (f?.n) lineas.push(`${fmtPct(f.promedio * 100)} en promedio · por encima de Boyacá en ${Math.round(f.constancia * f.n)} de ${f.n} elecciones`);
            if (f?.cat === 'otra' && f.dominante) lineas.push(`Mayor fuerza: ${f.dominante.partido} (${fmtPct(f.dominante.media * 100)} en promedio)`);
            layer.bindTooltip(lineas.join('<br>'), { sticky: true, className: 'pz-tooltip' });
            layer.on('click', () => arrMostrarDetalle(normalizarNombre(nombre)));
        }
    }).addTo(arrMapa);
}

function arrValorOrden(f, col) {
    switch (col) {
        case 'mun': return f.mun;
        case 'categoria': return ARR_CATEGORIAS[f.cat].orden * 10 - (f.clMedio || 0);
        case 'promedio': return f.promedio ?? -1;
        case 'constancia': return f.n ? f.constancia + f.clMedio / 100 : -1;
        case 'tendencia': return f.tendencia ?? -999;
        case 'lista': return f.lista?.concentracion ?? -1;
        case 'comp': return arrResultado.b ? ARR_CATEGORIAS[arrResultado.b.porMun.get(f.mun)?.cat || 'sin'].orden : 0;
    }
}

function arrRenderTabla() {
    const { a, b } = arrResultado;
    const nombreMun = mun => currentGeojson?.features.find(ft => normalizarNombre(ft.properties.MPIO_CNMBR) === mun)?.properties.MPIO_CNMBR || mun;
    const filas = [...a.filas].sort((x, y) => {
        const vx = arrValorOrden(x, arrEstado.orden), vy = arrValorOrden(y, arrEstado.orden);
        return (typeof vx === 'string' ? vx.localeCompare(vy) : vx - vy) * arrEstado.dir;
    });
    const conLista = !ARR_UNINOMINAL.has(a.cargo);
    const cab = arrEl('arr-tabla-cab');
    cab.innerHTML = `<span data-orden="mun">Municipio</span><span data-orden="categoria"><b class="arr-solo-ancho">Categoría</b><b class="arr-solo-movil">Cat.</b></span>
        <span data-orden="promedio" title="Porcentaje promedio en las elecciones con dato">% medio</span>
        <span data-orden="constancia" title="Elecciones en que su porcentaje superó el de todo Boyacá">Encima</span>
        <span data-orden="tendencia" title="Puntos que gana o pierde por elección, en promedio">Cambio</span>
        ${conLista ? '<span data-orden="lista" title="Parte del voto preferente de la lista que se llevó su candidato más votado (última elección)">Líder</span>' : ''}
        ${b ? `<span data-orden="comp" title="Categoría en ${arrLabel(b.cargo)}">${ARR_CORTO[b.cargo]}</span>` : ''}`;
    cab.style.gridTemplateColumns = arrColumnas(conLista, !!b);
    cab.querySelectorAll('[data-orden]').forEach(s => {
        s.classList.toggle('activo', s.dataset.orden === arrEstado.orden);
        if (s.dataset.orden === arrEstado.orden) s.dataset.dir = arrEstado.dir > 0 ? '↑' : '↓';
    });
    const chip = (cat, partido) => `<span class="arr-chip" style="background:${arrColor(cat, partido)}" title="${ARR_CATEGORIAS[cat].nombre}"></span>`;
    arrEl('arr-tabla').innerHTML = filas.map(f => `
      <button class="arr-fila" data-mun="${f.mun}" style="grid-template-columns:${arrColumnas(conLista, !!b)}">
        <span class="arr-fila__mun">${nombreMun(f.mun)}</span>
        <span>${chip(f.cat, a.partido)}<small>${ARR_CATEGORIAS[f.cat].nombre}</small>${f.dir ? `<em class="arr-dir arr-dir--${f.dir}" title="${f.dir === 'sube' ? 'Sube' : 'Cae'} 10 puntos o más por elección">${f.dir === 'sube' ? '▲' : '▼'}</em>` : ''}</span>
        <span>${f.n ? fmtPct(f.promedio * 100) : '–'}</span>
        <span>${f.n ? `${Math.round(f.constancia * f.n)}/${f.n}` : '–'}</span>
        <span>${f.tendencia == null ? '–' : (f.tendencia >= 0 ? '+' : '−') + fmtNum(Math.abs(f.tendencia), 1)}</span>
        ${conLista ? `<span>${f.lista?.cerrada ? 'cerrada' : f.lista ? fmtPct(f.lista.concentracion * 100, 0) : '–'}</span>` : ''}
        ${b ? `<span>${chip(b.porMun.get(f.mun)?.cat || 'sin', a.partido)}</span>` : ''}
      </button>`).join('');
    arrEl('arr-tabla').querySelectorAll('.arr-fila').forEach(btn => btn.addEventListener('click', () => arrMostrarDetalle(btn.dataset.mun, true)));
}

function arrColumnas(conLista, conComp) {
    // Columnas de texto flexibles; numéricas con ancho fijo para que sus encabezados no se corten
    return ['minmax(0,1.4fr)', 'minmax(0,1.2fr)', '48px', '46px', '46px'].concat(conLista ? ['40px'] : []).concat(conComp ? ['34px'] : []).join(' ');
}

// Mini gráfico: % en el municipio contra % departamental, por ciclo
function arrSparkline(r, f) {
    const W = 260, H = 70, P = 6;
    const xs = r.ciclos.map((_, i) => P + i * (W - 2 * P) / Math.max(r.ciclos.length - 1, 1));
    const vals = f.serie.map(s => s?.share).concat(r.serieDepto).filter(v => v != null);
    const max = Math.max(...vals, 0.05);
    const y = v => H - P - v / max * (H - 2 * P);
    const linea = serie => {
        let d = '', abierta = false;
        serie.forEach((v, i) => {
            if (v == null) { abierta = false; return; }
            d += `${abierta ? 'L' : 'M'}${xs[i].toFixed(1)},${y(v).toFixed(1)}`;
            abierta = true;
        });
        return d;
    };
    const c = colorPartido(r.partido);
    const puntos = f.serie.map((s, i) => s ? `<circle cx="${xs[i]}" cy="${y(s.share)}" r="3" fill="${c}"><title>${r.ciclos[i]}: ${fmtPct(s.share * 100)}</title></circle>` : '').join('');
    const etiquetas = r.ciclos.map((a, i) => `<text x="${xs[i]}" y="${H + 10}" text-anchor="middle">${a}</text>`).join('');
    return `<svg class="arr-spark" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="Porcentaje por elección">
        <path d="${linea(r.serieDepto)}" class="arr-spark__depto"/>
        <path d="${linea(f.serie.map(s => s?.share))}" stroke="${c}" class="arr-spark__mun"/>
        ${puntos}${etiquetas}</svg>
      <div class="arr-spark__ley"><span><i style="background:${c}"></i>municipio</span><span><i class="depto"></i>Boyacá</span></div>`;
}

function arrMostrarDetalle(mun, centrar = false) {
    const { a, b } = arrResultado;
    const f = a.porMun.get(mun);
    if (!f) return;
    const ft = currentGeojson?.features.find(x => normalizarNombre(x.properties.MPIO_CNMBR) === mun);
    const nombre = ft?.properties.MPIO_CNMBR || mun;
    let html = `<div class="arr-det__cab"><span class="arr-chip" style="background:${arrColor(f.cat, a.partido)}"></span>
        <div><b>${nombre}</b><small>${ARR_CATEGORIAS[f.cat].nombre}${f.dir ? (f.dir === 'sube' ? ' · en ascenso' : ' · en descenso') : ''} · ${arrLabel(a.cargo)}</small></div></div>`;
    if (f.n) {
        html += arrSparkline(a, f);
        html += `<div class="arr-det__datos">
            <div><b>${fmtPct(f.promedio * 100)}</b><span>% promedio</span></div>
            <div><b>${fmtNum(f.clMedio, 1)} veces</b><span>su nivel en Boyacá, en promedio</span></div>
            <div><b>${Math.round(f.constancia * f.n)} de ${f.n}</b><span>elecciones por encima de Boyacá</span></div>
            <div><b>${f.tendencia == null ? '–' : (f.tendencia >= 0 ? '+' : '−') + fmtNum(Math.abs(f.tendencia), 1)}</b><span>puntos por elección</span></div>
          </div>`;
        const u = f.ultimo;
        if (u && f.n > 1) html += `<p class="arr-nota">Última elección (${u.anio}): ${fmtPct(u.share * 100)} en el municipio frente a ${fmtPct(u.share / u.cl * 100)} en Boyacá, es decir, ${fmtNum(u.cl, 1)} veces su nivel departamental.</p>`;
    }
    if (f.dominante) html += `<p class="arr-nota">Partido con más votos en esas elecciones (aparte de este): <b>${f.dominante.partido}</b>, ${fmtPct(f.dominante.media * 100)} en promedio${f.cat === 'otra' ? `, con 30 % o más en ${f.dominante.sobre30} de ${f.n} elecciones` : ''}.</p>`;
    if (f.lista?.cerrada) html += `<p class="arr-nota">En ${f.lista.anio} la lista fue cerrada: no hubo voto preferente.</p>`;
    else if (f.lista) {
        html += `<div class="arr-det__sub">Distribución del voto preferente dentro de la lista (${f.lista.anio})</div>
          <div class="arr-det__lista">${f.lista.top.map(t => `<div><span>${t.cand}</span><b>${fmtPct(t.p * 100)}</b></div>`).join('')}</div>
          <p class="arr-nota">${f.lista.candidatos} candidato(s) con votos · el voto se reparte como si hubiera ${fmtNum(f.lista.nEfectivo, 1)} candidatos de igual tamaño</p>`;
    }
    if (b) {
        const fb = b.porMun.get(mun);
        html += `<p class="arr-nota">En ${arrLabel(b.cargo)}: <b>${ARR_CATEGORIAS[fb?.cat || 'sin'].nombre}</b>${fb?.n ? ` (promedio ${fmtPct(fb.promedio * 100)}, por encima de Boyacá en ${Math.round(fb.constancia * fb.n)} de ${fb.n} elecciones)` : ''}.</p>`;
    }
    arrEl('arr-detalle').innerHTML = html;
    if (centrar) arrEl('arr-detalle').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (centrar && ft && arrMapa) arrMapa.fitBounds(L.geoJSON(ft).getBounds(), { maxZoom: 10 });
}

// Estado para el enlace compartido (lo usa estado_url.js)
function arrEstadoURL() {
    return arrEstado.partido ? [arrEstado.cargo, arrEstado.partido, arrEstado.comparar].join('|') : '';
}
function arrAplicarEstadoURL(v) {
    const [cargo, partido, comparar] = String(v || '').split('|');
    if (ARR_CARGOS.includes(cargo)) arrEstado.cargo = cargo;
    if (partido) arrEstado.partido = partido;
    if (ARR_CARGOS.includes(comparar)) arrEstado.comparar = comparar;
}

document.addEventListener('click', e => {
    if (e.target.closest('.obs-view-btn[data-view="arraigo"]')) setTimeout(arrIniciar, 90);
});
