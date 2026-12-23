// ==================== CONFIGURACIÓN DE RUTAS Y ARCHIVOS ====================
const basePath = 'data/';
const geojsonPath = 'geojson/boyaca_municipios_simple.geojson';

const archivosPorAnio = (() => {
    const result = {};
    Object.entries(DATOS_DISPONIBLES).forEach(([anio, corps]) => {
        result[anio] = {};
        corps.forEach(corp => {
            result[anio][corp] = {
                partido:   `votos_partido_municipio_${anio}_${corp}.csv`,
                candidato: `votos_candidato_municipio_${anio}_${corp}.csv`
            };
        });
    });
    return result;
})();

// ==================== COLORES DE PARTIDOS ====================
const palabrasClave = {
    'PARTIDO ALIANZA VERDE': ['VERDE', 'ALIANZA VERDE', 'ALIANZA POR COLOMBIA', 'BOYACÁ GRANDE', 'BOYACA GRANDE', 'GRAN ALIANZA POR BOYACA', 'HECHOS Y NO PALABRAS', 'ALIANZA PARA EL DESARROLLO', 'GENERACION DE OPORTUNIDADES', 'MARIPI, UN COMPROMISO DE CORAZON', 'UNIDOS MIRAFLORES PROGRESA MAS', 'UNIDOS POR NUESTRA TIERRA', 'EN PAIPA SOLO FALTA SUMERCE', 'CONSTRUYENDO EL PAYA QUE TODOS QUEREMOS', 'UNIDOS POR EL DESARROLLO DE PESCA', 'UNIDOS CONSTRUIMOS DESARROLLO SOCIAL', 'SEGUIMOS COMPROMETIDOS CON SAMACA', 'SEMBRANDO FUTURO POR SAN PABLO DE BORBUR', 'COALICION POR UN MEJOR MAÑANA', 'POR EL RENACER DE TOGUI, JUNTOS PODEMOS MAS', 'UNIDOS POR EL DESARROLLO DE BOAVITA', 'JUNTOS POR EL FUTURO DE BOYACA', 'TODOS POR BRICEÑO', 'PARTIDO VERDE Y PARTIDO DE LA U', 'CHIVATA, MANOS A LA OBRA', 'POR EL BIENESTAR, LA SALUD Y EL CAMPO', 'COALICIÓN GOBIERNO EN EQUIPO PARA SEGUIR PROGRESANDO', 'COMPROMISO POR GUATEQUE', 'ES CON HECHOS, NO CON PALABRAS', 'COMPROMISO Y GESTIÓN JENESANO NUESTRA MISIÓN', 'UNIDOS SOMOS MAS', 'UNIDOS SOMOS EL EQUIPO DEL CAMBIO', 'CONSTRUYENDO CON AMOR', 'JUNTOS SI PODEMOS', 'RAQUIRA DIGNA', 'TODOS MARCHANDO POR UN CAMBIO', 'PA SERVIRLE A SUMERCE', 'LIDERAZGO Y GESTION, GARANTIA DE BUEN GOBIERNO', 'TRABAJEMOS UNIDOS POR SORACA', 'TRABAJAMOS POR SUTATENZA', 'UNIDOS POR UN TIBANA DE OPORTUNIDADES', 'TOCA POR BUEN CAMINO', 'TEJIENDO DESARROLLO', 'CONSTRUYAMOS UNA NUEVA HISTORIA', 'JUNTOS POR UMBITA', 'HAY CAMPO PARA TODOS', 'CONSULTA DE LAS SOLUCIONES: SALUD, SEGURIDAD Y EDUCACIÓN', 'CLAUDIA NAYIBE LOPEZ HERNANDEZ', 'FIRAVITOBA NOS UNE', 'OICATA CRECE EN BUENAS MANOS', 'SABOYA CRECE CON EL CAMPO', 'GAMEZA UN PUEBLO QUE NOS UNE'],
    'PARTIDO LIBERAL COLOMBIANO': ['LIBERAL', 'LIBERAL COLOMBIANO', 'RESULTADOS POR BOYACÁ', 'RESULTADOS PARA BOYACA', 'PARA SERVIRLE A USTED', 'UNIDOS POR EL PROGRESO DE CALDAS', 'JENESANO UN PROPOSITO DE TODOS', 'CONSTRUYENDO PROGRESO PARA MOTAVITA', 'NOBSA UNIDA', 'UNA NUEVA ESPERANZA PARA UN MUNICIPIO PROSPERO', 'SABOYA SOMOS TODOS', 'PROPUESTAS CLARAS PARA EL CAMBIO', 'EXPERIENCIA Y CAMBIO PARA VOLVER AL PROGRESO', 'UNIDOS DE VERDAD', 'TOTA POR UN FUTURO PROACTIVO', 'ZETAQUIRA SIGUE ADELANTE', 'COALICION LIBERAL', 'CHITARAQUE AUTORIDAD Y COMPROMISO ¡CON USTED!', 'CUITIVA NUESTRO COMPROMISO', 'COALICIÓN CONSTRUYAMOS OPORTUNIDADES PARA TODOS', 'COALICION ES EL MOMENTO DE UNIRNOS POR MONIQUIRA', 'OICATA MERECE MAS', 'PAIPA NOS MUEVE', 'LA FUERZA DEL FUTURO', 'POR QUE SAMACÁ MERECE MAS', 'JUNTOS LABRANDO FUTURO POR SAN JOSE DE PARE', 'UN GOBIERNO PARA TODOS', 'COALICIÓN EL MOMENTO ES AHORA', 'COALICION CONSTRUYENDO FUTURO', 'TIPACOQUE CONSTRUYE PROGRESO', 'POR UN TOGUI PRODUCTIVO Y SOSTENIBLE', 'TUTA SIGUE ADELANTE', 'COALICION AMOR POR VILLA DE LEYVA', 'PAZ DE RIO AVANZA', 'POR AMOR A TIBANA', 'SABEMOS HACERLO BIEN POR SAN JOSE DE PARE'],
    'PARTIDO CONSERVADOR COLOMBIANO': ['CONSERVADOR', 'DE CORAZON POR CHIVOR', 'CON EL DESARROLLO GANAMOS TODOS', 'SAN PABLO DE BORBUR SIEMPRE CONTIGO', 'PCC - LIBERAL - SIACHOQUE', 'TODA UNA VIDA AL SERVICIO DE SU GENTE Y DE SUSACÓN', 'GESTION Y COMPROMISO SOCIAL, CON ALMA TOPAGUENSE', '+PARTICIPACIÓN + COMUNIDAD + HECHOS', 'COALICION LCC', 'TODOS UNIDOS POR NUEVO COLON', 'CUENTE CONMIGO'],
    // Casos puntuales confirmados por Santiago (spot-check sesión julio 2026) --
    // buckets propios en vez de sumarlos a CR-NUEVO LIBERALISMO (ese bucket
    // mezcla Creemos y Nuevo Liberalismo, dos partidos distintos).
    'Movimiento Ciudadano': ['GUAYATA SOMOS TODOS', 'SUTAMARCHAN SOMOS TODOS', 'PRESENTES POR UN FUTURO SEGURO'],
    'Nuevo Liberalismo': ['CÓMBITA RENACE'],
    'CENTRO DEMOCRÁTICO': ['CENTRO DEMOCRÁTICO', 'CENTRO DEMOCRATICO', 'PARTIDO CENTRO DEMOCRATICO', 'JUNTOS ES EL MOMENTO', 'JUNTOS #ESMOMENTO', 'UNIDOS POR GUICAN', 'UNIDOS POR SAN JOSE PARE', 'UNIDOS SOMOS MAS', 'UNIDOS POR SIACHOQUE', 'SOATA JUNTOS POR UN MEJOR FUTURO', 'TRASFORMACION SOCIAL OPORTUNIDAD PARA TODOS', 'TENZA UNIDA PROGRESO DE TODOS', 'NUESTRO PROYECTO ES IZA', 'UNIDOS POR SATIVASUR', 'LA GRAN CONSULTA POR COLOMBIA', 'PALOMA SUSANA VALENCIA LASERNA', 'CON EL ALMA POR CHITARAQUE', 'SUMATE POR IZA COMPROMISO DE TODOS', 'LA UVITA SE PROYECTA'],
    'PARTIDO DE LA U': ['DE LA U', 'PARTIDO DE LA U', 'PARTIDO DE LA UNIÓN POR LA GENTE', 'EN EQUIPO HACEMOS MAS', 'SANABRIA ES MAS GESTION', 'UNIDOS POR UN MEJOR FUTURO PARA PAEZ', 'FRENTE POR LA VIDA', 'ROY LEONARDO BARRERAS MONTEALEGRE', 'TIPACOQUE AVANZA', 'ALCALDIA DE PAEZ', 'ALCALDIA DE RONDON', 'ALIANZA POR MIRAFLORES', 'COALICION POLITICA Y PROGRAMATICA'],
    'PACTO HISTÓRICO': ['PACTO HISTÓRICO', 'PACTO HISTÓRICO SENADO', 'PACTO HISTÓRICO COLOMBIA PUEDE', 'PACTO HISTORICO', 'BOYACÁ POTENCIA DE VIDA', 'BOYACA POTENCIA DE VIDA', 'MOVIMIENTO POLÍTICO COLOMBIA HUMANA', 'COLOMBIA HUMANA'],
    'PARTIDO CAMBIO RADICAL': ['CAMBIO RADICAL', 'COALICIÓN CAMBIO RADICAL - ALMA', 'GOBIERNO DE RESULTADOS', 'SI ES POSIBLE', 'PARA SERVIRLE SUMERCE', 'AL SERVICIO DE LA GENTE', 'PUERTO BOYACA PRIMERO', 'FIRMEZA LEALTAD Y COMPROMISO', 'EL PROGRESO DE SUTAMARCHAN DEBE CONTINUAR', 'TUTA COMPROMISO DE TODOS', 'POR LA DIGNIDAD DE ARCABUCO', 'SOMOS ESPERANZA', 'YO SOY MARIPENSE', 'NOBSA A OTRO NIVEL', 'QUIPAMA LA FUERZA QUE NOS UNE', 'SOMOS MAS', 'GUATEQUE RAZONES PARA CONFIAR'],
    'MOVIMIENTO SALVACIÓN NACIONAL': ['SALVACIÓN NACIONAL'],
    'CR-NUEVO LIBERALISMO': ['NUEVO LIBERALISMO', 'CREEMOS', 'PARTIDO POLÍTICO CREEMOS'],
    'ALMA - OXÍGENO': ['ALMA', 'OXÍGENO', 'PARTIDO POLÍTICO OXÍGENO', 'QUEREMOS EL CAMBIO CHIQUINQUIRA', 'RENOVACION SOATENSE'],
    'PARTIDO ECOLOGISTA COLOMBIANO': ['ECOLOGISTA'],
    'PARTIDO DEMÓCRATA COLOMBIANO': ['DEMÓCRATA'],
    'PARTIDO INDÍGENA COLOMBIANO P.I.C': ['INDÍGENA', 'INDIGENA', 'ASOCIACIÓN NACIONAL INDÍGENA', 'ASOCIACIÓN DE CABILDOS INDÍGENAS', 'CABILDO INDÍGENA', 'MOVIMIENTO ALTERNATIVO INDÍGENA'],
    'TRIETNICO GOBERNATIVO TRIGO': ['TRIGO', 'TRIETNICO'],
    'MOVIMIENTO SI': ['MOVIMIENTO SI'],
    'AHORA COLOMBIA': ['AHORA COLOMBIA'],
    'FRENTE AMPLIO UNITARIO': ['FRENTE AMPLIO UNITARIO'],
    'COLOMBIA SEGURA Y PRÓSPERA': ['COLOMBIA SEGURA Y PRÓSPERA'],
    'LA LISTA DE OVIEDO - CON TODA POR COLOMBIA': ['OVIEDO', 'CON TODA POR COLOMBIA', 'JUAN DANIEL OVIEDO ARANGO '],
    'PATRIOTAS': ['PATRIOTAS'],
    'NO MAS': ['NO MAS'],
    'NUEVA FUERZA DEMOCRÁTICA': ['NUEVA FUERZA DEMOCRÁTICA'],
    'BOYACÁ SOMOS TODOS': ['BOYACÁ SOMOS TODOS', 'BOYACA SOMOS TODOS'],
    'MOVIMIENTO ALTERNATIVO INDIGENA Y SOCIAL MAIS': ['MAIS', 'GARAGOA SOMOS TODOS', 'DE CORAZÓN POR VENTAQUEMADA'],
    'PARTIDO COLOMBIA RENACIENTE': ['RENACIENTE'],
    'DIGNIDAD & COMPROMISO': ['DIGNIDAD & COMPROMISO', 'HONESTIDAD, GESTION Y EXPERIENCIA POR TURMEQUE'],
    'ASI': ['ASI', 'PARTIDO ALIANZA SOCIAL INDEPENDIENTE', 'COALICION ALCALDIA DE COPER', 'UINDOS POR UNA VICTORIA PROSPERA Y SOLIDARIA', 'UNIDOS POR PESCA', 'POR EL RENACER DE UN PUEBLO UNIDO', 'UNIDOS POR TINJACA', 'UNIDOS POR OICATA'],
    'POLO': ['POLO', 'POLO DEMOCRATICO ALTERNATIVO'],
    // Eslóganes hiperlocales resueltos con criterio de Santiago (sesión julio 2026):
    // movimientos propios, no coaliciones de un partido mayor.
    'Renovación Ciudadana': ['RENOVACIÓN CIUDADANA'],
    'Podemos': ['PODEMOS'],
    // Coaliciones presidenciales 2026 sin equivalente en años/cargos previos.
    'Defensores de la Patria': ['DEFENSORES DE LA PATRIA'],
    'Con Claudia Imparables': ['CON CLAUDIA IMPARABLES'],
    'Romper el Sistema': ['ROMPER EL SISTEMA'],
    'Coalición F.A.M.I.L.I.A': ['COALICIÓN F.A.M.I.L.I.A'],
    'Partido Político La Fuerza': ['PARTIDO POLÍTICO LA FUERZA'],
    'Sondra Macollins': ['SONDRA MACOLLINS, LA ABOGADA DE HIERRO', 'SONDRA MACOLLINS']
};

// ==================== COLORES PARA CANDIDATOS ====================
function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) {
        h = s = 0;
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

// 16 combinaciones (4 rotaciones de matiz × 4 bandas de luminosidad),
// perceptualmente distintas entre sí -- reemplaza la variación de solo
// luminosidad (ver historial abajo), que con partidos de muchos
// candidatos en un mismo municipio (ej. 17 en Concejo Tunja 2023,
// Alianza Verde) producía colores idénticos o casi idénticos entre
// personas distintas. ±42° se queda lejos del matiz de cualquier otro
// partido (el más cercano a Alianza Verde, Partido de la U, está a 90°
// de distancia), así que el candidato sigue leyéndose como "de este
// partido", no se confunde con otro. Propuesta revisada y aprobada por
// Santiago (ver docs/PENDIENTES.md) con los 17 candidatos reales de ese caso.
const VARIACION_CANDIDATO_HUE = [-42, -14, 14, 42];
const VARIACION_CANDIDATO_LUM = [-22, -7, 8, 23];
const VARIACION_CANDIDATO_PASOS = VARIACION_CANDIDATO_HUE.flatMap(
    dh => VARIACION_CANDIDATO_LUM.map(dl => ({ dh, dl }))
); // 16 pasos

function variarColorBase(colorBase, index) {
    let hsl = colorBase;
    if (colorBase.startsWith('#')) {
        const r = parseInt(colorBase.slice(1,3), 16);
        const g = parseInt(colorBase.slice(3,5), 16);
        const b = parseInt(colorBase.slice(5,7), 16);
        const [h, s, l] = rgbToHsl(r, g, b);
        hsl = `hsl(${h}, ${s}%, ${l}%)`;
    }
    const match = hsl.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
    if (!match) return colorBase;
    let h = parseInt(match[1]);
    let s = parseInt(match[2]);
    let l = parseInt(match[3]);
    const paso = VARIACION_CANDIDATO_PASOS[Math.abs(index) % VARIACION_CANDIDATO_PASOS.length];
    h = (h + paso.dh + 360) % 360;
    l = Math.min(82, Math.max(20, l + paso.dl));
    // Compensa la percepción: los tonos más oscuros se ven más saturados
    // de lo que son, los más claros se ven más lavados -- ajustar la
    // saturación en dirección opuesta a la luminosidad mantiene el
    // "peso" visual parejo entre las 4 bandas.
    s = Math.min(95, Math.max(35, s + (paso.dl < 0 ? 12 : paso.dl > 10 ? -8 : 0)));
    return `hsl(${h}, ${s}%, ${l}%)`;
}

function getColorCandidato(nombreCandidato) {
    const nombreUpper = nombreCandidato.toUpperCase().trim();
    const verdesEspeciales = {
        'JAIME RAUL SALAMANCA TORRES': '#1e8449',
        'JULIAN DAVID GARCIA RUBIO': '#196f3d',
        'LUIS CARLOS OCHOA PASACHOA': '#145a32'
    };
    if (verdesEspeciales[nombreUpper]) return verdesEspeciales[nombreUpper];
    if (coloresCandidatos[nombreUpper]) return coloresCandidatos[nombreUpper];
    let partido = candidatoPartidoMap.get(nombreUpper);
    if (!partido && currentCandidatoData) {
        const row = currentCandidatoData.find(r => r['CANNOMBRE'].toUpperCase().trim() === nombreUpper);
        if (row) { partido = row['PARNOMBRE']; candidatoPartidoMap.set(nombreUpper, partido); }
    }
    if (!partido) {
        let hash = 0;
        for (let i = 0; i < nombreUpper.length; i++) { hash = ((hash << 5) - hash) + nombreUpper.charCodeAt(i); hash |= 0; }
        const color = `hsl(${Math.abs(hash % 60) + (hash % 2 === 0 ? 0 : 300)}, ${70 + (hash % 30)}%, ${55 + (hash % 20)}%)`;
        coloresCandidatos[nombreUpper] = color;
        return color;
    }
    const colorBase = colorPartido(partido);
    let hash = 0;
    for (let i = 0; i < nombreUpper.length; i++) { hash = ((hash << 5) - hash) + nombreUpper.charCodeAt(i); hash |= 0; }
    const colorFinal = variarColorBase(colorBase, hash);
    coloresCandidatos[nombreUpper] = colorFinal;
    return colorFinal;
}

// ==================== NORMALIZACIÓN ====================
function normalizarNombre(nombre) {
    if (!nombre) return '';
    let limpio = nombre.toUpperCase().trim();
    limpio = limpio.normalize('NFD').replace(/[̀-ͯ]/g, '');
    limpio = limpio.replace(/\([^)]*\)/g, '');
    limpio = limpio.replace(/\s+/g, ' ').trim();
    const mapeo = {
        'GUICAN': 'GUICAN DE LA SIERRA',
        'VILLA DE LEYVA': 'VILLA DE LEYVA',
        'VILLA DE LEIVA': 'VILLA DE LEYVA',
        'AQUITANIA PUEBLOVIEJO': 'AQUITANIA',
        'AQUITANIA': 'AQUITANIA',
        'PAZ DE RIO': 'PAZ DE RIO',
        'PAZ DE RÍO': 'PAZ DE RIO',
        'BRICEÑO': 'BRICEÑO',
        'BRICENO': 'BRICEÑO',
        'GACHANTIVA': 'GACHANTIVA'
    };
    return mapeo[limpio] || limpio;
}

function obtenerProvinciaDeMunicipio(municipio) {
    if (!provinciasData) return null;
    const munNormalizado = normalizarNombre(municipio);
    for (const [provincia, municipios] of Object.entries(provinciasData)) {
        if (municipios.some(m => normalizarNombre(m) === munNormalizado)) return provincia;
    }
    return null;
}

function agregarDatosPorProvinciaPartidos(datosPorMunicipio) {
    const datosPorProvincia = {};
    for (const [municipio, filas] of Object.entries(datosPorMunicipio)) {
        const provincia = obtenerProvinciaDeMunicipio(municipio);
        if (!provincia) continue;
        if (!datosPorProvincia[provincia]) datosPorProvincia[provincia] = [];
        filas.forEach(row => {
            const existente = datosPorProvincia[provincia].find(r => r['PARNOMBRE'] === row['PARNOMBRE']);
            if (existente) { existente['VOTOS'] += row['VOTOS']; } else { datosPorProvincia[provincia].push({ ...row }); }
        });
    }
    for (const [, filas] of Object.entries(datosPorProvincia)) {
        const total = filas.reduce((sum, f) => sum + f['VOTOS'], 0);
        filas.forEach(f => { f['TOTAL_VOTOS'] = total; f['PORCENTAJE'] = (f['VOTOS'] / total) * 100; });
    }
    return datosPorProvincia;
}

function agregarDatosPorProvinciaCandidatos(datosPorMunicipio) {
    const datosPorProvincia = {};
    for (const [municipio, filas] of Object.entries(datosPorMunicipio)) {
        const provincia = obtenerProvinciaDeMunicipio(municipio);
        if (!provincia) continue;
        if (!datosPorProvincia[provincia]) datosPorProvincia[provincia] = [];
        filas.forEach(row => {
            const existente = datosPorProvincia[provincia].find(r => r['CANNOMBRE'] === row['CANNOMBRE']);
            if (existente) { existente['VOTOS'] += row['VOTOS']; } else { datosPorProvincia[provincia].push({ ...row }); }
        });
    }
    return datosPorProvincia;
}

function obtenerDatosProvincia(provincia) {
    if (!currentPartidoData || !currentCandidatoData) return null;
    const municipiosProv = provinciasData[provincia];
    if (!municipiosProv) return null;
    const partidosProv = [];
    const candidatosProv = [];
    municipiosProv.forEach(mun => {
        const munNorm = normalizarNombre(mun);
        currentPartidoData.filter(row => normalizarNombre(row['MUNNOMBRE']) === munNorm).forEach(row => {
            const existente = partidosProv.find(p => p['PARNOMBRE'] === row['PARNOMBRE']);
            if (existente) { existente['VOTOS'] += row['VOTOS']; } else { partidosProv.push({ ...row }); }
        });
        currentCandidatoData.filter(row => normalizarNombre(row['MUNNOMBRE']) === munNorm).forEach(row => {
            const existente = candidatosProv.find(c => c['CANNOMBRE'] === row['CANNOMBRE']);
            if (existente) { existente['VOTOS'] += row['VOTOS']; } else { candidatosProv.push({ ...row }); }
        });
    });
    const totalPartidos = partidosProv.reduce((s, r) => s + r['VOTOS'], 0);
    partidosProv.forEach(p => { p['TOTAL_VOTOS'] = totalPartidos; p['PORCENTAJE'] = (p['VOTOS'] / totalPartidos) * 100; });
    const totalCandidatos = candidatosProv.reduce((s, r) => s + r['VOTOS'], 0);
    candidatosProv.forEach(c => { c['TOTAL_VOTOS'] = totalCandidatos; c['PORCENTAJE'] = (c['VOTOS'] / totalCandidatos) * 100; });
    return { partidos: partidosProv, candidatos: candidatosProv, totalVotos: totalPartidos };
}

// ==================== PARSERS CSV ====================
// Divide una línea respetando comillas CSV estándar: un campo entre comillas
// puede contener el delimitador ';' literal, y "" dentro de comillas es una
// comilla literal escapada. Sin esto, un PARNOMBRE como
// "MOVIMIENTO ALTERNATIVO INDÍGENA Y SOCIAL ""MAIS""" (común quien cita un
// sub-nombre entre comillas) nunca hace match con ningún alias limpio de
// NORMALIZAR_PARTIDO y cae al matcher genérico de palabrasClave, quitándole
// votos reales al partido correcto. Encontrado en la auditoría de colores
// sin resolver (sesión julio 2026, Tarea 1).
function parseLineaCSV(linea) {
    const valores = [];
    let actual = '';
    let dentroDeComillas = false;
    for (let i = 0; i < linea.length; i++) {
        const c = linea[i];
        if (dentroDeComillas) {
            if (c === '"') {
                if (linea[i + 1] === '"') { actual += '"'; i++; }
                else { dentroDeComillas = false; }
            } else {
                actual += c;
            }
        } else if (c === '"') {
            dentroDeComillas = true;
        } else if (c === ';') {
            valores.push(actual);
            actual = '';
        } else {
            actual += c;
        }
    }
    valores.push(actual);
    return valores;
}

function parseCSV(text) {
    const lines = text.split('\n');
    const headers = parseLineaCSV(lines[0]).map(h => h.trim());
    const result = [];
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = parseLineaCSV(lines[i]);
        const row = {};
        headers.forEach((h, idx) => { row[h] = values[idx] ? values[idx].trim() : ''; });
        row['VOTOS'] = parseInt(row['VOTOS'], 10);
        row['TOTAL_VOTOS'] = parseInt(row['TOTAL_VOTOS'], 10);
        row['PORCENTAJE'] = parseFloat(row['PORCENTAJE']);
        result.push(row);
    }
    return result;
}

// Suma las filas de un mismo partido en un mismo municipio. En los CSV por
// partido de 2010-2018 un partido puede venir repartido en varias filas (una
// por cada texto crudo del partido o por circunscripción), y tras normalizar
// nombres también coinciden etiquetas distintas. Sin sumar, los modos que
// toman "la fila más votada" o buscan "la fila del partido" se quedaban con
// un pedazo. Ver docs/PENDIENTES.md (auditoría 2026-12-23).
function agregarFilasPartido(filas) {
    const porClave = new Map();
    const totalMun = new Map();
    filas.forEach(row => {
        const k = normalizarNombre(row['MUNNOMBRE']) + '|' + row['PARNOMBRE'];
        const previa = porClave.get(k);
        if (previa) previa['VOTOS'] += row['VOTOS'];
        else porClave.set(k, { ...row });
        if (!isNaN(row['TOTAL_VOTOS'])) totalMun.set(normalizarNombre(row['MUNNOMBRE']), row['TOTAL_VOTOS']);
    });
    const out = [...porClave.values()];
    out.forEach(row => {
        const t = totalMun.get(normalizarNombre(row['MUNNOMBRE']));
        if (t) row['PORCENTAJE'] = row['VOTOS'] / t * 100;
    });
    return out;
}

function parseCandidatosCSV(text) {
    const lines = text.split('\n');
    const headers = parseLineaCSV(lines[0]).map(h => h.trim());
    const result = [];
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = parseLineaCSV(lines[i]);
        const row = {};
        headers.forEach((h, idx) => { row[h] = values[idx] ? values[idx].trim() : ''; });
        row['VOTOS'] = parseInt(row['VOTOS'], 10);
        result.push(row);
    }
    return result;
}

// ==================== RESOLUCIÓN DE PARTIDO ====================
// Índice de CANDIDATOS_PARTIDO con las claves ya normalizadas. Antes cada
// llamada normalizaba todas las claves de la tabla (cientos) y era lenta
// cuando se resuelven miles de candidatos (p. ej. la escala Puestos).
let _indiceCandidatosPartido = null;
function _normClaveCandidato(s) {
    return String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
const _memoNormalizePartido = new Map();

// ── Interruptor "Incluir listas cerradas" (modo Ganador por candidato) ──
let incluirListasCerradas = true;
let candidatoGanadorConListas = {};
let candidatoGanadorSoloPersonas = {};
function aplicarFiltroListasCerradas() {
    candidatoGanadorPorMunicipio = incluirListasCerradas ? candidatoGanadorConListas : candidatoGanadorSoloPersonas;
    const wrap = document.getElementById('group-listas-cerradas');
    if (wrap) {
        const hay = Object.values(candidatoGanadorConListas).some(r => esFilaDeLista(r));
        wrap.dataset.hayListas = hay ? '1' : '';
        const n = Object.values(candidatoGanadorConListas).filter(r => esFilaDeLista(r)).length;
        const nota = document.getElementById('listas-cerradas-nota');
        if (nota) nota.textContent = n ? `Una lista cerrada es la opción más votada en ${n} municipio${n === 1 ? '' : 's'}.` : '';
        const chk = document.getElementById('incluir-listas-cerradas');
        if (chk) chk.checked = incluirListasCerradas;
        actualizarVisibilidadListasCerradas();
    }
}
function actualizarVisibilidadListasCerradas() {
    const wrap = document.getElementById('group-listas-cerradas');
    if (!wrap) return;
    const modo = document.querySelector('.obs-pill-modo.active')?.dataset.modo;
    const escala = document.querySelector('.obs-pill-escala[data-escala].active')?.dataset.escala;
    wrap.style.display = (modo === 'ganadores' && wrap.dataset.hayListas && escala !== 'puestos') ? 'block' : 'none';
}
// Filas que compiten por "más votado" (también por provincia)
function compiteComoCandidato(row) {
    if (esVotoSinPreferencia(row)) return false;
    return incluirListasCerradas || !esFilaDeLista(row);
}
function resolverPartido(partidoRaw, nombreCandidato, anio, cargo) {
    if (nombreCandidato && typeof CANDIDATOS_PARTIDO !== 'undefined') {
        if (!_indiceCandidatosPartido) {
            _indiceCandidatosPartido = new Map();
            // Si dos claves normalizan igual, gana la primera (como antes)
            for (const k of Object.keys(CANDIDATOS_PARTIDO)) {
                const nk = _normClaveCandidato(k);
                if (!_indiceCandidatosPartido.has(nk)) _indiceCandidatosPartido.set(nk, CANDIDATOS_PARTIDO[k]);
            }
        }
        const cu = _normClaveCandidato(nombreCandidato);
        // 1. Clave scoped: 'ANIO_CARGO_NOMBRE' — sin conflictos entre años
        if (anio && cargo) {
            const v = _indiceCandidatosPartido.get(_normClaveCandidato(`${anio}_${cargo}_${cu}`));
            if (v !== undefined) return v;
        }
        // 2. Fallback: clave solo por nombre (compatibilidad con entradas antiguas)
        const v = _indiceCandidatosPartido.get(cu);
        if (v !== undefined) return v;
    }
    // normalizePartido() es pura y cara (recorre alias y palabras clave), y el
    // mismo texto crudo se repite en miles de filas: se memoriza.
    const raw = String(partidoRaw || '');
    let v = _memoNormalizePartido.get(raw);
    if (v === undefined) { v = normalizePartido(raw); _memoNormalizePartido.set(raw, v); }
    return v;
}

// ==================== CARGA PRINCIPAL ====================
// Cada cambio de año/cargo llama a cargarDatos(). Si el usuario cambia rápido
// (o un enlace compartido cambia año y luego cargo), dos cargas corren a la vez
// y la más vieja podía terminar última y pisar los datos de la nueva. Ahora
// cada carga lleva un número y abandona en cuanto aparece otra más nueva.
let cargaDatosGeneracion = 0;
let cargaDatosActual = Promise.resolve();
function cargarDatos(anio, corporacion) {
    const miCarga = ++cargaDatosGeneracion;
    cargaDatosActual = _cargarDatosImpl(anio, corporacion, miCarga);
    return cargaDatosActual;
}

async function _cargarDatosImpl(anio, corporacion, miCarga) {
    const archivos = archivosPorAnio[anio]?.[corporacion];
    if (!archivos) return;
    try {
        console.log('Intentando cargar:', archivos.partido);
        const respPartido = await fetch(basePath + archivos.partido);
        if (miCarga !== cargaDatosGeneracion) return; // llegó una carga más nueva
        if (!respPartido.ok) throw new Error(`HTTP ${respPartido.status} cargando ${archivos.partido}`);
        const csvPartido = await respPartido.text();
        if (miCarga !== cargaDatosGeneracion) return; // llegó una carga más nueva
        console.log('CSV crudo (primeros 200 chars):', csvPartido.substring(0, 200));
        const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                         'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
        const partidosFiltrados = parseCSV(csvPartido).filter(row => !excluir.includes(row['PARNOMBRE']));
        currentPartidoData = partidosFiltrados.map(row => {
            const partidoRaw = row['PARNOMBRE'];
            const parNorm = resolverPartido(partidoRaw, null, anio, corporacion);
            const colorBase = colorPartido(parNorm);
            return { ...row, PARNOMBRE: parNorm, _partidoNorm: parNorm, _partidoRaw: partidoRaw, COLOR_BASE: colorBase };
        });
        console.log(`Partidos cargados: ${currentPartidoData.length} filas`);

        const respCandidato = await fetch(basePath + archivos.candidato);
        if (miCarga !== cargaDatosGeneracion) return; // llegó una carga más nueva
        const csvCandidato = await respCandidato.text();
        if (miCarga !== cargaDatosGeneracion) return; // llegó una carga más nueva
        currentCandidatoData = parseCandidatosCSV(csvCandidato)
            .filter(row => !excluir.includes(row['CANNOMBRE']))
            .filter(row => String(row['CANNOMBRE'] || '').trim() !== String(row['PARNOMBRE'] || '').trim())
            .map(row => {
                const partidoRaw = row['PARNOMBRE'];
                const partidoNorm = resolverPartido(partidoRaw, row['CANNOMBRE'], anio, corporacion);
                return { ...row, PARNOMBRE: partidoNorm, _partidoNorm: partidoNorm, _partidoRaw: partidoRaw };
            });
        console.log(`Candidatos cargados: ${currentCandidatoData.length} filas`);

        // Propaga a "Lista ganadora" las correcciones manuales de
        // CANDIDATOS_PARTIDO que ya aplican en "Ganador (candidato)" via
        // resolverPartido(). El agregado de partido (currentPartidoData) no
        // tiene contexto de candidato individual y por eso nunca las
        // consulta -- ver docs/PENDIENTES.md. Solo renombra la etiqueta de
        // partido de la fila exacta del municipio afectado (no re-suma ni
        // toca TOTAL_VOTOS/PORCENTAJE), y solo en cargos uninominales,
        // donde cada partido tiene un único candidato por municipio (ahí
        // sí vale asumir que "misma fila de texto crudo, mismo municipio"
        // identifica sin ambigüedad la fila a renombrar).
        const CARGOS_UNINOMINALES = ['alcalde', 'gobernador', 'presidencia_1v', 'presidencia_2v'];
        if (CARGOS_UNINOMINALES.includes(corporacion) && typeof CANDIDATOS_PARTIDO !== 'undefined') {
            currentCandidatoData.forEach(candRow => {
                const partidoSinOverride = normalizePartido(String(candRow['_partidoRaw'] || ''));
                if (partidoSinOverride === candRow['_partidoNorm']) return; // sin override para este candidato
                // Texto crudo idéntico; si el archivo de partido usa otra
                // etiqueta (p. ej. "Centro Esperanza" vs "COALICION CENTRO
                // ESPERANZA"), la misma etiqueta normalizada.
                const filaPartido = currentPartidoData.find(p =>
                    p['MUNNOMBRE'] === candRow['MUNNOMBRE'] && p['_partidoRaw'] === candRow['_partidoRaw']
                ) || currentPartidoData.find(p =>
                    p['MUNNOMBRE'] === candRow['MUNNOMBRE'] && normalizePartido(String(p['_partidoRaw'] || '')) === partidoSinOverride
                );
                if (filaPartido && filaPartido['_partidoNorm'] !== candRow['_partidoNorm']) {
                    filaPartido.PARNOMBRE = candRow['_partidoNorm'];
                    filaPartido._partidoNorm = candRow['_partidoNorm'];
                    filaPartido.COLOR_BASE = colorPartido(candRow['_partidoNorm']);
                }
            });
        }

        currentPartidoData = agregarFilasPartido(currentPartidoData);

        candidatoPartidoMap.clear();
        currentCandidatoData.forEach(row => {
            const n = row['CANNOMBRE'].toUpperCase().trim();
            if (!candidatoPartidoMap.has(n)) candidatoPartidoMap.set(n, row['_partidoNorm']);
        });

        // En los modos por candidato compiten las personas y las listas
        // cerradas (que no tienen candidatos a quienes votar). El voto sin
        // preferencia de una lista abierta no compite: no es una persona ni una
        // opción aparte. Ver esVotoSinPreferencia() y LISTAS CERRADAS.
        listasCerradasActual = calcularListasCerradas(currentCandidatoData, corporacion);
        const filasPersona = currentCandidatoData.filter(row => !esVotoSinPreferencia(row, corporacion));

        ganadorPorPartidoPorMunicipio = {};
        filasPersona.forEach(row => {
            const partido = row['_partidoNorm'];
            if (!partido) return;
            const mun = normalizarNombre(row['MUNNOMBRE']);
            if (!ganadorPorPartidoPorMunicipio[partido]) ganadorPorPartidoPorMunicipio[partido] = {};
            const anterior = ganadorPorPartidoPorMunicipio[partido][mun];
            if (!anterior || row['VOTOS'] > anterior['VOTOS']) ganadorPorPartidoPorMunicipio[partido][mun] = row;
        });

        // Dos versiones del más votado: con listas cerradas compitiendo
        // (por defecto) y solo personas. El interruptor "Incluir listas
        // cerradas" elige cuál se muestra (aplicarFiltroListasCerradas).
        candidatoGanadorConListas = {};
        candidatoGanadorSoloPersonas = {};
        const candidatosPorMun = {};
        filasPersona.forEach(row => {
            const mun = normalizarNombre(row['MUNNOMBRE']);
            if (!candidatosPorMun[mun]) candidatosPorMun[mun] = [];
            candidatosPorMun[mun].push(row);
        });
        const masVotada = rows => rows.reduce((a, b) => a['VOTOS'] > b['VOTOS'] ? a : b, rows[0]);
        for (const [mun, rows] of Object.entries(candidatosPorMun)) {
            if (rows.length === 0) continue;
            candidatoGanadorConListas[mun] = masVotada(rows);
            const personas = rows.filter(r => !esFilaDeLista(r, corporacion));
            if (personas.length) candidatoGanadorSoloPersonas[mun] = masVotada(personas);
        }
        aplicarFiltroListasCerradas();

        partidosUnicos = [...new Set(currentPartidoData.map(row => row['PARNOMBRE']))].sort();
        candidatosUnicos = [...new Set(currentCandidatoData.map(row => row['CANNOMBRE']))].sort();

        document.getElementById('partido-selector').innerHTML =
            '<option value="">Seleccione un partido</option>' + partidosUnicos.map(p => `<option value="${p}">${p}</option>`).join('');
        document.getElementById('candidato-selector').innerHTML =
            '<option value="">Seleccione un candidato</option>' + candidatosUnicos.map(c => `<option value="${c}">${c}</option>`).join('');
        document.getElementById('partido-ganador-selector').innerHTML =
            '<option value="">Seleccione un partido</option>' + Object.keys(ganadorPorPartidoPorMunicipio).sort().map(p => `<option value="${p}">${p}</option>`).join('');
        document.getElementById('candidato-ganador-filtro').innerHTML =
            '<option value="">Todos</option>' + candidatosUnicos.map(c => `<option value="${c}">${c}</option>`).join('');

        const compararTipoA = document.getElementById('comparar-tipo-a');
        const compararTipoB = document.getElementById('comparar-tipo-b');
        const compararValorA = document.getElementById('comparar-valor-a');
        const compararValorB = document.getElementById('comparar-valor-b');
        compararTipoA.innerHTML = '<option value="partido">Partido</option><option value="candidato">Candidato</option>';
        compararTipoB.innerHTML = '<option value="partido">Partido</option><option value="candidato">Candidato</option>';
        function actualizarOpcionesComp(selector, tipo) {
            const lista = tipo === 'partido' ? partidosUnicos : candidatosUnicos;
            selector.innerHTML = '<option value="">Seleccione...</option>' + lista.map(v => `<option value="${v}">${v}</option>`).join('');
        }
        actualizarOpcionesComp(compararValorA, 'partido');
        actualizarOpcionesComp(compararValorB, 'partido');
        compararTipoA.onchange = () => actualizarOpcionesComp(compararValorA, compararTipoA.value);
        compararTipoB.onchange = () => actualizarOpcionesComp(compararValorB, compararTipoB.value);

        actualizarResumenDepartamental(currentPartidoData, candidatoEspecificoActual);
        if (modoComparacion) actualizarComparacion();
        else actualizarMapaSimple();

        // La leyenda depende de los partidos con peso en ESTE año/corporación:
        // debe refrescarse en cada carga, no solo al cambiar de modo de color.
        if (typeof actualizarLeyenda === 'function') {
            actualizarLeyenda(document.getElementById('tipo-vista')?.value);
        }

    } catch (error) {
        console.error('Error cargando datos:', error);
        alert(`No se pudo cargar datos para ${anio} - ${corporacion}. Verifica los archivos.`);
    }
}

// ==================== DATOS PARA TRAYECTORIA ====================
async function cargarCandidatosParaSelector(anio, corporacion, selector) {
    const archivos = archivosPorAnio[anio]?.[corporacion];
    if (!archivos) return;
    try {
        const response = await fetch(basePath + archivos.candidato);
        const text = await response.text();
        const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                         'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
        const filtrados = parseCandidatosCSV(text).filter(row => !excluir.includes(row['CANNOMBRE']));
        const unicos = [...new Set(filtrados.map(row => row['CANNOMBRE']))].sort();
        selector.innerHTML = '<option value="">Seleccione candidato</option>' + unicos.map(c => `<option value="${c}">${c}</option>`).join('');
        todosLosCandidatosPorAnioCorp[`${anio}_${corporacion}`] = filtrados;
    } catch (error) {
        console.error('Error cargando candidatos:', error);
        selector.innerHTML = '<option value="">Error al cargar</option>';
    }
}

async function obtenerVotosCandidatoMunicipio(anio, corporacion, candidato, municipio) {
    const key = `${anio}_${corporacion}`;
    let datos = todosLosCandidatosPorAnioCorp[key];
    if (!datos) {
        const archivos = archivosPorAnio[anio]?.[corporacion];
        if (!archivos) return 0;
        try {
            const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                             'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
            datos = parseCandidatosCSV(await (await fetch(basePath + archivos.candidato)).text())
                .filter(row => !excluir.includes(row['CANNOMBRE']));
            todosLosCandidatosPorAnioCorp[key] = datos;
        } catch (e) { console.error(e); return 0; }
    }
    const munNorm = normalizarNombre(municipio);
    return datos.filter(row => row['CANNOMBRE'] === candidato && normalizarNombre(row['MUNNOMBRE']) === munNorm)
                .reduce((sum, row) => sum + row['VOTOS'], 0);
}

async function obtenerVotosCandidatoDepartamento(anio, corporacion, candidato) {
    const key = `${anio}_${corporacion}`;
    let datos = todosLosCandidatosPorAnioCorp[key];
    if (!datos) {
        const archivos = archivosPorAnio[anio]?.[corporacion];
        if (!archivos) return 0;
        try {
            const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                             'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
            datos = parseCandidatosCSV(await (await fetch(basePath + archivos.candidato)).text())
                .filter(row => !excluir.includes(row['CANNOMBRE']));
            todosLosCandidatosPorAnioCorp[key] = datos;
        } catch (e) { console.error(e); return 0; }
    }
    return datos.filter(row => row['CANNOMBRE'] === candidato).reduce((sum, row) => sum + row['VOTOS'], 0);
}

// ==================== CARGA PARTIDOS POR AÑO/CORP (TRAYECTORIA) ====================
async function cargarPartidosPorAnioCorp(anio, corp) {
    const key = `${anio}_${corp}`;
    if (todosLosPartidosPorAnioCorp[key]) return todosLosPartidosPorAnioCorp[key];
    const archivos = archivosPorAnio[anio]?.[corp];
    if (!archivos) return [];
    const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                     'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
    try {
        const datos = parseCSV(await (await fetch(basePath + archivos.partido)).text())
            .filter(row => !excluir.includes(row['PARNOMBRE']))
            .map(row => ({ ...row, PARNOMBRE: resolverPartido(row['PARNOMBRE'], null) }));
        todosLosPartidosPorAnioCorp[key] = agregarFilasPartido(datos);
        return todosLosPartidosPorAnioCorp[key];
    } catch (e) {
        console.error(`Error cargando ${archivos.partido}:`, e);
        return [];
    }
}

// ==================== VISTA COMPARAR: LOADER SIN EFECTOS SECUNDARIOS ====================
// No toca currentPartidoData/currentCandidatoData ni el DOM — devuelve datos de un
// año/cargo específico para usarlos en paralelo (elección A / elección B) sin pisar
// el estado de la Vista Mapa principal.

// Cargos excluidos de Comparar: JAL solo cubre 1-2 municipios de Boyacá (no es
// representativo a escala departamental); plebiscito y consultas son ciclos únicos
// o de otro tipo de contienda (sin elección previa/posterior comparable).
const CARGOS_EXCLUIDOS_COMPARAR = ['jal', 'plebiscito', 'consultas'];

// Cargos donde CANDIDATOS_PARTIDO tiene overrides manuales (solo Alcaldía/Gobernación/
// Presidencia — ver docs/PENDIENTES.md). Ahí el "partido ganador" debe salir del candidato
// ganador (resolverPartido con nombre de candidato), no del agregado de partido, para
// heredar esas correcciones. Cámara/Senado/Asamblea/Concejo no tienen overrides, así
// que el agregado de partido (modo Lista) es seguro y además la noción correcta.
const CARGOS_UNINOMINALES_COMPARAR = ['alcalde', 'gobernador', 'presidencia_1v', 'presidencia_2v'];

function aniosPorCargoComparable() {
    const aniosPorCargo = {};
    Object.entries(DATOS_DISPONIBLES).forEach(([anio, corps]) => {
        corps.forEach(corp => {
            if (CARGOS_EXCLUIDOS_COMPARAR.includes(corp)) return;
            if (!aniosPorCargo[corp]) aniosPorCargo[corp] = [];
            aniosPorCargo[corp].push(Number(anio));
        });
    });
    Object.values(aniosPorCargo).forEach(lista => lista.sort((a, b) => a - b));
    return aniosPorCargo;
}

// Pares año-a-año consecutivos para un cargo (único par válido para cada año A).
function paresComparables(cargo) {
    const anios = aniosPorCargoComparable()[cargo] || [];
    const pares = [];
    for (let i = 0; i < anios.length - 1; i++) pares.push([anios[i], anios[i + 1]]);
    return pares;
}

async function cargarCandidatosPorAnioCorp(anio, corp) {
    const key = `${anio}_${corp}`;
    if (comparaCandidatosPorAnioCorp[key]) return comparaCandidatosPorAnioCorp[key];
    const archivos = archivosPorAnio[anio]?.[corp];
    if (!archivos) return [];
    const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                     'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL'];
    try {
        const datos = parseCandidatosCSV(await (await fetch(basePath + archivos.candidato)).text())
            .filter(row => !excluir.includes(row['CANNOMBRE']))
            .filter(row => String(row['CANNOMBRE'] || '').trim() !== String(row['PARNOMBRE'] || '').trim())
            .map(row => ({ ...row, PARNOMBRE: resolverPartido(row['PARNOMBRE'], row['CANNOMBRE'], anio, corp) }));
        comparaCandidatosPorAnioCorp[key] = datos;
        return datos;
    } catch (e) {
        console.error(`Error cargando ${archivos.candidato}:`, e);
        return [];
    }
}

// Punto de entrada único: dado año/cargo, devuelve el dataset correcto según la regla
// fija (candidato para uninominales, partido para corporación). No calcula ganadores
// todavía — eso es de la Vista Comparar (Etapa 2).
async function cargarDatosComparacion(anio, cargo) {
    if (CARGOS_UNINOMINALES_COMPARAR.includes(cargo)) {
        const datos = await cargarCandidatosPorAnioCorp(anio, cargo);
        return { tipo: 'candidato', datos };
    }
    const datos = await cargarPartidosPorAnioCorp(anio, cargo);
    return { tipo: 'partido', datos };
}

// ==================== VISTA COMPARAR: GANADOR POR MUNICIPIO ====================
// PARNOMBRE ya viene resuelto (resolverPartido aplicado en el loader), así que basta
// con tomar la fila de mayor VOTOS por municipio — igual para ambos tipos de dataset.
function ganadorPorMunicipioComparacion(resultado) {
    const porMunicipio = {};
    resultado.datos.forEach(row => {
        const mun = normalizarNombre(row['MUNNOMBRE']);
        if (!porMunicipio[mun] || row['VOTOS'] > porMunicipio[mun]['VOTOS']) porMunicipio[mun] = row;
    });
    const ganadores = {};
    Object.entries(porMunicipio).forEach(([mun, row]) => {
        ganadores[mun] = {
            partido: row['PARNOMBRE'],
            candidato: resultado.tipo === 'candidato' ? row['CANNOMBRE'] : null,
            votos: row['VOTOS']
        };
    });
    return ganadores;
}

// ==================== VISTA COMPARAR: NÚMERO EFECTIVO DE PARTIDOS (Laakso-Taagepera) ====================
// ENP = 1 / Σ(cuota_partido²). Agrupa por partido dentro de cada municipio primero
// (necesario en modo candidato, donde varias filas de un mismo partido pueden coexistir
// en el mismo municipio); en modo partido el agrupamiento es un no-op seguro.
function enpPorMunicipio(resultado) {
    const votosPorMunicipioPartido = {};
    resultado.datos.forEach(row => {
        const mun = normalizarNombre(row['MUNNOMBRE']);
        const partido = row['PARNOMBRE'];
        if (!votosPorMunicipioPartido[mun]) votosPorMunicipioPartido[mun] = {};
        votosPorMunicipioPartido[mun][partido] = (votosPorMunicipioPartido[mun][partido] || 0) + row['VOTOS'];
    });
    const enp = {};
    Object.entries(votosPorMunicipioPartido).forEach(([mun, porPartido]) => {
        const votos = Object.values(porPartido);
        const total = votos.reduce((s, v) => s + v, 0);
        if (!total) { enp[mun] = null; return; }
        const sumaCuadrados = votos.reduce((s, v) => s + (v / total) ** 2, 0);
        enp[mun] = sumaCuadrados > 0 ? 1 / sumaCuadrados : null;
    });
    return enp;
}

function promedioEnpDepartamental(enpMunicipios) {
    const valores = Object.values(enpMunicipios).filter(v => v != null);
    if (!valores.length) return 0;
    return valores.reduce((s, v) => s + v, 0) / valores.length;
}

// ==================== VISTA COMPARAR: MARGEN 1º-2º LUGAR ====================
// Margen entre las dos filas de mayor VOTOS por municipio (partido en modo Lista,
// candidato en modo uninominal — en ambos casos es la lectura natural de "qué tan
// reñido quedó"). Sirve para el tooltip del mapa y la columna "Margen B" de la tabla.
function margenPorMunicipioComparacion(resultado) {
    const porMunicipio = {};
    resultado.datos.forEach(row => {
        const mun = normalizarNombre(row['MUNNOMBRE']);
        if (!porMunicipio[mun]) porMunicipio[mun] = [];
        porMunicipio[mun].push(row);
    });
    const margenes = {};
    Object.entries(porMunicipio).forEach(([mun, filas]) => {
        if (filas.length < 2) { margenes[mun] = null; return; }
        const ordenados = [...filas].sort((a, b) => b['VOTOS'] - a['VOTOS']);
        const total = ordenados.reduce((s, r) => s + r['VOTOS'], 0);
        margenes[mun] = total > 0 ? (ordenados[0]['VOTOS'] - ordenados[1]['VOTOS']) / total * 100 : null;
    });
    return margenes;
}

// Filas planas para la tabla "mayores cambios", solo municipios con ganador
// conocido en A y B (mismo criterio que el % de cambio del KPI).
function construirFilasTablaComparar(comparacion) {
    const { cambios, margenB } = comparacion;
    return Object.entries(cambios)
        .filter(([, c]) => c.ganadorA && c.ganadorB)
        .map(([mun, c]) => {
            const feature = currentGeojson?.features.find(f => normalizarNombre(f.properties.MPIO_CNMBR) === mun);
            const nombre = feature ? feature.properties.MPIO_CNMBR : mun;
            return {
                municipio: nombre,
                cambio: c.cambio,
                partidoA: c.ganadorA.partido,
                partidoB: c.ganadorB.partido,
                votosB: c.ganadorB.votos,
                margenB: margenB[mun] != null ? margenB[mun] : null
            };
        });
}

// ==================== VISTA COMPARAR: CAMBIOS ENTRE A Y B ====================
// Solo cuenta municipios con ganador conocido en ambas elecciones — un municipio sin
// datos en A o B (p. ej. corporación no constituida ese año) no entra en el % de cambio.
function calcularComparacionMunicipios(ganadoresA, ganadoresB) {
    const municipios = new Set([...Object.keys(ganadoresA), ...Object.keys(ganadoresB)]);
    const resultado = {};
    municipios.forEach(mun => {
        const a = ganadoresA[mun] || null;
        const b = ganadoresB[mun] || null;
        resultado[mun] = {
            ganadorA: a,
            ganadorB: b,
            cambio: !!(a && b && a.partido !== b.partido)
        };
    });
    return resultado;
}

// ==================== FILAS DE "PLANCHA" (VOTO SOLO POR LA LISTA) ====================
// En los CSV de candidato, el voto por la lista sin marcar candidato (y las
// listas cerradas) aparece como una fila cuyo CANNOMBRE es el nombre del
// partido (solo en corporaciones). Se detectan comparando nombres normalizados; además se compara sin
// espacios para atrapar cortes del crudo ("Salvación Naciona L"), y una lista
// corta de planchas cuyo texto difiere de verdad de PARNOMBRE (ver docs/PENDIENTES.md).
const PLANCHAS_TEXTO_DISTINTO = new Set([
    'PARTIDO CENTRO DEMOCRATICO', 'CENTRO DEMOCRATICO MANO FIRME CORAZON GRANDE',
    'PARTIDO CENTRO DEMOCRATICO MANO FIRME CORAZON GRANDE', 'ALIANZA SOCIAL INDIGENA'
]);
const CORPORACIONES_DE_LISTA = new Set(['camara', 'senado', 'asamblea', 'concejo', 'jal']);
function esFilaDeLista(row, corp = currentCorporacion) {
    // Solo en corporaciones: en cargos uninominales, el plebiscito o las
    // consultas, CANNOMBRE == PARNOMBRE es normal ("SI"/"SI", "Promotores
    // Voto En Blanco") y no es voto de lista.
    if (!CORPORACIONES_DE_LISTA.has(corp)) return false;
    const can = normalizarNombre(row['CANNOMBRE']);
    if (!can) return false;
    const compacto = x => x.replace(/[^A-Z0-9]/g, '');
    // parseCandidatosCSV reemplaza PARNOMBRE por el nombre canónico
    // ("PACTO HISTÓRICO BOYACÁ" -> "Pacto Histórico"); el texto original del
    // crudo queda en _partidoRaw, que es contra el que hay que comparar.
    for (const p of [row['_partidoRaw'], row['PARNOMBRE']]) {
        const par = normalizarNombre(p);
        if (par && (can === par || compacto(can) === compacto(par))) return true;
    }
    return PLANCHAS_TEXTO_DISTINTO.has(can);
}

// ==================== LISTAS CERRADAS ====================
// Colombia tiene un sistema mixto: cada partido escoge lista con voto
// preferente (abierta) o sin él (cerrada). Las dos producen filas de
// "plancha", pero no significan lo mismo:
//   - En una lista cerrada, la plancha ES el voto: no hay candidato que
//     marcar y la lista compite como unidad (p. ej. Pacto Histórico Boyacá en
//     Cámara 2026, Pacto Histórico en Senado 2022, Centro Democrático en
//     Senado 2014).
//   - En una lista abierta, la plancha es el voto de quien no marcó a nadie:
//     cuenta para el partido, pero no es una persona ni una opción aparte.
// Una lista es cerrada si en todo Boyacá no tiene un solo voto a candidato.
// La Registraduría no marca el tipo de lista en estos archivos; esta regla
// lo deduce de los votos.
let listasCerradasActual = new Set();   // _partidoRaw de las listas cerradas de la elección cargada

function calcularListasCerradas(filas, corp) {
    const porPartido = new Map();
    filas.forEach(row => {
        const k = row['_partidoRaw'] ?? row['PARNOMBRE'];
        const v = porPartido.get(k) || { lista: 0, personas: 0 };
        if (esFilaDeLista(row, corp)) v.lista += row['VOTOS']; else v.personas += row['VOTOS'];
        porPartido.set(k, v);
    });
    return new Set([...porPartido].filter(([, v]) => v.lista > 0 && v.personas === 0).map(([k]) => k));
}

function esListaCerrada(row, cerradas = listasCerradasActual) {
    return cerradas.has(row['_partidoRaw'] ?? row['PARNOMBRE']);
}

// Voto por una lista ABIERTA sin marcar candidato: el único tipo de fila de
// lista que no compite en los modos por candidato.
function esVotoSinPreferencia(row, corp = currentCorporacion, cerradas = listasCerradasActual) {
    return esFilaDeLista(row, corp) && !esListaCerrada(row, cerradas);
}

// ==================== ÍNDICE DE CANDIDATOS (VISTA ACTOR) ====================
let actorIndiceListo = false;
let actorIndiceCargando = false;
let actorTodasLasFilas = [];
let actorNombresPorClave = new Map(); // clave normalizada -> nombre canónico (MAYÚSCULAS)

async function construirIndiceActor() {
    if (actorIndiceListo || actorIndiceCargando) return;
    actorIndiceCargando = true;
    const excluir = ['CANDIDATOS TOTALES', 'VOTOS EN BLANCO', 'VOTOS NO MARCADOS', 'VOTOS NULOS',
                     'VOTOS EN BLANCO TERRITORIAL', 'VOTOS NO MARCADOS TERRITORIAL', 'VOTOS NULOS TERRITORIAL',
                     // Filas de "plancha" donde CANNOMBRE es un nombre de partido, no una
                     // persona, y el texto difiere genuinamente de PARNOMBRE (no solo
                     // mayúsculas/tildes/espacios) -- la comparación normalizada de abajo
                     // no las atrapa. Confirmado 2026-07: se colaban como "candidatos"
                     // buscables en Vista Actor/Series. Ver docs/PENDIENTES.md.
                     'PARTIDO CENTRO DEMOCRATICO', 'Partido Centro Democratico',
                     'PARTIDO CENTRO DEMOCRÁTICO', 'Partido Centro Democrático',
                     'Centro Democratico Mano Firme Corazon Grande',
                     'Partido Centro Democratico Mano Firme Corazon Grande',
                     'Alianza Social Indigena'];
    const tareas = [];
    Object.entries(DATOS_DISPONIBLES).forEach(([anio, corps]) => {
        corps.forEach(corp => {
            const key = `${anio}_${corp}`;
            if (todosLosCandidatosPorAnioCorp[key]) return;
            const archivos = archivosPorAnio[anio]?.[corp];
            if (!archivos?.candidato) return;
            tareas.push(
                fetch(basePath + archivos.candidato)
                    .then(r => r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`)))
                    .then(text => { todosLosCandidatosPorAnioCorp[key] = parseCandidatosCSV(text).filter(row => !excluir.includes(row['CANNOMBRE'])); })
                    .catch(err => console.warn(`No se pudo indexar ${key}:`, err))
            );
        });
    });
    await Promise.all(tareas);

    actorTodasLasFilas = [];
    Object.entries(DATOS_DISPONIBLES).forEach(([anio, corps]) => {
        corps.forEach(corp => {
            (todosLosCandidatosPorAnioCorp[`${anio}_${corp}`] || [])
                // Excluye filas de "plancha" (voto de lista sin candidato):
                // comparación normalizada (mayúsculas/tildes/espacios), no
                // exacta -- una fila de plancha puede tener CANNOMBRE con
                // distinta capitalización/tilde que PARNOMBRE (ej. "Movimiento
                // Mira" vs "Movimiento MIRA"). Ver docs/PENDIENTES.md para los 2
                // casos que ni así se detectan (texto genuinamente distinto).
                .filter(row => normalizarNombre(row['CANNOMBRE']) !== normalizarNombre(row['PARNOMBRE']) && !esFilaDeLista(row, corp))
                .forEach(row => actorTodasLasFilas.push({ ...row, ANIO: anio, CORP: corp }));
        });
    });

    actorNombresPorClave = new Map();
    actorTodasLasFilas.forEach(row => {
        const clave = claveIdentidad(row['CANNOMBRE']);
        // Si es un alias conocido (forma corta), muestra la forma larga/
        // canónica en vez del texto crudo de esta fila -- ver ALIAS_IDENTIDAD.
        const alias = ALIAS_IDENTIDAD[normalizarNombre(row['CANNOMBRE'])];
        if (!actorNombresPorClave.has(clave)) {
            actorNombresPorClave.set(clave, alias ? alias.toUpperCase().trim() : row['CANNOMBRE'].toUpperCase().trim());
        }
    });

    actorIndiceListo = true;
    actorIndiceCargando = false;
}

// ==================== TOTALES POR MUNICIPIO DE UN CICLO (mapa de calor Actor) ====================
// Suma los votos de TODOS los candidatos (no solo el buscado) de ese
// municipio+ciclo -- ya cargados en todosLosCandidatosPorAnioCorp por
// construirIndiceActor(), sin fetch adicional. Denominador = votos por
// candidato (no incluye voto en blanco, que el CSV de candidato no trae),
// una aproximación consistente con el resto de Vista Actor.
const totalesMunicipioPorCicloCache = {};
function totalesPorMunicipioParaCiclo(anio, corp) {
    const key = `${anio}_${corp}`;
    if (totalesMunicipioPorCicloCache[key]) return totalesMunicipioPorCicloCache[key];
    const totales = {};
    (todosLosCandidatosPorAnioCorp[key] || []).forEach(row => {
        const mun = normalizarNombre(row['MUNNOMBRE']);
        totales[mun] = (totales[mun] || 0) + row['VOTOS'];
    });
    totalesMunicipioPorCicloCache[key] = totales;
    return totales;
}

// ==================== ÍNDICE DE DESVIACIÓN (municipio vs. promedio departamental) ====================
function calcularPromedioDepartamental(partido) {
    if (!currentPartidoData) return 0;
    const totalesPorMunicipio = {};
    let votosPartido = 0;
    currentPartidoData.forEach(row => {
        const mun = normalizarNombre(row['MUNNOMBRE']);
        if (!(mun in totalesPorMunicipio)) totalesPorMunicipio[mun] = row['TOTAL_VOTOS'] || 0;
        if (row['PARNOMBRE'] === partido) votosPartido += row['VOTOS'];
    });
    const votosTotal = Object.values(totalesPorMunicipio).reduce((s, v) => s + v, 0);
    return votosTotal > 0 ? (votosPartido / votosTotal) * 100 : 0;
}

// ==================== ÍNDICE DE COMPETITIVIDAD (VISTA COMPETITIVIDAD) ====================
function cargosConHistoria() {
    const conteo = {};
    Object.values(DATOS_DISPONIBLES).forEach(corps => {
        corps.forEach(c => { conteo[c] = (conteo[c] || 0) + 1; });
    });
    return Object.keys(conteo).filter(c => conteo[c] >= 2);
}

async function calcularCompetitividad(cargo) {
    const anios = Object.entries(DATOS_DISPONIBLES)
        .filter(([, corps]) => corps.includes(cargo))
        .map(([a]) => a)
        .sort();
    const datosPorAnio = await Promise.all(anios.map(a => cargarPartidosPorAnioCorp(a, cargo)));

    const margenesPorMunicipio = {};
    datosPorAnio.forEach(datos => {
        const porMunicipio = {};
        datos.forEach(row => {
            const mun = normalizarNombre(row['MUNNOMBRE']);
            if (!porMunicipio[mun]) porMunicipio[mun] = [];
            porMunicipio[mun].push(row);
        });
        Object.entries(porMunicipio).forEach(([mun, filas]) => {
            if (filas.length < 2) return;
            const ordenados = [...filas].sort((a, b) => b['VOTOS'] - a['VOTOS']);
            const total = ordenados[0]['TOTAL_VOTOS'] || ordenados.reduce((s, r) => s + r['VOTOS'], 0);
            if (!total) return;
            const margen = (ordenados[0]['VOTOS'] - ordenados[1]['VOTOS']) / total;
            if (!margenesPorMunicipio[mun]) margenesPorMunicipio[mun] = [];
            margenesPorMunicipio[mun].push(margen);
        });
    });

    const promedioPorMunicipio = {};
    Object.entries(margenesPorMunicipio).forEach(([mun, lista]) => {
        promedioPorMunicipio[mun] = lista.reduce((s, m) => s + m, 0) / lista.length;
    });
    return promedioPorMunicipio;
}

// ==================== DATOS COMPARACIÓN ====================
function obtenerDatosComparacion(tipo, valor) {
    const datos = {};
    const source = tipo === 'partido' ? currentPartidoData : currentCandidatoData;
    const campo  = tipo === 'partido' ? 'PARNOMBRE' : 'CANNOMBRE';
    source.forEach(row => {
        if (row[campo] === valor) {
            const mun = normalizarNombre(row['MUNNOMBRE']);
            datos[mun] = (datos[mun] || 0) + row['VOTOS'];
        }
    });
    return datos;
}
