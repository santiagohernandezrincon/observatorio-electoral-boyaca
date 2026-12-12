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
// (Congreso 2026, campo censo_valido); en el resto se muestran solo votos.

const PUESTOS_BASE = 'data/puestos/';
const CARGOS_UNINOMINALES_PUESTO = new Set(['alcalde', 'gobernador', 'presidencia_1v', 'presidencia_2v']);
// Cortes fijos para que el color signifique lo mismo en cualquier elección.
const PART_CORTES = [0.40, 0.50, 0.60, 0.70];
const PART_COLORES = ['#f2c48d', '#9ecae1', '#5a9bd0', '#2b67a8', '#0b3a73']; // naranja = menos de 40 %

let puestosInfo = null;            // { cod: {mun, n, dir, lat, lon, censo, mesas, ...} }
let puestosIndice = null;          // { anio: [cargos] }
const puestosResultadosCache = {}; // `${anio}_${cargo}` -> JSON
let capaPuestos = null;
let puestosModoColor = 'ganador';  // 'ganador' | 'participacion'
let controlPuestos = null;
let puestosDibujoGen = 0;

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

function colorParticipacion(p) {
    let i = 0;
    while (i < PART_CORTES.length && p >= PART_CORTES[i]) i++;
    return PART_COLORES[i];
}

// Radio por votantes, más pequeño a escala departamental para que los
// puestos urbanos no se tapen entre sí; crece al acercarse.
function radioPuesto(suf, zoom = mapSimple.getZoom()) {
    const k = zoom >= 12 ? 1.15 : zoom >= 10 ? 0.9 : 0.62;
    return Math.max(2.5, Math.min(18, (2 + Math.sqrt(suf) / 7) * k));
}

function fmt(n) { return Number(n).toLocaleString('es-CO'); }
function pct(x, d = 1) { return (x * 100).toFixed(d).replace('.', ',') + '%'; }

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

function renderControlPuestos(datos, aviso) {
    const ctl = asegurarControlPuestos();
    if (!ctl._map) ctl.addTo(mapSimple);
    const div = ctl.getContainer();
    if (aviso) {
        div.innerHTML = `<div class="pz-aviso">${aviso}</div>`;
        return;
    }
    const censo = !!datos?.censo_valido;
    if (!censo && puestosModoColor === 'participacion') puestosModoColor = 'ganador';
    const leyendaPart = puestosModoColor === 'participacion'
        ? `<div class="pz-leyenda">
             ${PART_COLORES.map((c, i) => {
                 const desde = i === 0 ? null : PART_CORTES[i - 1];
                 const hasta = PART_CORTES[i];
                 const t = desde === null ? `&lt; ${hasta * 100}%` : hasta ? `${desde * 100}–${hasta * 100}%` : `≥ ${desde * 100}%`;
                 return `<span><i style="background:${c}"></i>${t}</span>`;
             }).join('')}
           </div>
           <div class="pz-nota">Votantes ÷ censo DIVIPOLE 2026</div>`
        : `<div class="pz-nota">Color: ${CARGOS_UNINOMINALES_PUESTO.has(currentCorporacion) ? 'candidato más votado' : currentCorporacion === 'plebiscito' ? 'opción más votada' : 'lista más votada'} · tamaño: votantes</div>`;
    div.innerHTML = `
      <div class="pz-seg" role="group" aria-label="Color de los puestos">
        <button type="button" data-pz="ganador" class="${puestosModoColor === 'ganador' ? 'on' : ''}">Ganador</button>
        <button type="button" data-pz="participacion" class="${puestosModoColor === 'participacion' ? 'on' : ''}" ${censo ? '' : 'disabled title="El censo por puesto solo está disponible para Congreso 2026"'}>Participación</button>
      </div>
      ${leyendaPart}
      ${datos?.sin_ubicacion?.length ? `<div class="pz-nota">${datos.sin_ubicacion.length} puesto(s) de esta elección no existen en la DIVIPOLE 2026 y no se dibujan.</div>` : ''}`;
    div.querySelectorAll('[data-pz]').forEach(b => b.addEventListener('click', () => {
        if (b.disabled) return;
        puestosModoColor = b.dataset.pz;
        dibujarCapaPuestos();
        if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
    }));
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
        if (ultimoElementoDetalle?.tipo === 'puesto_v2') mostrarResumenDepartamento();
        return;
    }
    const datos = await cargarResultadosPuesto(anio, cargo);
    if (gen !== puestosDibujoGen || escalaActual !== 'puestos') return;
    renderControlPuestos(datos);

    // Atenúa los municipios para que los puntos se lean
    currentLayerSimple?.setStyle({ fillColor: '#ffffff', fillOpacity: 0.35, color: '#9aa5b1', weight: 0.8 });

    const marcadores = [];
    Object.entries(datos.puestos).forEach(([cod, reg]) => {
        const info = puestosInfo[cod];
        if (!info) return;
        const ops = opcionesDelPuesto(reg, anio, cargo);
        const totalOps = ops.reduce((s, o) => s + o.votos, 0);
        const g = ops[0];
        const part = datos.censo_valido && info.censo ? reg.suf / info.censo : null;
        const color = puestosModoColor === 'participacion' && part !== null
            ? colorParticipacion(part)
            : (g ? colorPartido(g.partido) : '#9aa5b1');
        const m = L.circleMarker([info.lat, info.lon], {
            suf: reg.suf,
            radius: radioPuesto(reg.suf), fillColor: color, fillOpacity: 0.9,
            color: puestosModoColor === 'participacion' ? '#0B1929' : '#ffffff',
            weight: puestosModoColor === 'participacion' ? 0.6 : 1, opacity: 0.9
        });
        const lineas = [`<b>${reg.n}</b>`, `<span class="pz-tt-mun">${info.mun}</span>`];
        if (g) lineas.push(`${g.nombre}: ${pct(g.votos / totalOps)}`);
        if (part !== null) lineas.push(`Participación: ${pct(part)}`);
        lineas.push(`${fmt(reg.suf)} votantes`);
        m.bindTooltip(lineas.join('<br>'), { sticky: true, className: 'pz-tooltip' });
        m.on('click', () => mostrarDetallePuestoV2(cod, reg, info, datos));
        marcadores.push([reg.suf, m]);
    });
    // Los grandes primero para que los pequeños queden encima y se puedan tocar
    marcadores.sort((a, b) => b[0] - a[0]);
    capaPuestos = L.layerGroup(marcadores.map(x => x[1])).addTo(mapSimple);

    // Si el panel mostraba un puesto, actualízalo a la elección nueva
    if (ultimoElementoDetalle?.tipo === 'puesto_v2' && panelAbierto()) {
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
    const part = datos.censo_valido && info.censo ? reg.suf / info.censo : null;
    const uninominal = CARGOS_UNINOMINALES_PUESTO.has(cargo);
    const etiquetaOps = cargo === 'plebiscito' ? 'Opción' : uninominal ? 'Candidato' : 'Lista o partido';

    let html = `<button class="dm-volver" data-volver-mun="${info.mun.replace(/"/g, '&quot;')}"><i class="fas fa-arrow-left"></i> ${info.mun}</button>
      <div class="pz-titulo">${reg.n}</div>
      ${reg.sede === undefined ? `<div class="pz-sub">${[info.com, info.dir].filter(Boolean).join(' · ')}</div>` : ''}
      <div class="dm-resumen">
        <div><span class="dm-num">${fmt(reg.suf)}</span><span class="dm-lbl">votantes</span></div>
        ${part !== null ? `<div><span class="dm-num">${pct(part)}</span><span class="dm-lbl">participación</span></div>` : ''}
        <div><span class="dm-num">${fmt(info.mesas)}</span><span class="dm-lbl">mesas (2026)</span></div>
      </div>`;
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
      <p class="dm-nota">Censo 2026: ${fmt(info.censo)} (${fmt(info.muj)} mujeres, ${fmt(info.hom)} hombres). ${datos.censo_valido ? '' : 'La participación no se calcula: este censo no corresponde a esta elección.'}<br>Código de puesto ${cod}. Fuente: Registraduría (resultados por mesa y DIVIPOLE 2026).</p>`;
    div.innerHTML = html;
    div.querySelector('[data-volver-mun]')?.addEventListener('click', e => {
        abrirMunicipioPorNombre(e.currentTarget.dataset.volverMun);
    });
    abrirSidebar();
    if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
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
            if (ultimoElementoDetalle?.tipo === 'puesto_v2') mostrarResumenDepartamento();
        }
        actualizarPillPuestos();
        return r;
    };
    // Precarga el índice para poder marcar la pill sin esperar al primer clic
    asegurarBasePuestos().then(actualizarPillPuestos).catch(() => {});
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => mapSimple?.on('zoomend', () => {
            capaPuestos?.eachLayer(m => m.setRadius(radioPuesto(m.options.suf)));
        }), 0);
    });
})();
