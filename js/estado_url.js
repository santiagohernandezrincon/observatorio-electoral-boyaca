// ==================== ESTADO EN LA URL ====================
// Guarda en el hash lo que el usuario está mirando en Vista Mapa (vista, año,
// cargo, modo de color, escala, color de puestos y municipio o puesto abierto) para que cualquier vista
// se pueda compartir con un enlace, p. ej.:
//   #anio=2023&cargo=alcalde&modo=lista_ganadora&mun=DUITAMA
// Solo se escriben los valores distintos del estado inicial. Las
// sub-selecciones de algunos modos (qué partido en "Partido", qué candidatos
// en "Cabeza a cabeza") no se guardan todavía.
//
// La app maneja su estado con pills que disparan los <select> heredados, así
// que restaurar = hacer click en las mismas pills, en orden, esperando a que
// cada carga de datos termine.

const ESTADO_INICIAL = { vista: 'mapa', anio: '2026', cargo: 'camara', modo: 'ganadores', escala: 'municipio', color: 'ganador' };
let restaurandoEstado = false;

function leerEstadoActual() {
    const vista = document.querySelector('.obs-view-btn--active')?.dataset.view || 'mapa';
    const modo = document.querySelector('.obs-pill-modo.active')?.dataset.modo || ESTADO_INICIAL.modo;
    const escala = document.querySelector('.obs-pill-escala.active[data-escala]')?.dataset.escala || ESTADO_INICIAL.escala;
    const drawerAbierto = document.getElementById('obs-drawer')?.classList.contains('obs-drawer--open');
    const mun = drawerAbierto && ultimoElementoDetalle?.tipo === 'municipio' ? ultimoElementoDetalle.nombre : '';
    const puesto = drawerAbierto && ultimoElementoDetalle?.tipo === 'puesto_v2' ? ultimoElementoDetalle.cod : '';
    const color = escala === 'puestos' && typeof puestosModoColor !== 'undefined' ? puestosModoColor : '';
    const partido = (color === 'partido' || color === 'cambio') ? puestosPartido : '';
    const arr = vista === 'arraigo' && typeof arrEstadoURL === 'function' ? arrEstadoURL() : '';
    const lc = typeof incluirListasCerradas !== 'undefined' && !incluirListasCerradas ? '0' : '';
    return { vista, anio: String(currentAnio), cargo: currentCorporacion, modo, escala, color, partido, mun, puesto, arr, lc };
}

function escribirEstadoURL() {
    if (restaurandoEstado) return;
    const estado = leerEstadoActual();
    const params = new URLSearchParams();
    Object.entries(estado).forEach(([k, v]) => {
        if (v && v !== ESTADO_INICIAL[k]) params.set(k, v);
    });
    const hash = params.toString();
    const url = location.pathname + location.search + (hash ? '#' + hash : '');
    history.replaceState(null, '', url);
}

function esperar(cond, timeout = 8000) {
    return new Promise(resolve => {
        const t0 = Date.now();
        (function loop() {
            if (cond() || Date.now() - t0 > timeout) return resolve();
            setTimeout(loop, 60);
        })();
    });
}

// Espera a que terminen las cargas de datos en curso (cargarDatos puede
// encadenar una segunda carga mientras corre la primera).
async function esperarCargas() {
    let p;
    do {
        p = cargaDatosActual;
        await p;
        await new Promise(r => setTimeout(r, 50));
    } while (p !== cargaDatosActual);
}

async function restaurarEstadoURL() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (![...params.keys()].length) return;
    restaurandoEstado = true;
    try {
        await esperar(() => currentPartidoData && currentLayerSimple);
        await esperarCargas();
        const anio = params.get('anio');
        if (anio && anio !== String(currentAnio) && DATOS_DISPONIBLES[anio]) {
            const btn = [...document.querySelectorAll('.obs-pill-year')].find(b => b.textContent.trim() === anio);
            if (btn) btn.click(); // sin esperar: si viene cargo, la carga del año se abandona
        }
        const cargo = params.get('cargo');
        if (cargo && cargo !== currentCorporacion && (DATOS_DISPONIBLES[currentAnio] || []).includes(cargo)) {
            const etiqueta = (typeof LABELS_CORPORACION !== 'undefined' && LABELS_CORPORACION[cargo]) || cargo;
            const btn = [...document.querySelectorAll('#pills-corp .obs-pill')].find(b => b.textContent.trim() === etiqueta);
            if (btn) btn.click();
        }
        await esperarCargas();
        await new Promise(r => setTimeout(r, 120)); // deja que el mapa redibuje
        if (params.get('lc') === '0' && typeof incluirListasCerradas !== 'undefined') {
            incluirListasCerradas = false;
            aplicarFiltroListasCerradas();
        }
        const modo = params.get('modo');
        if (modo) document.querySelector(`.obs-pill-modo[data-modo="${CSS.escape(modo)}"]`)?.click();
        const color = params.get('color');
        if (color && typeof puestosModoColor !== 'undefined') puestosModoColor = color;
        const partido = params.get('partido');
        if (partido && typeof puestosPartido !== 'undefined') puestosPartido = partido;
        const escala = params.get('escala');
        if (escala) document.querySelector(`.obs-pill-escala[data-escala="${CSS.escape(escala)}"]`)?.click();
        const vista = params.get('vista');
        if (params.get('arr') && typeof arrAplicarEstadoURL === 'function') arrAplicarEstadoURL(params.get('arr'));
        if (vista) document.querySelector(`.obs-view-btn[data-view="${CSS.escape(vista)}"]`)?.click();
        const puesto = params.get('puesto');
        if (puesto && escala === 'puestos' && typeof abrirPuestoPorCodigo === 'function') {
            await abrirPuestoPorCodigo(puesto);
        }
        const mun = params.get('mun');
        if (mun && (!vista || vista === 'mapa')) {
            await new Promise(r => setTimeout(r, 250));
            abrirMunicipioPorNombre(mun);
        }
    } catch (e) {
        console.warn('No se pudo restaurar el estado de la URL:', e);
    } finally {
        restaurandoEstado = false;
        escribirEstadoURL(); // normaliza el hash (quita valores inválidos)
    }
}

function abrirMunicipioPorNombre(nombre) {
    const objetivo = normalizarNombre(nombre);
    let capa = null;
    mapSimple.eachLayer(l => {
        if (!capa && l.feature?.properties?.MPIO_CNMBR && normalizarNombre(l.feature.properties.MPIO_CNMBR) === objetivo) capa = l;
    });
    if (capa) capa.fire('click', { latlng: capa.getBounds().getCenter() });
}

async function copiarEnlace(btn) {
    escribirEstadoURL();
    const label = btn.querySelector('span');
    try {
        await navigator.clipboard.writeText(location.href);
        if (label) label.textContent = 'Copiado';
    } catch {
        // Sin permiso de portapapeles: deja el enlace a mano.
        window.prompt('Copia este enlace:', location.href);
    }
    setTimeout(() => { if (label) label.textContent = 'Compartir'; }, 1600);
}

document.addEventListener('DOMContentLoaded', () => {
    // Envuelve las funciones globales que abren/cierran el panel de municipio
    // para registrar el cambio en la URL.
    if (typeof mostrarDetalleMunicipio === 'function') {
        const original = mostrarDetalleMunicipio;
        mostrarDetalleMunicipio = function (...args) {
            const r = original.apply(this, args);
            setTimeout(escribirEstadoURL, 0);
            return r;
        };
    }
    if (typeof cerrarDrawer === 'function') {
        const original = cerrarDrawer;
        cerrarDrawer = function (...args) {
            const r = original.apply(this, args);
            setTimeout(escribirEstadoURL, 0);
            return r;
        };
        // El botón de cerrar ya tiene enlazada la función original.
        document.getElementById('obs-drawer-close')?.addEventListener('click', () => setTimeout(escribirEstadoURL, 0));
    }
    // Cualquier click en un control de estado actualiza la URL.
    document.addEventListener('click', e => {
        if (e.target.closest('.obs-pill, .obs-pill-modo, .obs-pill-escala, .obs-view-btn')) {
            setTimeout(escribirEstadoURL, 0);
        }
    });
    document.getElementById('incluir-listas-cerradas')?.addEventListener('change', () => setTimeout(escribirEstadoURL, 0));
    document.getElementById('obs-compartir')?.addEventListener('click', e => copiarEnlace(e.currentTarget));
    restaurarEstadoURL();
});
