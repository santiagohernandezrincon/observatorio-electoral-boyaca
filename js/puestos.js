// ==================== ESCALA "PUESTOS" (todo Boyacá) ====================
// Resultados por puesto de votación sobre el mapa, con coordenadas, censo y
// mesas de la DIVIPOLE 2026 de la Registraduría. Los datos los genera
// scripts/procesar_puestos.py en data/puestos/:
//   puestos_boyaca.json            ubicación, censo y mesas por código de puesto
//   resultados_{anio}_{cargo}.json resultados por puesto de esa elección
//   indice.json                    qué elecciones tienen datos por puesto
//
// Solo hay crudos por mesa para 2016, 2019, 2022, 2023 y 2026. En las
// demás elecciones la escala "Puestos" queda deshabilitada.
//
// La participación solo se calcula donde el censo de la DIVIPOLE aplica
// (Congreso y Presidencia 2026, cada una con su propia DIVIPOLE: campo
// censo_valido y `cen` por puesto); en el resto se muestran solo votos.

const PUESTOS_BASE = 'data/puestos/';
const CARGOS_UNINOMINALES_PUESTO = new Set(['alcalde', 'gobernador', 'presidencia_1v', 'presidencia_2v']);
// Cortes fijos para que el color signifique lo mismo en cualquier elección.
const PART_CORTES = [0.40, 0.50, 0.60, 0.70];
const PART_COLORES = ['#f2c48d', '#9ecae1', '#5a9bd0', '#2b67a8', '#0b3a73']; // naranja = menos de 40 %

let puestosInfo = null;            // { cod: {mun, n, dir, lat, lon, censo, mesas, ...} }
let puestosIndice = null;          // { anio: [cargos] }
const puestosResultadosCache = {}; // `${anio}_${cargo}` -> JSON
let capaPuestos = null;
let puestosModoColor = 'ganador';  // 'ganador' | 'partido' | 'cambio' | 'participacion'
let puestosPartido = '';           // partido elegido en los modos 'partido' y 'cambio'
let controlPuestos = null;
let puestosDibujoGen = 0;

// Elección anterior comparable, para el modo 'cambio' (mismo cargo, ciclo previo).
const ELECCION_ANTERIOR = {
    '2026_camara': ['2022', 'camara'], '2026_senado': ['2022', 'senado'],
    '2023_alcalde': ['2019', 'alcalde'], '2023_gobernador': ['2019', 'gobernador'],
    '2023_asamblea': ['2019', 'asamblea'], '2023_concejo': ['2019', 'concejo'],
    '2023_jal': ['2019', 'jal'],
    '2026_presidencia_1v': ['2022', 'presidencia_1v'], '2026_presidencia_2v': ['2022', 'presidencia_2v'],
};
// Fuerza de un partido: % de los votos a listas/candidatos en el puesto.
const PARTIDO_CORTES = [0.05, 0.15, 0.30, 0.45];
const PARTIDO_OPACIDAD = [0.12, 0.32, 0.55, 0.78, 0.97];
// Cambio en puntos porcentuales frente a la elección anterior.
const CAMBIO_CORTES = [-10, -3, 3, 10];
const CAMBIO_COLORES = ['#b2182b', '#ef8a62', '#e3ded6', '#67a9cf', '#1f5f9e'];
const CAMBIO_ETIQUETAS = ['cae 10+ pts', 'cae 3–10', '±3', 'sube 3–10', 'sube 10+ pts'];

function claseDe(valor, cortes) {
    let i = 0;
    while (i < cortes.length && valor >= cortes[i]) i++;
    return i;
}

async function cargarJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    return r.json();
}

async function asegurarBasePuestos() {
    if (!puestosInfo) puestosInfo = (await cargarJSON(PUESTOS_BASE + 'puestos_boyaca.json')).puestos;
    if (!puestosIndice) puestosIndice = await cargarJSON(PUESTOS_BASE + 'indice.json');
}

function hayDatosPorPuesto(anio = currentAnio, cargo = currentCorporacion) {
    return !!puestosIndice?.[String(anio)]?.includes(cargo);
}

async function cargarResultadosPuesto(anio, cargo) {
    const k = `${anio}_${cargo}`;
    if (!puestosResultadosCache[k]) puestosResultadosCache[k] = await cargarJSON(`${PUESTOS_BASE}resultados_${k}.json`);
    return puestosResultadosCache[k];
}

// resolverPartido() con memoria: el mismo candidato/partido se repite en
// cientos de puestos y normalizePartido() no es barato.
const _memoPartidoPuesto = new Map();
function partidoDe(parRaw, cand, anio, cargo) {
    const k = `${anio}|${cargo}|${parRaw}|${cand || ''}`;
    let v = _memoPartidoPuesto.get(k);
    if (v === undefined) { v = resolverPartido(parRaw, cand, anio, cargo); _memoPartidoPuesto.set(k, v); }
    return v;
}

// Opciones del puesto (listas o candidatos) ya con nombre de partido resuelto,
// de mayor a menor. En cargos de un solo elegido el resultado se arma por
// candidato, y el partido sale del candidato (igual que en el resto del sitio).
function opcionesDelPuesto(reg, anio, cargo) {
    if (CARGOS_UNINOMINALES_PUESTO.has(cargo) && reg.can?.length) {
        return reg.can.map(([cand, parRaw, v]) => {
            const partido = partidoDe(parRaw, cand, anio, cargo);
            return { nombre: cand, partido, votos: v };
        });
    }
    // Varias filas crudas pueden caer en el mismo partido normalizado.
    const porPartido = new Map();
    reg.par.forEach(([parRaw, v]) => {
        const partido = partidoDe(parRaw, null, anio, cargo);
        porPartido.set(partido, (porPartido.get(partido) || 0) + v);
    });
    return [...porPartido.entries()]
        .map(([partido, votos]) => ({ nombre: partido, partido, votos }))
        .sort((a, b) => b.votos - a.votos);
}

// opcionesDelPuesto() con memoria por elección y puesto (se usa al dibujar,
// en el panel y en los rankings).
const _memoOpciones = new Map();
function resultadoPuesto(reg, anio, cargo, cod) {
    const k = `${anio}_${cargo}|${cod}`;
    let r = _memoOpciones.get(k);
    if (!r) {
        const ops = opcionesDelPuesto(reg, anio, cargo);
        r = { ops, total: ops.reduce((s, o) => s + o.votos, 0) };
        _memoOpciones.set(k, r);
    }
    return r;
}

// Votos y % de un partido en un puesto (suma todas sus opciones).
function partidoEnPuesto(reg, anio, cargo, cod, partido) {
    const { ops, total } = resultadoPuesto(reg, anio, cargo, cod);
    const votos = ops.reduce((s, o) => s + (o.partido === partido ? o.votos : 0), 0);
    return { votos, share: total ? votos / total : 0, total };
}

// Partidos de la elección, de más a menos votos en todo Boyacá.
function partidosDeEleccion(datos) {
    const acum = new Map();
    Object.entries(datos.puestos).forEach(([cod, reg]) => {
        resultadoPuesto(reg, datos.anio, datos.cargo, cod).ops.forEach(o => {
            acum.set(o.partido, (acum.get(o.partido) || 0) + o.votos);
        });
    });
    return [...acum.entries()].sort((a, b) => b[1] - a[1]);
}

async function datosAnteriores(anio, cargo) {
    const prev = ELECCION_ANTERIOR[`${anio}_${cargo}`];
    if (!prev || !hayDatosPorPuesto(prev[0], prev[1])) return null;
    return cargarResultadosPuesto(prev[0], prev[1]);
}

// Censo del puesto para ESTA elección (cada elección trae el de su DIVIPOLE)
function censoDe(reg, datos) {
    return datos.censo_valido && reg.cen ? reg.cen : null;
}

function colorParticipacion(p) {
    let i = 0;
    while (i < PART_CORTES.length && p >= PART_CORTES[i]) i++;
    return PART_COLORES[i];
}

// Radio por votantes, más pequeño a escala departamental para que los
// puestos urbanos no se tapen entre sí; crece al acercarse.
// En modo participación el tamaño son las personas que NO votaron (dónde hay
// más gente por movilizar); en los demás, los votantes.
function radioPuesto(n, zoom = mapSimple.getZoom()) {
    const k = zoom >= 12 ? 1.15 : zoom >= 10 ? 0.9 : 0.62;
    return Math.max(2.5, Math.min(18, (2 + Math.sqrt(n) / 7) * k));
}

function fmt(n) { return fmtNum(n); }
function pct(x, d = 1) { return fmtPct(x * 100, d); }   // x como proporción (0–1)

// ---------- Control del mapa (modo de color + leyenda + avisos) ----------
function asegurarControlPuestos() {
    if (controlPuestos) return controlPuestos;
    const Ctl = L.Control.extend({
        options: { position: 'topleft' },
        onAdd() {
            const div = L.DomUtil.create('div', 'pz-control');
            L.DomEvent.disableClickPropagation(div);
            L.DomEvent.disableScrollPropagation(div);
            return div;
        }
    });
    controlPuestos = new Ctl();
    return controlPuestos;
}

function leyendaPuntos(colores, etiquetas, opacidades) {
    return `<div class="pz-leyenda">${colores.map((c, i) =>
        // Con opacidad, el color se mezcla con blanco: es como se ve sobre el mapa claro
        `<span><i style="background:${opacidades ? `color-mix(in srgb, ${c} ${Math.round(opacidades[i] * 100)}%, #f3f4f6)` : c}"></i>${etiquetas[i]}</span>`).join('')}</div>`;
}

function etiquetasCortes(cortes, fmtCorte) {
    return cortes.concat([null]).map((hasta, i) => {
        const desde = i === 0 ? null : cortes[i - 1];
        if (desde === null) return `&lt; ${fmtCorte(hasta)}`;
        if (hasta === null) return `≥ ${fmtCorte(desde)}`;
        return `${fmtCorte(desde)}–${fmtCorte(hasta)}`;
    });
}

function renderControlPuestos(datos, aviso, extra = {}) {
    const ctl = asegurarControlPuestos();
    if (!ctl._map) ctl.addTo(mapSimple);
    const div = ctl.getContainer();
    if (aviso) {
        div.innerHTML = `<div class="pz-aviso">${aviso}</div>`;
        return;
    }
    const censo = !!datos?.censo_valido;
    const prev = ELECCION_ANTERIOR[`${datos.anio}_${datos.cargo}`];
    const hayPrev = !!prev && hayDatosPorPuesto(prev[0], prev[1]);
    const unidad = CARGOS_UNINOMINALES_PUESTO.has(datos.cargo) ? 'candidato más votado' : datos.cargo === 'plebiscito' ? 'opción más votada' : 'lista más votada';
    const partidos = extra.partidos || [];
    const conPartido = puestosModoColor === 'partido' || puestosModoColor === 'cambio';

    let leyenda = '';
    if (puestosModoColor === 'ganador') {
        leyenda = `<div class="pz-nota">Color: ${unidad} · tamaño: votantes</div>`;
    } else if (puestosModoColor === 'participacion') {
        leyenda = leyendaPuntos(PART_COLORES, etiquetasCortes(PART_CORTES, x => fmtPct(x * 100, 0))) +
            `<div class="pz-nota">Votantes ÷ censo de la ${datos.fuente_censo} · tamaño: personas que no votaron</div>`;
    } else if (puestosModoColor === 'partido') {
        const c = colorPartido(puestosPartido);
        leyenda = leyendaPuntos(PARTIDO_OPACIDAD.map(() => c), etiquetasCortes(PARTIDO_CORTES, x => fmtPct(x * 100, 0)), PARTIDO_OPACIDAD) +
            `<div class="pz-nota">% de los votos del puesto · tamaño: votantes</div>`;
    } else if (puestosModoColor === 'cambio') {
        leyenda = leyendaPuntos(CAMBIO_COLORES, CAMBIO_ETIQUETAS) +
            `<div class="pz-nota">Puntos de % frente a ${prev ? prev[0] : ''} en el mismo puesto${extra.sinPrevios ? ` · ${extra.sinPrevios} puesto(s) sin dato en ${prev[0]} (gris)` : ''}</div>`;
        if (extra.partidoNuevo) leyenda += `<div class="pz-nota pz-nota--alerta">${puestosPartido} no tuvo votos en ${prev[0]}: el cambio es todo su resultado actual.</div>`;
    }

    div.innerHTML = `
      <div class="pz-seg pz-seg--4" role="group" aria-label="Color de los puestos">
        <button type="button" data-pz="ganador" class="${puestosModoColor === 'ganador' ? 'on' : ''}">Ganador</button>
        <button type="button" data-pz="partido" class="${puestosModoColor === 'partido' ? 'on' : ''}" ${datos.cargo === 'plebiscito' ? 'disabled' : ''}>Partido</button>
        <button type="button" data-pz="cambio" class="${puestosModoColor === 'cambio' ? 'on' : ''}" ${hayPrev ? `title="Frente a ${prev[0]}"` : 'disabled title="No hay una elección anterior comparable con datos por puesto"'}>Cambio</button>
        <button type="button" data-pz="participacion" class="${puestosModoColor === 'participacion' ? 'on' : ''}" ${censo ? '' : 'disabled title="Solo hay censo por puesto para Congreso y Presidencia 2026"'}>Particip.</button>
      </div>
      ${conPartido ? `<select class="pz-partido" aria-label="Partido">${partidos.slice(0, 25).map(([p]) =>
          `<option value="${p.replace(/"/g, '&quot;')}" ${p === puestosPartido ? 'selected' : ''}>${p}</option>`).join('')}</select>` : ''}
      ${leyenda}
      ${conPartido ? `<button type="button" class="pz-link" data-pz-ranking>Ver ranking de puestos →</button>` : ''}
      ${datos?.sin_ubicacion?.length ? `<div class="pz-nota">${datos.sin_ubicacion.length} puesto(s) de esta elección no existen en la DIVIPOLE 2026 y no se dibujan.</div>` : ''}`;
    div.querySelectorAll('[data-pz]').forEach(b => b.addEventListener('click', () => {
        if (b.disabled) return;
        puestosModoColor = b.dataset.pz;
        dibujarCapaPuestos();
        if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
    }));
    div.querySelector('.pz-partido')?.addEventListener('change', e => {
        puestosPartido = e.target.value;
        dibujarCapaPuestos().then(() => { if (ultimoElementoDetalle?.tipo === 'ranking_puestos') mostrarRankingPuestos(); });
        if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
    });
    div.querySelector('[data-pz-ranking]')?.addEventListener('click', () => mostrarRankingPuestos());
}

function quitarCapaPuestos() {
    if (capaPuestos) { mapSimple.removeLayer(capaPuestos); capaPuestos = null; }
    if (controlPuestos?._map) controlPuestos.remove();
}

// ---------- Dibujo ----------
async function dibujarCapaPuestos() {
    const gen = ++puestosDibujoGen;
    const anio = String(currentAnio), cargo = currentCorporacion;
    try {
        await asegurarBasePuestos();
    } catch (e) {
        console.error('No se pudieron cargar los puestos:', e);
        return;
    }
    if (gen !== puestosDibujoGen) return;
    if (capaPuestos) { mapSimple.removeLayer(capaPuestos); capaPuestos = null; }

    if (!hayDatosPorPuesto(anio, cargo)) {
        renderControlPuestos(null, 'Esta elección solo tiene datos por municipio. Hay datos por puesto para 2016, 2019, 2022, 2023 y 2026.');
        if (['puesto_v2', 'ranking_puestos'].includes(ultimoElementoDetalle?.tipo)) mostrarResumenDepartamento();
        return;
    }
    const datos = await cargarResultadosPuesto(anio, cargo);
    if (gen !== puestosDibujoGen || escalaActual !== 'puestos') return;

    // Valida el modo contra lo que esta elección permite
    if (puestosModoColor === 'participacion' && !datos.censo_valido) puestosModoColor = 'ganador';
    if ((puestosModoColor === 'partido' || puestosModoColor === 'cambio') && cargo === 'plebiscito') puestosModoColor = 'ganador';
    const anterior = puestosModoColor === 'cambio' ? await datosAnteriores(anio, cargo) : null;
    if (puestosModoColor === 'cambio' && !anterior) puestosModoColor = 'ganador';
    if (gen !== puestosDibujoGen) return;

    // Para el selector: partidos con al menos 0,5 % de los votos de Boyacá (deja
    // fuera decenas de listas de circunscripciones especiales con un puñado de votos)
    let partidos = (puestosModoColor === 'partido' || puestosModoColor === 'cambio') ? partidosDeEleccion(datos) : [];
    if (partidos.length) {
        const totalDepto = partidos.reduce((s, [, v]) => s + v, 0);
        partidos = partidos.filter(([p, v], i) => i < 3 || v / totalDepto >= 0.005 || p === puestosPartido);
    }
    if (partidos.length && !partidos.some(([p]) => p === puestosPartido)) puestosPartido = partidos[0][0];
    let partidoNuevo = false;
    if (anterior) partidoNuevo = !partidosDeEleccion(anterior).some(([p, v]) => p === puestosPartido && v > 0);

    // Atenúa los municipios para que los puntos se lean
    currentLayerSimple?.setStyle({ fillColor: '#ffffff', fillOpacity: 0.35, color: '#9aa5b1', weight: 0.8 });

    let sinPrevios = 0;
    const marcadores = [];
    Object.entries(datos.puestos).forEach(([cod, reg]) => {
        const info = puestosInfo[cod];
        if (!info) return;
        const { ops, total } = resultadoPuesto(reg, anio, cargo, cod);
        const g = ops[0];
        const cen = censoDe(reg, datos);
        const part = cen ? reg.suf / cen : null;
        const lineas = [`<b>${reg.n}</b>`, `<span class="pz-tt-mun">${info.mun}</span>`];
        let color = g ? colorPartido(g.partido) : '#9aa5b1';
        let opacidad = 0.9, borde = '#ffffff', grosor = 1;
        let tam = reg.suf;

        if (puestosModoColor === 'participacion' && part !== null) {
            color = colorParticipacion(part);
            borde = '#0B1929'; grosor = 0.6;
            tam = Math.max(cen - reg.suf, 0);
            lineas.push(`Participación: ${pct(part)}`, `No votaron: ${fmt(tam)}`);
        } else if (puestosModoColor === 'partido') {
            const x = partidoEnPuesto(reg, anio, cargo, cod, puestosPartido);
            color = colorPartido(puestosPartido);
            opacidad = PARTIDO_OPACIDAD[claseDe(x.share, PARTIDO_CORTES)];
            borde = '#0B1929'; grosor = 0.5;
            lineas.push(`${puestosPartido}: ${pct(x.share)} (${fmt(x.votos)} votos)`);
        } else if (puestosModoColor === 'cambio') {
            const x = partidoEnPuesto(reg, anio, cargo, cod, puestosPartido);
            const regPrev = anterior.puestos[cod];
            borde = '#0B1929'; grosor = 0.5;
            if (regPrev) {
                const y = partidoEnPuesto(regPrev, anterior.anio, anterior.cargo, cod, puestosPartido);
                const pts = (x.share - y.share) * 100;
                color = CAMBIO_COLORES[claseDe(pts, CAMBIO_CORTES)];
                lineas.push(`${puestosPartido}: ${pct(x.share)} (${anterior.anio}: ${pct(y.share)})`,
                            fmtPts(pts));
            } else {
                sinPrevios++;
                color = '#c9cdd2'; opacidad = 0.6;
                lineas.push(`${puestosPartido}: ${pct(x.share)}`, `Sin dato en ${anterior.anio}`);
            }
        } else if (g) {
            lineas.push(`${g.nombre}: ${pct(g.votos / total)}`);
            if (part !== null) lineas.push(`Participación: ${pct(part)}`);
        }
        lineas.push(`${fmt(reg.suf)} votantes`);

        const m = L.circleMarker([info.lat, info.lon], {
            tam, radius: radioPuesto(tam), fillColor: color, fillOpacity: opacidad,
            color: borde, weight: grosor, opacity: 0.9
        });
        m.bindTooltip(lineas.join('<br>'), { sticky: true, className: 'pz-tooltip' });
        m.on('click', () => mostrarDetallePuestoV2(cod, reg, info, datos));
        marcadores.push([tam, m]);
    });
    renderControlPuestos(datos, null, { partidos, sinPrevios, partidoNuevo });
    // Los grandes primero para que los pequeños queden encima y se puedan tocar
    marcadores.sort((a, b) => b[0] - a[0]);
    capaPuestos = L.layerGroup(marcadores.map(x => x[1])).addTo(mapSimple);

    // Si el panel mostraba un puesto, actualízalo a la elección nueva
    if (ultimoElementoDetalle?.tipo === 'ranking_puestos' && panelAbierto()) {
        if (puestosModoColor === 'partido' || puestosModoColor === 'cambio') mostrarRankingPuestos();
        else mostrarResumenDepartamento();
    } else if (ultimoElementoDetalle?.tipo === 'puesto_v2' && panelAbierto()) {
        const cod = ultimoElementoDetalle.cod;
        if (datos.puestos[cod] && puestosInfo[cod]) mostrarDetallePuestoV2(cod, datos.puestos[cod], puestosInfo[cod], datos);
        else mostrarResumenDepartamento();
    }
}

function panelAbierto() {
    return document.getElementById('obs-drawer')?.classList.contains('obs-drawer--open');
}

// ---------- Panel de detalle ----------
function mostrarDetallePuestoV2(cod, reg, info, datos) {
    const div = document.getElementById('detalle-municipio');
    if (!div) return;
    const anio = datos.anio, cargo = datos.cargo;
    ultimoElementoDetalle = { tipo: 'puesto_v2', nombre: reg.n, cod, mun: info.mun };
    const titulo = document.getElementById('obs-drawer-title');
    if (titulo) titulo.textContent = info.mun;

    const ops = opcionesDelPuesto(reg, anio, cargo);
    const totalOps = ops.reduce((s, o) => s + o.votos, 0);
    const validos = reg.suf - reg.nu - reg.nm;            // incluye el voto en blanco
    const cen = censoDe(reg, datos);
    const part = cen ? reg.suf / cen : null;
    const uninominal = CARGOS_UNINOMINALES_PUESTO.has(cargo);
    const etiquetaOps = cargo === 'plebiscito' ? 'Opción' : uninominal ? 'Candidato' : 'Lista o partido';

    let html = `<button class="dm-volver" data-volver-mun="${info.mun.replace(/"/g, '&quot;')}"><i class="fas fa-arrow-left"></i> ${info.mun}</button>
      <div class="pz-titulo">${reg.n}</div>
      ${reg.sede === undefined ? `<div class="pz-sub">${[info.com, info.dir].filter(Boolean).join(' · ')}</div>` : ''}
      <div class="dm-resumen">
        <div><span class="dm-num">${fmt(reg.suf)}</span><span class="dm-lbl">votantes</span></div>
        ${part !== null ? `<div><span class="dm-num">${pct(part)}</span><span class="dm-lbl">participación</span></div>
          <div><span class="dm-num">${fmt(Math.max(cen - reg.suf, 0))}</span><span class="dm-lbl">no votaron</span></div>` : ''}
        <div><span class="dm-num">${fmt(info.mesas)}</span><span class="dm-lbl">mesas en Congreso 2026</span></div>
      </div>`;
    if (part !== null && part > 1) {
        html += `<p class="pz-alerta">Votaron más personas (${fmt(reg.suf)}) que las inscritas en el censo del puesto (${fmt(cen)}). En puestos tan pequeños lo más probable es el voto de jurados, que pueden votar en la mesa donde sirven aunque estén inscritos en otro lugar.</p>`;
    }
    html += bloquePartidoEnPuesto(cod, reg, anio, cargo);
    if (reg.sede !== undefined) {
        html += `<p class="pz-alerta">En esta elección el puesto con este código se llamaba <b>${reg.n}</b>. El punto en el mapa es la sede registrada en 2026 (<b>${info.n}</b>) y puede no ser el mismo lugar.</p>`;
    }
    html += `<div class="dm-encabezado"><span>${etiquetaOps}</span><span>% de votos a ${uninominal ? 'candidatos' : cargo === 'plebiscito' ? 'opciones' : 'listas'}</span></div><div class="dm-lista">`;
    ops.slice(0, 15).forEach((o, i) => {
        const p = totalOps ? o.votos / totalOps : 0;
        const clr = colorPartido(o.partido);
        const sub = uninominal && o.partido !== o.nombre ? (typeof abreviarPartido === 'function' ? abreviarPartido(o.partido) : o.partido) : '';
        html += `<div class="dm-fila${i === 0 ? ' dm-fila--primero' : ''}">
            <div class="pi-row">
              <span class="pi-dot" style="background:${clr}"></span>
              <span class="pi-nombre">${o.nombre}</span>
              <span class="dm-votos">${fmt(o.votos)}</span>
              <span class="pi-pct">${pct(p)}</span>
            </div>
            ${sub ? `<div class="dm-partido">${sub}</div>` : ''}
            <div class="pi-bar"><div class="pi-fill" style="width:${Math.min(p * 100, 100)}%;background:${clr}"></div></div>
          </div>`;
    });
    html += '</div>';

    if (!uninominal && reg.can?.length) {
        html += `<div class="dm-encabezado"><span>Candidatos más votados en el puesto</span><span>Votos</span></div><div class="pz-cands">`;
        reg.can.slice(0, 8).forEach(([cand, parRaw, v]) => {
            const partido = partidoDe(parRaw, cand, anio, cargo);
            html += `<div class="pz-cand"><span class="pi-dot" style="background:${colorPartido(partido)}"></span><span class="pz-cand-n">${cand}</span><span class="dm-votos">${fmt(v)}</span></div>`;
        });
        html += '</div>';
    }

    html += `<div class="pz-especiales">
        <span>Voto en blanco <b>${fmt(reg.bl)}</b>${validos ? ` (${pct(reg.bl / validos)} de los válidos)` : ''}</span>
        <span>Nulos <b>${fmt(reg.nu)}</b></span>
        <span>No marcados <b>${fmt(reg.nm)}</b></span>
      </div>
      <p class="dm-nota">${cen ? `Censo de esta elección: ${fmt(cen)} · ${datos.fuente_censo}.` : `Sin censo por puesto para esta elección; como referencia, el de Congreso 2026 fue ${fmt(info.censo)} (${fmt(info.muj)} mujeres, ${fmt(info.hom)} hombres).`}<br>Código de puesto ${cod}. Fuente: Registraduría (resultados por mesa y DIVIPOLE 2026).</p>`;
    div.innerHTML = html;
    div.querySelector('[data-volver-mun]')?.addEventListener('click', e => {
        abrirMunicipioPorNombre(e.currentTarget.dataset.volverMun);
    });
    abrirSidebar();
    if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
}

// Recuadro "así le fue a X aquí" cuando hay un partido elegido
function bloquePartidoEnPuesto(cod, reg, anio, cargo) {
    if (!(puestosModoColor === 'partido' || puestosModoColor === 'cambio') || !puestosPartido) return '';
    const x = partidoEnPuesto(reg, anio, cargo, cod, puestosPartido);
    const prev = ELECCION_ANTERIOR[`${anio}_${cargo}`];
    const datosPrev = prev && puestosResultadosCache[`${prev[0]}_${prev[1]}`];
    const regPrev = datosPrev?.puestos[cod];
    let comp = '';
    if (regPrev) {
        const y = partidoEnPuesto(regPrev, prev[0], prev[1], cod, puestosPartido);
        const pts = (x.share - y.share) * 100;
        comp = `<span class="pz-dest-comp">${prev[0]}: ${pct(y.share)} · <b class="${pts >= 0 ? 'sube' : 'baja'}">${fmtPts(pts)}</b></span>`;
    }
    return `<div class="pz-destacado" style="border-color:${colorPartido(puestosPartido)}">
        <span class="pz-dest-n">${puestosPartido}</span>
        <span class="pz-dest-v">${pct(x.share)} <small>${fmt(x.votos)} votos</small></span>
        ${comp}
      </div>`;
}

// ---------- Ranking de puestos para el partido elegido ----------
async function mostrarRankingPuestos() {
    const anio = String(currentAnio), cargo = currentCorporacion;
    if (!hayDatosPorPuesto(anio, cargo) || !puestosPartido) return;
    const datos = await cargarResultadosPuesto(anio, cargo);
    const anterior = puestosModoColor === 'cambio' ? await datosAnteriores(anio, cargo) : null;
    const MIN_VOTANTES = 150; // evita que puestos diminutos dominen los % extremos
    const filas = [];
    Object.entries(datos.puestos).forEach(([cod, reg]) => {
        const info = puestosInfo[cod];
        if (!info) return;
        const x = partidoEnPuesto(reg, anio, cargo, cod, puestosPartido);
        let pts = null;
        if (anterior?.puestos[cod]) {
            const y = partidoEnPuesto(anterior.puestos[cod], anterior.anio, anterior.cargo, cod, puestosPartido);
            pts = (x.share - y.share) * 100;
        }
        filas.push({ cod, n: reg.n, mun: info.mun, votos: x.votos, share: x.share, suf: reg.suf, pts });
    });
    const grandes = filas.filter(f => f.suf >= MIN_VOTANTES);
    const fila = (f, valor) => `<button class="pz-rank" data-cod="${f.cod}">
        <span class="pz-rank-n">${f.n}<small>${f.mun}</small></span><span class="pz-rank-v">${valor}</span></button>`;
    const sec = (titulo, lista, valor) => `<div class="dm-encabezado"><span>${titulo}</span></div>${lista.map(f => fila(f, valor(f))).join('')}`;
    const ptsTxt = f => fmtPts(f.pts);

    let html = `<button class="dm-volver" data-volver-boyaca><i class="fas fa-arrow-left"></i> Boyacá</button>
      <div class="pz-titulo">${puestosPartido}</div>
      <div class="pz-sub">${(typeof LABELS_CORPORACION !== 'undefined' && LABELS_CORPORACION[cargo]) || cargo} ${anio} · por puesto</div>`;
    if (anterior) {
        const conPts = grandes.filter(f => f.pts !== null);
        html += sec(`Dónde más creció frente a ${anterior.anio}`, [...conPts].sort((a, b) => b.pts - a.pts).slice(0, 8), ptsTxt);
        html += sec(`Dónde más cayó frente a ${anterior.anio}`, [...conPts].sort((a, b) => a.pts - b.pts).slice(0, 8), ptsTxt);
    } else {
        html += sec('Más votos', [...filas].sort((a, b) => b.votos - a.votos).slice(0, 10), f => fmt(f.votos));
        html += sec('Mayor porcentaje', [...grandes].sort((a, b) => b.share - a.share).slice(0, 10), f => pct(f.share));
    }
    html += `<p class="dm-nota">Los porcentajes extremos solo consideran puestos con ${MIN_VOTANTES} votantes o más. Toca un puesto para verlo en el mapa.</p>`;

    const div = document.getElementById('detalle-municipio');
    ultimoElementoDetalle = { tipo: 'ranking_puestos', nombre: puestosPartido };
    const titulo = document.getElementById('obs-drawer-title');
    if (titulo) titulo.textContent = 'RANKING';
    div.innerHTML = html;
    div.querySelectorAll('.pz-rank').forEach(b => b.addEventListener('click', () => abrirPuestoPorCodigo(b.dataset.cod)));
    div.querySelector('[data-volver-boyaca]')?.addEventListener('click', () => mostrarResumenDepartamento());
    abrirSidebar();
}

async function abrirPuestoPorCodigo(cod) {
    await asegurarBasePuestos();
    if (!hayDatosPorPuesto()) return;
    const datos = await cargarResultadosPuesto(String(currentAnio), currentCorporacion);
    const reg = datos.puestos[cod], info = puestosInfo[cod];
    if (reg && info) {
        mostrarDetallePuestoV2(cod, reg, info, datos);
        mapSimple.setView([info.lat, info.lon], Math.max(mapSimple.getZoom(), 12));
    }
}

// ---------- Integración ----------
function actualizarPillPuestos() {
    const pill = document.querySelector('.obs-pill-escala[data-escala="puestos"]');
    if (!pill || !puestosIndice) return;
    const ok = hayDatosPorPuesto();
    pill.classList.toggle('obs-pill--sin-datos', !ok);
    pill.title = ok ? 'Resultados por puesto de votación' : 'Esta elección solo tiene datos por municipio';
}

(() => {
    if (typeof actualizarMapaSimple !== 'function') return;
    const original = actualizarMapaSimple;
    actualizarMapaSimple = function (...args) {
        const r = original.apply(this, args);
        if (escalaActual === 'puestos') dibujarCapaPuestos();
        else {
            quitarCapaPuestos();
            if (['puesto_v2', 'ranking_puestos'].includes(ultimoElementoDetalle?.tipo)) mostrarResumenDepartamento();
        }
        actualizarPillPuestos();
        return r;
    };
    // Precarga el índice para poder marcar la pill sin esperar al primer clic
    asegurarBasePuestos().then(actualizarPillPuestos).catch(() => {});
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => mapSimple?.on('zoomend', () => {
            capaPuestos?.eachLayer(m => m.setRadius(radioPuesto(m.options.tam)));
        }), 0);
    });
})();
