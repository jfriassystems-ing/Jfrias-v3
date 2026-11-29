// js/proyecto.js - OPTIMIZADO con soporte CMS
import { obtenerProyectosActivos, obtenerConfigPagina } from './supabase-public.js';

let proyectosCache = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000;

async function aplicarCMS() {
    try {
        const config = await obtenerConfigPagina('proyecto');
        if (!config || !config.secciones) return;

        config.secciones.forEach(sec => {
            if (sec.tipo === 'texto' || sec.tipo === 'html') {
                const el = document.querySelector(`[data-cms="${sec.clave}"]`);
                if (el) el.innerHTML = sec.valor;
            } else if (sec.tipo === 'imagen') {
                const img = document.querySelector(`img[data-cms="${sec.clave}"]`);
                if (img) img.src = sec.valor;
            }
        });
    } catch (err) {
        console.warn('CMS no disponible para proyecto:', err.message);
    }
}

async function cargarProyectos() {
    const grid = document.getElementById('grid-proyectos');
    if (!grid) return;

    if (proyectosCache && (Date.now() - cacheTimestamp < CACHE_TTL)) {
        renderizarProyectos(proyectosCache, grid);
        return;
    }

    grid.innerHTML = '<p style="color: var(--text-muted); text-align: center; width: 100%;">Cargando proyectos...</p>';

    try {
        const data = await obtenerProyectosActivos(20);
        proyectosCache = data;
        cacheTimestamp = Date.now();
        renderizarProyectos(data, grid);
    } catch (err) {
        console.error('Error:', err);
        grid.innerHTML = '<p style="color: var(--text-muted); text-align: center; width: 100%;">Error al cargar proyectos.</p>';
    }
}

function renderizarProyectos(data, grid) {
    if (!data || data.length === 0) {
        grid.innerHTML = '<p style="color: var(--text-muted); text-align: center; width: 100%;">No hay proyectos guardados aún.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();

    data.forEach(p => {
        const card = document.createElement('div');
        card.className = 'proyecto-card';

        let mediaHTML = '';
        if (p.youtube_id) {
            mediaHTML = `<div style="width: 100%; aspect-ratio: 16/9; background: #000;">
                <iframe src="https://www.youtube.com/embed/${encodeURIComponent(p.youtube_id)}" 
                        style="width:100%; height:100%; border:none;" 
                        loading="lazy"
                        allowfullscreen>
                </iframe>
            </div>`;
        } else if (p.imagen_portada) {
            mediaHTML = `<img src="${p.imagen_portada}" alt="${escapeHtml(p.titulo)}" class="proyecto-img" loading="lazy">`;
        } else {
            mediaHTML = '<div class="proyecto-img-placeholder"><i class="fa-solid fa-code"></i></div>';
        }

        card.innerHTML = `
            ${mediaHTML}
            <div class="proyecto-info">
                <h3>${escapeHtml(p.titulo)}</h3>
                <p>${escapeHtml(p.descripcion || '')}</p>
            </div>
        `;

        fragment.appendChild(card);
    });

    grid.innerHTML = '';
    grid.appendChild(fragment);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', async () => {
    await aplicarCMS();
    await cargarProyectos();
});