// ==================== METODOLOGÍA ====================
// Abre el <dialog id="metodologia"> desde la barra superior y el pie. El
// enlace #metodologia lo abre directamente (útil para compartir o citar).
(() => {
    const dlg = document.getElementById('metodologia');
    if (!dlg) return;
    const abrir = () => { if (!dlg.open) dlg.showModal(); };
    const cerrar = () => dlg.close();
    document.querySelectorAll('[data-met-abrir]').forEach(b => b.addEventListener('click', abrir));
    dlg.querySelector('[data-met-cerrar]')?.addEventListener('click', cerrar);
    // Clic fuera del contenido (en el fondo) cierra
    dlg.addEventListener('click', e => { if (e.target === dlg) cerrar(); });
    if (location.hash === '#metodologia') abrir();
})();
