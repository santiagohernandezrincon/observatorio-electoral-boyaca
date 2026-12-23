// ==================== GRÁFICO MUNICIPIO / PARTIDO / CANDIDATO ====================
const OBS_CHARTJS_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
async function cargarChartJsSiNecesario() {
    await cargarScriptSiNecesario(OBS_CHARTJS_URL, () => typeof Chart !== 'undefined');
    // Ejes y tooltips con la misma convención numérica del resto del sitio
    if (typeof Chart !== 'undefined') Chart.defaults.locale = 'es-CO';
}

async function dibujarGrafico(datos, titulo, esCandidato) {
    if (!datos || datos.length === 0) return;
    await cargarChartJsSiNecesario();
    // Pequeño delay: deja que el browser haga reflow del panel antes de que
    // Chart.js mida el canvas. Sin esto el canvas queda 0×0 si el panel
    // acaba de hacerse visible.
    setTimeout(() => _renderGrafico(datos, titulo, esCandidato), 60);
}

function _renderGrafico(datos, titulo, esCandidato) {
    const canvasEl = document.getElementById('chart-municipio');
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (window.municipioChart) window.municipioChart.destroy();

    let datosMostrar = [...datos];
    if (graficoTipo === 'bar' && datosMostrar.length > 13) datosMostrar = datosMostrar.slice(0, 13);

    const labels  = datosMostrar.map(d => d.nombre);
    const valores  = datosMostrar.map(d => d.votos);
    const colores  = esCandidato
        ? datosMostrar.map(d => getColorCandidato(d.nombre))
        : datosMostrar.map(d => {
            const row = currentPartidoData.find(p => p['PARNOMBRE'] === d.partido);
            return row ? row.COLOR_BASE : '#3498db';
          });

    const titulo_completo = `Votación en ${titulo}${esCandidato ? ' (Candidatos)' : ' (Partidos)'}`;

    const darkTick = { color: 'rgba(255,255,255,0.55)', font: { size: 10 } };
    const darkGrid = { color: 'rgba(255,255,255,0.07)' };

    if (graficoTipo === 'bar') {
        window.municipioChart = new Chart(ctx, {
            type: 'bar',
            data: { labels, datasets: [{ data: valores, backgroundColor: colores, borderWidth: 0, borderRadius: 3 }] },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => ' ' + ctx.raw.toLocaleString('es-CO') + ' votos' } }
                },
                scales: {
                    x: { beginAtZero: true, ticks: { ...darkTick, callback: v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v }, grid: darkGrid },
                    y: { ticks: { ...darkTick, autoSkip: false, callback: function(val) {
                        const l = this.getLabelForValue(val);
                        return l && l.length > 22 ? l.substring(0,20)+'…' : l;
                    }}, grid: { display: false } }
                }
            }
        });
    } else {
        window.municipioChart = new Chart(ctx, {
            type: 'pie',
            data: { labels, datasets: [{ data: valores, backgroundColor: colores, borderWidth: 1, borderColor: 'rgba(0,0,0,0.3)' }] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { ...darkTick, boxWidth: 12, padding: 8 } }
                }
            }
        });
    }
}

// ==================== TRAYECTORIA DE PARTIDO EN EL TIEMPO ====================
async function actualizarTrayectoriaPartido() {
    await cargarChartJsSiNecesario();
    const municipio  = document.getElementById('municipio-selector-trayectoria').value;
    const cargo      = document.getElementById('tray-cargo').value;
    const partido    = document.getElementById('tray-partido').value;
    const showVotos  = document.getElementById('tray-show-votos').checked;
    const showPct    = document.getElementById('tray-show-pct').checked;

    // Mensaje inline en lugar de alert()
    const mostrarError = msg => {
        let el = document.getElementById('tray-error-msg');
        if (!el) {
            el = document.createElement('p');
            el.id = 'tray-error-msg';
            el.style.cssText = 'color:#c0392b;font-size:0.82rem;margin:0.4rem 0 0;';
            document.querySelector('.trajectory-controls')?.after(el);
        }
        el.textContent = msg;
        el.style.display = 'block';
    };
    const limpiarError = () => {
        const el = document.getElementById('tray-error-msg');
        if (el) el.style.display = 'none';
    };

    if (!municipio || !cargo || !partido) {
        mostrarError('Seleccione municipio, cargo y partido para continuar.');
        return;
    }
    if (!showVotos && !showPct && !document.getElementById('tray-show-depto')?.checked) {
        mostrarError('Active al menos una serie: Votos, % o % en Boyacá.');
        return;
    }
    limpiarError();

    // Estado de carga en el botón
    const btn = document.getElementById('btn-actualizar-trayectoria');
    const textoOriginal = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Cargando…'; }

    try {

    const anios = Object.entries(DATOS_DISPONIBLES)
        .filter(([, corps]) => corps.includes(cargo))
        .map(([a]) => a)
        .sort();

    const resultados = await Promise.all(anios.map(a => cargarPartidosPorAnioCorp(a, cargo)));

    const munNorm = normalizarNombre(municipio);
    const showDepto = document.getElementById('tray-show-depto')?.checked;
    // Un año en que el partido no compitió en Boyacá es un hueco (null), no
    // un cero; si compitió pero no tuvo votos en este municipio, sí es cero.
    const serie = anios.map((anio, i) => {
        const filas = resultados[i];
        const delPartido = filas.filter(r => r['PARNOMBRE'] === partido);
        const compitio = delPartido.some(r => r['VOTOS'] > 0);
        const fila = delPartido.find(r => normalizarNombre(r['MUNNOMBRE']) === munNorm);
        const totDepto = new Map();
        filas.forEach(r => totDepto.set(normalizarNombre(r['MUNNOMBRE']), r['TOTAL_VOTOS']));
        const total = [...totDepto.values()].reduce((s, v) => s + (v || 0), 0);
        const votosDepto = delPartido.reduce((s, r) => s + r['VOTOS'], 0);
        return {
            anio,
            votos: compitio ? (fila ? fila['VOTOS'] : 0) : null,
            pct: compitio ? (fila ? fila['PORCENTAJE'] : 0) : null,
            pctDepto: compitio && total ? votosDepto / total * 100 : null
        };
    });

    const ctx = document.getElementById('trajectory-municipio-chart').getContext('2d');
    if (trajectoryMunicipioChart) trajectoryMunicipioChart.destroy();

    const color = colorPartido(partido);
    const datasets = [];

    if (showVotos) {
        datasets.push({
            label: 'Votos',
            data: serie.map(s => s.votos),
            yAxisID: 'y-votos',
            borderColor: color,
            backgroundColor: color + '33',
            borderWidth: 2,
            tension: 0.3,
            fill: !showPct,
            pointRadius: 5,
            pointHoverRadius: 7
        });
    }
    if (showPct) {
        datasets.push({
            label: '% en el municipio',
            data: serie.map(s => s.pct == null ? null : parseFloat(s.pct.toFixed(2))),
            yAxisID: 'y-pct',
            borderColor: color,
            backgroundColor: color + '22',
            borderDash: showVotos ? [6, 4] : [],
            borderWidth: 2,
            tension: 0.3,
            fill: !showVotos,
            pointRadius: 5,
            pointHoverRadius: 7
        });
    }

    if (showDepto) {
        datasets.push({
            label: '% en Boyacá',
            data: serie.map(s => s.pctDepto == null ? null : parseFloat(s.pctDepto.toFixed(2))),
            yAxisID: 'y-pct',
            borderColor: 'rgba(255,255,255,0.55)',
            backgroundColor: 'rgba(255,255,255,0.1)',
            borderDash: [2, 3],
            borderWidth: 1.5,
            tension: 0.3,
            pointRadius: 3,
            pointHoverRadius: 5
        });
    }
    const usaPct = showPct || showDepto;
    const maxPct = Math.max(0, ...serie.flatMap(s => [showPct ? s.pct : null, showDepto ? s.pctDepto : null]).filter(v => v != null));
    const TXT = 'rgba(255,255,255,0.65)', GRID = 'rgba(255,255,255,0.08)';
    const scales = {
        x: { title: { display: true, text: 'Año electoral', color: TXT }, ticks: { color: TXT }, grid: { color: GRID } }
    };
    if (showVotos) {
        scales['y-votos'] = {
            type: 'linear', position: 'left', beginAtZero: true,
            title: { display: true, text: 'Votos', color: TXT },
            ticks: { callback: v => v.toLocaleString('es-CO'), color: TXT },
            grid: { color: GRID }
        };
    }
    if (usaPct) {
        scales['y-pct'] = {
            type: 'linear',
            position: showVotos ? 'right' : 'left',
            beginAtZero: true,
            max: Math.min(100, Math.max(10, Math.ceil(maxPct * 1.15 / 5) * 5)),
            title: { display: true, text: '% de votos a candidatos y listas', color: TXT },
            ticks: { callback: v => fmtNum(v, Number.isInteger(v) ? 0 : 1) + '%', color: TXT },
            grid: { drawOnChartArea: !showVotos, color: GRID }
        };
    }

    trajectoryMunicipioChart = new Chart(ctx, {
        type: 'line',
        data: { labels: serie.map(s => s.anio), datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            spanGaps: false,
            plugins: {
                title: {
                    display: true,
                    color: '#fff',
                    font: { size: 14, weight: '600' },
                    text: `${partido} · ${LABELS_CORPORACION[cargo] || cargo} · ${municipio}`
                },
                legend: { labels: { color: TXT } },
                tooltip: {
                    callbacks: {
                        label: ctx => ctx.raw == null ? `${ctx.dataset.label}: no se presentó`
                            : ctx.dataset.yAxisID === 'y-votos'
                            ? `Votos: ${ctx.raw.toLocaleString('es-CO')}`
                            : `${ctx.dataset.label}: ${fmtPct(ctx.raw)}`
                    }
                }
            },
            scales
        }
    });
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = textoOriginal; }
    }
}

// ==================== GRÁFICO TRAYECTORIA MUNICIPAL (CANDIDATOS) ====================
async function actualizarGraficoComparativoMunicipio() {
    await cargarChartJsSiNecesario();
    const municipio = document.getElementById('municipio-selector-trayectoria').value;
    if (!municipio) { alert('Seleccione un municipio'); return; }

    const comparaciones = [];
    document.querySelectorAll('.comparacion-item').forEach(item => {
        const anio       = item.querySelector('.comparacion-anio').value;
        const corporacion= item.querySelector('.comparacion-corporacion').value;
        const candidato  = item.querySelector('.comparacion-candidato').value;
        if (anio && corporacion && candidato) comparaciones.push({ anio, corporacion, candidato });
    });
    if (!comparaciones.length) { alert('Agregue al menos una comparación'); return; }

    const labels          = [];
    const datosMunicipio  = [];
    const datosDepartamento = [];

    for (const comp of comparaciones) {
        const votosMun = await obtenerVotosCandidatoMunicipio(comp.anio, comp.corporacion, comp.candidato, municipio);
        const votosDep = await obtenerVotosCandidatoDepartamento(comp.anio, comp.corporacion, comp.candidato);
        labels.push(`${comp.candidato} (${comp.anio} - ${comp.corporacion})`);
        datosMunicipio.push(votosMun);
        datosDepartamento.push(votosDep);
    }

    const ctx = document.getElementById('trajectory-municipio-chart').getContext('2d');
    if (trajectoryMunicipioChart) trajectoryMunicipioChart.destroy();

    trajectoryMunicipioChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: `Votos en ${municipio}`,
                data: datosMunicipio,
                backgroundColor: '#3498db',
                borderColor: '#2980b9',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: { beginAtZero: true, title: { display: true, text: 'Número de votos' } },
                x: { ticks: { autoSkip: false, maxRotation: 45 } }
            },
            plugins: {
                tooltip: { callbacks: { label: ctx => `${ctx.raw.toLocaleString('es-CO')} votos` } },
                title: { display: true, text: `Evolución de candidatos en ${municipio}` }
            }
        }
    });

    let html = '<div style="margin-top:15px;font-size:12px;border-top:1px solid #ccc;padding-top:10px;"><strong>Votación departamental:</strong><br>';
    labels.forEach((l, i) => { html += `${l}: ${datosDepartamento[i].toLocaleString('es-CO')} votos<br>`; });
    html += '</div>';

    let container = document.getElementById('departamento-texto');
    if (!container) {
        container = document.createElement('div');
        container.id = 'departamento-texto';
        document.querySelector('.trajectory-municipio-container').appendChild(container);
    }
    container.innerHTML = html;
}
