// app.js - Shell SPA optimizado
import { obtenerConfigPagina } from './js/supabase-public.js';

const archivos = {
    'home': 'home.html', 'sobre-mi': 'sobre-mi.html', 'sistemas': 'sistemas.html',
    'desarrollo': 'desarrollo.html', 'bases-datos': 'bases-datos.html', 'proyecto': 'proyecto.html',
    'contacto': 'contacto.html', 'cotizar': 'Frm-cotizar.html'
};

const cssEspecificos = {
    'home': 'home.css', 'sobre-mi': 'sobre-mi.css', 'sistemas': 'sistemas.css',
    'desarrollo': 'desarrollo.css', 'bases-datos': 'bases-datos.css', 'proyecto': 'proyecto.css',
    'contacto': 'contacto.css', 'cotizar': 'Frm-cotizar.css'
};

const jsFiles = {
    'home': 'js/home.js', 'sobre-mi': 'js/sobre-mi.js', 'sistemas': 'js/sistemas.js',
    'desarrollo': 'js/desarrollo.js', 'bases-datos': 'js/bases-datos.js', 'proyecto': 'js/proyecto.js',
    'contacto': 'js/contacto.js', 'cotizar': 'js/Frm-cotizar.js'
};

const titulos = {
    'home': 'Inicio | JfriasSystems', 'sobre-mi': 'Sobre Mí | JfriasSystems', 'sistemas': 'Sistemas | JfriasSystems',
    'desarrollo': 'Desarrollo | JfriasSystems', 'bases-datos': 'Bases de Datos | JfriasSystems', 'proyecto': 'Proyecto | JfriasSystems',
    'contacto': 'Contacto | JfriasSystems', 'cotizar': 'Cotizar | JfriasSystems'
};

const cache = {
    html: {},
    css: {},
    config: {},
    scripts: {}
};

function redLenta() {
    const conn = navigator.connection;
    if (!conn) return false;
    return conn.saveData || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

function cargarCSS(pagina) {
    if (!document.querySelector('link[href="estilos.css"]')) {
        const linkGlobal = document.createElement('link');
        linkGlobal.rel = 'stylesheet';
        linkGlobal.href = 'estilos.css';
        document.head.appendChild(linkGlobal);
    }

    const cssFile = cssEspecificos[pagina];
    if (!cssFile || cache.css[pagina]) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `css/${cssFile}`;
    link.setAttribute('data-page', pagina);
    link.onload = () => { cache.css[pagina] = true; };
    document.head.appendChild(link);
}

async function cargarPagina(nombrePagina) {
    window.history.pushState({ page: nombrePagina }, '', `?page=${nombrePagina}`);

    const main = document.getElementById('contenido');
    const archivo = archivos[nombrePagina];

    if (!archivo) {
        main.innerHTML = '<div class="error" style="text-align:center;padding:3rem;">Página no encontrada</div>';
        return;
    }

    if (!cache.html[nombrePagina]) {
        main.innerHTML = '<div class="loader" style="text-align:center;padding:3rem;color:var(--text-muted);">Cargando...</div>';
    }

    cargarCSS(nombrePagina);

    try {
        let html;

        if (cache.html[nombrePagina]) {
            html = cache.html[nombrePagina];
        } else {
            const response = await fetch(`page/${archivo}`);
            if (!response.ok) throw new Error(`No se pudo cargar ${archivo}`);
            html = await response.text();

            let config;
            if (cache.config[nombrePagina] !== undefined) {
                config = cache.config[nombrePagina];
            } else {
                config = await obtenerConfigPagina(nombrePagina);
                cache.config[nombrePagina] = config;
            }

            if (config && config.secciones && config.secciones.length > 0) {
                config.secciones.forEach(sec => {
                    if (sec.tipo === 'texto' || sec.tipo === 'html') {
                        const regex = new RegExp(`(<[^>]+data-cms="${sec.clave}"[^>]*>)(.*?)(</[^>]+>)`, 'gs');
                        html = html.replace(regex, `$1${sec.valor}$3`);
                    } else if (sec.tipo === 'imagen') {
                        const imgRegex = new RegExp(`<img([^>]+)data-cms="${sec.clave}"([^>]*)>`, 'g');
                        html = html.replace(imgRegex, `<img$1 src="${sec.valor}"$2>`);
                    }
                });
            }

            cache.html[nombrePagina] = html;
        }

        main.innerHTML = html;
        document.title = titulos[nombrePagina] || 'JfriasSystems';

        document.querySelectorAll('[data-s]').forEach(link => {
            link.classList.toggle('activo', link.getAttribute('data-s') === nombrePagina);
        });

        conectarEventosInternos();
        
        // Retraso para asegurar que el HTML inyectado ya esté en el DOM antes de cargar el script
        setTimeout(() => {
            ejecutarScriptEspecifico(nombrePagina);
        }, 100);

        if (!redLenta()) {
            precargarPaginasRelacionadas(nombrePagina);
        }

    } catch (error) {
        console.error('Error:', error);
        main.innerHTML = '<div class="error" style="text-align:center;padding:3rem;">Error al cargar la página.</div>';
    }
}

function precargarPaginasRelacionadas(paginaActual) {
    const relaciones = {
        'home': ['sobre-mi', 'proyecto', 'contacto'],
        'sobre-mi': ['proyecto', 'contacto', 'sistemas'],
        'sistemas': ['desarrollo', 'bases-datos', 'contacto'],
        'desarrollo': ['bases-datos', 'proyecto', 'contacto'],
        'bases-datos': ['desarrollo', 'proyecto', 'contacto'],
        'proyecto': ['contacto', 'sobre-mi'],
        'contacto': ['cotizar', 'home'],
        'cotizar': ['contacto', 'home']
    };

    const paginas = relaciones[paginaActual] || [];

    const precargar = () => {
        paginas.forEach(pagina => {
            if (!cache.html[pagina] && archivos[pagina]) {
                fetch(`page/${archivos[pagina]}`)
                    .then(r => r.text())
                    .then(html => { cache.html[pagina] = html; })
                    .catch(() => {});
            }
            if (!cache.css[pagina] && cssEspecificos[pagina]) {
                const link = document.createElement('link');
                link.rel = 'preload';
                link.as = 'style';
                link.href = `css/${cssEspecificos[pagina]}`;
                document.head.appendChild(link);
            }
        });
    };

    if ('requestIdleCallback' in window) {
        requestIdleCallback(precargar);
    } else {
        setTimeout(precargar, 2000);
    }
}

function conectarBotonesCTA() {
    document.querySelectorAll('.btn-cta-premium').forEach(btn => {
        btn.removeEventListener('click', manejadorClickCta);
        btn.addEventListener('click', manejadorClickCta);
    });
}

function manejadorClickCta(e) {
    e.preventDefault();
    e.stopPropagation();
    cargarPagina('cotizar');
}

function ejecutarScriptEspecifico(pagina) {
    const jsFile = jsFiles[pagina];
    if (!jsFile) return;
    if (cache.scripts[pagina]) return;

    const scriptExistente = document.querySelector(`script[data-page="${pagina}"]`);
    if (scriptExistente) scriptExistente.remove();

    const script = document.createElement('script');
    script.src = jsFile;
    script.type = 'module';
    script.setAttribute('data-page', pagina);
    script.onload = () => { cache.scripts[pagina] = true; };
    document.body.appendChild(script);
}

function manejarCV(e) { window.open('docs/cv-julio-frias.pdf', '_blank', 'noopener'); }

function manejadorClick(e) {
    const link = e.target.closest('[data-s]');
    if (!link || (link.href && link.href.startsWith('mailto:'))) return;
    e.preventDefault();
    const pagina = link.getAttribute('data-s');
    if (pagina) cargarPagina(pagina);
}

function manejadorClickMovil(e) {
    e.preventDefault();
    const link = e.target.closest('a');
    if (!link) return;
    const pagina = link.getAttribute('data-s');
    if (pagina) {
        cargarPagina(pagina);
        document.querySelectorAll('.group a, .fixed').forEach(el => el.classList.remove('activo'));
        link.classList.add('activo');
    }
}

function conectarBotonesMoviles() {
    document.querySelectorAll('.group a, .fixed').forEach(btn => {
        btn.removeEventListener('click', manejadorClickMovil);
        btn.addEventListener('click', manejadorClickMovil);
    });
}

function conectarEventosInternos() {
    document.querySelectorAll('[data-s]').forEach(btn => {
        if (!btn.closest('.sidebar-nav') && !btn.closest('.group') && !btn.closest('.fixed')) {
            btn.removeEventListener('click', manejadorClick);
            btn.addEventListener('click', manejadorClick);
        }
    });
    document.querySelectorAll('.sidebar-nav [data-s]').forEach(btn => {
        btn.removeEventListener('click', manejadorClick);
        btn.addEventListener('click', manejadorClick);
    });

    const btnCtaSidebar = document.querySelector('.main-sidebar .btn-cta-premium');
    if (btnCtaSidebar) {
        btnCtaSidebar.removeEventListener('click', manejadorClickCta);
        btnCtaSidebar.addEventListener('click', manejadorClickCta);
    }

    conectarBotonesCTA();
    conectarBotonesMoviles();

    const btnCV = document.querySelector('.btn-cv');
    if (btnCV) {
        btnCV.removeEventListener('click', manejarCV);
        btnCV.addEventListener('click', manejarCV);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    let paginaInicial = urlParams.get('page');

    if (!paginaInicial) {
        const path = window.location.pathname.replace(/^\/|\/$/g, '');
        const mapaPaths = {
            '': 'home', 'home': 'home', 'sobre-mi': 'sobre-mi', 'sistemas': 'sistemas',
            'desarrollo': 'desarrollo', 'bases-datos': 'bases-datos', 'proyecto': 'proyecto',
            'contacto': 'contacto', 'cotizar': 'cotizar'
        };
        paginaInicial = mapaPaths[path] || 'home';
    }

    cargarPagina(paginaInicial);
    conectarToggleMovil();
});

window.addEventListener('popstate', (e) => {
    if (e.state && e.state.page) {
        cargarPagina(e.state.page);
    }
});

function conectarToggleMovil() {
    const toggleBtn = document.getElementById('btn-toggle');
    if (!toggleBtn) return;

    toggleBtn.removeEventListener('click', manejadorToggle);
    toggleBtn.addEventListener('click', manejadorToggle);
}

function manejadorToggle(e) {
    e.preventDefault();
    e.stopPropagation();

    const group1 = document.getElementById('group-1');
    const group2 = document.getElementById('group-2');
    if (!group1 || !group2) return;

    group1.classList.toggle('active');
    group2.classList.toggle('active');
}