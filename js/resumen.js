// ==================== RESUMEN DEPARTAMENTAL (panel derecho) ====================
// Lo primero que ve el visitante: el resultado de Boyacá en la elección
// elegida, con % y cuántos municipios ganó cada opción. Se muestra en el
// mismo panel que el detalle de municipio; desde un municipio se vuelve con
// "← Boyacá".
//
// En corporaciones y alcaldías se agrupa por lista/partido (currentPartidoData).
// En elecciones de un solo cargo departamental o nacional (gobernación,
// presidencia, plebiscito, consultas) se agrupa por candidato u opción, que es
// como se lee ese resultado.

const RESUMEN_POR_CANDIDATO = new Set(['gobernador', 'presidencia_1v', 'presidencia_2v', 'plebiscito', 'consultas']);
const RESUMEN_MAX_FILAS = 12;

function calcularResumenDepartamento() {
    if (!currentPartidoData?.length) return null;

    // Votos a candidatos y listas por municipio (TOTAL_VOTOS se repite en cada
    // fila del municipio; no incluye el voto en blanco)
    const validosPorMun = new Map();
    currentPartidoData.forEach(r => {
        if (!validosPorMun.has(r['MUNNOMBRE'])) validosPorMun.set(r['MUNNOMBRE'], r['TOTAL_VOTOS'] || 0);
    });
    const totalValidos = [...validosPorMun.values()].reduce((s, v) => s + v, 0);

    const porCandidato = RESUMEN_POR_CANDIDATO.has(currentCorporacion) && currentCandidatoData?.length;
    const filas = porCandidato
        ? currentCandidatoData.map(r => ({ mun: r['MUNNOMBRE'], clave: r['CANNOMBRE'], partido: r['PARNOMBRE'], votos: r['VOTOS'] }))
        : currentPartidoData.map(r => ({ mun: r['MUNNOMBRE'], clave: r['PARNOMBRE'], partido: r['PARNOMBRE'], votos: r['VOTOS'] }));

    const grupos = new Map();   // clave -> { votos, partido, ganados }
    const porMun = new Map();   // mun -> Map(clave -> votos)
    filas.forEach(f => {
        if (!f.clave) return;
        const g = grupos.get(f.clave) || { votos: 0, partido: f.partido, ganados: 0 };
        g.votos += f.votos;
        grupos.set(f.clave, g);
        if (!porMun.has(f.mun)) porMun.set(f.mun, new Map());
        const m = porMun.get(f.mun);
        m.set(f.clave, (m.get(f.clave) || 0) + f.votos);
    });
    porMun.forEach(m => {
        let mejor = null, max = -1;
        m.forEach((v, k) => { if (v > max) { max = v; mejor = k; } });
        if (mejor && grupos.has(mejor)) grupos.get(mejor).ganados++;
    });

    const ordenados = [...grupos.entries()]
        .map(([clave, g]) => ({ clave, ...g }))
        .sort((a, b) => b.votos - a.votos);
    return { totalValidos, municipios: porMun.size, porCandidato: !!porCandidato, ordenados };
}

function mostrarResumenDepartamento({ abrir = false } = {}) {
    const div = document.getElementById('detalle-municipio');
    const r = calcularResumenDepartamento();
    if (!div || !r) return;
    ultimoElementoDetalle = { tipo: 'departamento', nombre: 'Boyacá' };
    const titulo = document.getElementById('obs-drawer-title');
    if (titulo) titulo.textContent = 'BOYACÁ';

    const etiqueta = (typeof LABELS_CORPORACION !== 'undefined' && LABELS_CORPORACION[currentCorporacion]) || currentCorporacion;
    const lider = r.ordenados[0];
    const segundo = r.ordenados[1];
    const ventaja = lider && segundo && r.totalValidos
        ? ((lider.votos - segundo.votos) / r.totalValidos * 100).toFixed(1) : null;

    let html = `<div class="dm-contexto">${etiqueta} · ${currentAnio}</div>
        <div class="dm-resumen">
          <div><span class="dm-num">${r.totalValidos.toLocaleString('es-CO')}</span><span class="dm-lbl">votos a candidatos y listas</span></div>
          <div><span class="dm-num">${r.municipios}</span><span class="dm-lbl">municipios</span></div>
          ${ventaja !== null ? `<div title="Diferencia entre el primero y el segundo, en puntos porcentuales"><span class="dm-num">${ventaja}</span><span class="dm-lbl">pts de ventaja</span></div>` : ''}
        </div>
        <div class="dm-encabezado"><span>${r.porCandidato ? 'Candidato u opción' : 'Lista o partido'}</span><span>Mun. ganados</span></div>
        <div class="dm-lista">`;

    r.ordenados.slice(0, RESUMEN_MAX_FILAS).forEach((g, i) => {
        const pct = r.totalValidos ? g.votos / r.totalValidos * 100 : 0;
        const clr = typeof colorPartido === 'function' ? colorPartido(g.partido) : '#9CA3AF';
        const sub = r.porCandidato && g.partido && g.partido !== g.clave
            ? (typeof abreviarPartido === 'function' ? abreviarPartido(g.partido) : g.partido) : '';
        html += `<div class="dm-fila${i === 0 ? ' dm-fila--primero' : ''}">
            <div class="pi-row">
              <span class="pi-dot" style="background:${clr}"></span>
              <span class="pi-nombre">${g.clave}</span>
              <span class="dm-votos">${g.votos.toLocaleString('es-CO')}</span>
              <span class="pi-pct">${pct.toFixed(1)}%</span>
              <span class="dm-ganados" title="Municipios donde quedó primero">${g.ganados || '–'}</span>
            </div>
            ${sub ? `<div class="dm-partido">${sub}</div>` : ''}
            <div class="pi-bar"><div class="pi-fill" style="width:${Math.min(pct, 100)}%;background:${clr}"></div></div>
          </div>`;
    });
    html += '</div>';
    if (r.ordenados.length > RESUMEN_MAX_FILAS) {
        html += `<p class="dm-nota">Y ${r.ordenados.length - RESUMEN_MAX_FILAS} más con menos votos.</p>`;
    }
    html += `<p class="dm-nota">Haz clic en un municipio del mapa para ver su detalle.</p>`;
    div.innerHTML = html;

    const datosGrafico = r.ordenados.slice(0, RESUMEN_MAX_FILAS).map(g => ({ nombre: g.clave, votos: g.votos, partido: g.partido }));
    if (typeof dibujarGrafico === 'function') dibujarGrafico(datosGrafico, 'Boyacá', r.porCandidato);
    if (abrir) abrirSidebar();
}

// Enlace "← Boyacá" encima del detalle de un municipio
function agregarVolverADepartamento() {
    const div = document.getElementById('detalle-municipio');
    if (!div || div.querySelector('.dm-volver')) return;
    const a = document.createElement('button');
    a.className = 'dm-volver';
    a.innerHTML = '<i class="fas fa-arrow-left"></i> Boyacá';
    a.addEventListener('click', () => {
        mostrarResumenDepartamento();
        if (typeof escribirEstadoURL === 'function') escribirEstadoURL();
    });
    div.prepend(a);
}

// Se envuelven las funciones globales al cargar el script (no en
// DOMContentLoaded): el init de ui.js llama a cargarDatos() en su propio
// DOMContentLoaded, que corre antes que cualquier listener registrado aquí.
(() => {
    // Después de cada carga de datos, si el panel no está mostrando un
    // municipio, refresca el resumen. En pantallas anchas el panel arranca
    // abierto; en móvil se deja cerrado para no tapar el mapa.
    if (typeof cargarDatos === 'function') {
        const original = cargarDatos;
        let primeraCarga = true;
        cargarDatos = async function (...args) {
            const gen = cargaDatosGeneracion + 1;
            const this_es_vieja = () => gen !== cargaDatosGeneracion;
            const r = await original.apply(this, args);
            if (this_es_vieja()) return r;
            const enMunicipio = ultimoElementoDetalle && ultimoElementoDetalle.tipo !== 'departamento';
            const pideMunicipio = /(^|[#&])mun=/.test(location.hash);
            if (!enMunicipio && !pideMunicipio) {
                mostrarResumenDepartamento({ abrir: primeraCarga && window.innerWidth >= 1100 });
            }
            primeraCarga = false;
            return r;
        };
    }
    if (typeof mostrarDetalleMunicipio === 'function') {
        const original = mostrarDetalleMunicipio;
        mostrarDetalleMunicipio = function (...args) {
            const r = original.apply(this, args);
            agregarVolverADepartamento();
            return r;
        };
    }
})();
