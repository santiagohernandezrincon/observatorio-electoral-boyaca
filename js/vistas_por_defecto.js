// ==================== VISTAS CON UN EJEMPLO AL ABRIR ====================
// Trayectoria y Comparar abrían vacías (un recuadro en blanco y un "elige y
// pulsa"). La primera vez que se abren, se cargan con un ejemplo que el
// usuario puede cambiar:
//   Comparar:    el par más reciente del cargo elegido (p. ej. Cámara 2022 → 2026)
//   Trayectoria: Cámara en Tunja, para el partido más votado en la última
//                elección (criterio neutral: el tamaño, no la preferencia)
(() => {
    const yaAbierta = new Set();

    function esperar(cond, timeout = 8000) {
        return new Promise(resolve => {
            const t0 = Date.now();
            (function loop() {
                if (cond() || Date.now() - t0 > timeout) return resolve();
                setTimeout(loop, 80);
            })();
        });
    }

    async function ejemploComparar() {
        if (typeof comparacionActual !== 'undefined' && comparacionActual) return;
        const aSel = document.getElementById('comparar-anio-a');
        if (!aSel?.options.length) return;
        aSel.value = aSel.options[aSel.options.length - 1].value;
        aSel.dispatchEvent(new Event('change'));
        document.getElementById('comparar-btn-actualizar')?.click();
    }

    async function ejemploTrayectoria() {
        if (typeof trajectoryMunicipioChart !== 'undefined' && trajectoryMunicipioChart) return;
        const cargo = document.getElementById('tray-cargo');
        const mun = document.getElementById('municipio-selector-trayectoria');
        const partido = document.getElementById('tray-partido');
        if (!cargo || !mun || !partido || cargo.value) return;
        cargo.value = 'camara';
        cargo.dispatchEvent(new Event('change'));
        await esperar(() => partido.options.length > 1 && !partido.options[0].textContent.includes('Cargando'));
        const tunja = [...mun.options].find(o => normalizarNombre(o.value || o.textContent) === 'TUNJA');
        if (tunja) mun.value = tunja.value;
        // Partido más votado en la Cámara más reciente
        const anio = Object.entries(DATOS_DISPONIBLES).filter(([, c]) => c.includes('camara')).map(([a]) => a).sort().pop();
        const filas = await cargarPartidosPorAnioCorp(anio, 'camara');
        const votos = {};
        filas.forEach(r => { votos[r['PARNOMBRE']] = (votos[r['PARNOMBRE']] || 0) + r['VOTOS']; });
        const mayor = Object.entries(votos).sort((a, b) => b[1] - a[1]).map(([p]) => p)
            .find(p => [...partido.options].some(o => o.value === p));
        if (!mayor || !mun.value) return;
        partido.value = mayor;
        document.getElementById('btn-actualizar-trayectoria')?.click();
    }

    document.addEventListener('click', e => {
        const btn = e.target.closest('.obs-view-btn');
        if (!btn) return;
        const vista = btn.dataset.view;
        if (yaAbierta.has(vista)) return;
        yaAbierta.add(vista);
        // Deja que la vista se muestre antes de dibujar (los gráficos miden su contenedor)
        setTimeout(() => {
            if (vista === 'comparar') ejemploComparar();
            if (vista === 'trayectoria') ejemploTrayectoria();
        }, 150);
    });
})();
