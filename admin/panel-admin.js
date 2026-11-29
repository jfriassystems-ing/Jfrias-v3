// admin/panel-admin.js - COMPLETO
import { supabase } from '../js/supabase-client.js';
import {
    getTickets, updateTicketStatus, deleteTicket,
    getClientes, createCliente, deleteCliente,
    getServicios, createServicio, deleteServicio,
    getFacturas, getFacturaById, createFactura, updateFacturaEstado, deleteFactura,
    generarNCF
} from '../js/supabase-client.js';

// ========== VARIABLES GLOBALES ==========
let ticketsData = [];
let currentPage = 1;
const itemsPerPage = 10;
let currentChart = null;
let itemsFactura = [];

// ========== UTILIDADES ==========
function mostrarToast(mensaje, tipo = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = mensaje;
    toast.classList.toggle('toast-error', tipo === 'error');
    toast.style.display = 'block';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);
}

function formatearFecha(fechaISO) {
    if (!fechaISO) return '-';
    const fecha = new Date(fechaISO);
    return fecha.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function sanitize(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[m]));
}

const $ = (id) => document.getElementById(id);

// ========== AUTENTICACIÓN ==========
async function verificarAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        window.location.replace('login.html');
        return false;
    }
    $('user-name').textContent = session.user.email;
    return true;
}

async function cerrarSesion() {
    await supabase.auth.signOut();
    window.location.replace('login.html');
}

supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
        window.location.replace('login.html');
    }
});

// ========== TICKETS ==========
async function cargarTickets() {
    try {
        ticketsData = await getTickets();
        return ticketsData;
    } catch (err) {
        mostrarToast('Error al cargar tickets', 'error');
        return [];
    }
}

function actualizarEstadisticas() {
    $('total-tickets').textContent = ticketsData.length;
    $('recibidos').textContent = ticketsData.filter(t => t.estado === 'recibido').length;
    $('leidos').textContent = ticketsData.filter(t => t.estado === 'leido').length;
    $('respondidos').textContent = ticketsData.filter(t => t.estado === 'respondido').length;
    $('badge-pendientes').textContent = ticketsData.filter(t => t.estado === 'recibido').length;
}

function renderizarGrafico() {
    const ctx = $('stats-chart')?.getContext('2d');
    if (!ctx || typeof Chart === 'undefined') return;
    const ticketsPorMes = {};
    ticketsData.forEach(t => {
        const f = new Date(t.created_at);
        const key = `${f.getFullYear()}-${f.getMonth() + 1}`;
        ticketsPorMes[key] = (ticketsPorMes[key] || 0) + 1;
    });
    const meses = Object.keys(ticketsPorMes).sort();
    if (currentChart) currentChart.destroy();
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: meses,
            datasets: [{ label: 'Tickets', data: meses.map(m => ticketsPorMes[m]), borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.4, fill: true }]
        },
        options: { responsive: true, maintainAspectRatio: true }
    });
}

function renderizarTabla() {
    const tbody = $('tabla-tickets');
    if (!tbody) return;
    const filtro = $('filtro-estado').value;
    const busqueda = $('buscar-ticket').value.toLowerCase();

    let filtrados = [...ticketsData];
    if (filtro !== 'todos') filtrados = filtrados.filter(t => t.estado === filtro);
    if (busqueda) filtrados = filtrados.filter(t =>
        (t.nombre?.toLowerCase().includes(busqueda)) ||
        (t.email?.toLowerCase().includes(busqueda)) ||
        (t.codigo_ticket?.toLowerCase().includes(busqueda))
    );

    const totalPages = Math.ceil(filtrados.length / itemsPerPage);
    const start = (currentPage - 1) * itemsPerPage;
    const paginados = filtrados.slice(start, start + itemsPerPage);

    if (paginados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="loader">No hay tickets</td></tr>';
    } else {
        tbody.innerHTML = paginados.map(t => `
            <tr class="ticket-row" data-id="${Number(t.id)}">
                <td><strong>${sanitize(t.codigo_ticket)}</strong></td>
                <td>${formatearFecha(t.created_at)}</td>
                <td><span class="status-badge status-${sanitize(t.estado)}">${sanitize(t.estado)}</span></td>
                <td>${sanitize(t.nombre)}</td>
                <td>${sanitize(t.email)}</td>
                <td>${sanitize(t.tipo_proyecto)}</td>
                <td>${sanitize(t.presupuesto || 'N/A')}</td>
            </tr>
        `).join('');
    }

    const paginacionDiv = $('paginacion');
    if (paginacionDiv) {
        paginacionDiv.innerHTML = totalPages > 1 ? Array.from({ length: totalPages }, (_, i) =>
            `<button class="page-btn ${i + 1 === currentPage ? 'active' : ''}" data-page="${i + 1}">${i + 1}</button>`
        ).join('') : '';
        document.querySelectorAll('.page-btn').forEach(btn => {
            btn.onclick = () => { currentPage = parseInt(btn.dataset.page); renderizarTabla(); };
        });
    }

    document.querySelectorAll('.ticket-row').forEach(row => {
        row.onclick = () => {
            const ticket = ticketsData.find(t => t.id === parseInt(row.dataset.id));
            if (ticket) abrirModalTicket(ticket);
        };
    });
}

function abrirModalTicket(ticket) {
    const modal = $('modal-detalle');
    $('modal-body').innerHTML = `
        <div class="detail-field"><label>Código:</label><p><strong>${sanitize(ticket.codigo_ticket)}</strong></p></div>
        <div class="detail-field"><label>Estado:</label><p><span class="status-badge status-${sanitize(ticket.estado)}">${sanitize(ticket.estado)}</span></p></div>
        <div class="detail-field"><label>Cliente:</label><p>${sanitize(ticket.nombre)}</p></div>
        <div class="detail-field"><label>Email:</label><p>${sanitize(ticket.email)}</p></div>
        <div class="detail-field"><label>Teléfono:</label><p>${sanitize(ticket.telefono || 'N/A')}</p></div>
        <div class="detail-field"><label>Tipo:</label><p>${sanitize(ticket.tipo_proyecto)}</p></div>
        <div class="detail-field"><label>Descripción:</label><p>${sanitize(ticket.descripcion)}</p></div>
    `;
    modal.style.display = 'flex';

    $('modal-wa').onclick = () => {
        const phone = (ticket.telefono || '').replace(/\D/g, '');
        if (!/^\d{7,15}$/.test(phone)) {
            mostrarToast('Teléfono inválido', 'error');
            return;
        }
        const mensaje = encodeURIComponent(`Hola ${ticket.nombre || ''}`);
        window.open(`https://wa.me/${phone}?text=${mensaje}`, '_blank', 'noopener');
    };
    $('modal-leer').onclick = async () => {
        try {
            await updateTicketStatus(ticket.id, 'leido');
            cerrarModal();
            await refreshData();
            mostrarToast('Marcado como leído');
        } catch (err) {
            mostrarToast('Error al actualizar', 'error');
        }
    };
    $('modal-eliminar').onclick = async () => {
        if (!confirm('¿Eliminar ticket?')) return;
        try {
            await deleteTicket(ticket.id);
            cerrarModal();
            await refreshData();
            mostrarToast('Ticket eliminado');
        } catch (err) {
            mostrarToast('Error al eliminar', 'error');
        }
    };
}

function cerrarModal() {
    $('modal-detalle').style.display = 'none';
}

async function refreshData() {
    await cargarTickets();
    actualizarEstadisticas();
    renderizarGrafico();
    renderizarTabla();
}

// ========== FACTURACIÓN ==========
async function loadClientesFact() {
    try {
        const data = await getClientes();
        $('fact-total-clientes').innerText = data.length;
        const tbody = $('tabla-clientes-fact');
        if (tbody) {
            tbody.innerHTML = data.map(c => `
                <tr>
                    <td>${Number(c.id)}</td><td>${sanitize(c.nombre)}</td><td>${sanitize(c.email)}</td>
                    <td>${sanitize(c.telefono || '-')}</td><td>${sanitize(c.rnc_cedula || '-')}</td>
                    <td>${sanitize(c.tipo_contribuyente)}</td>
                    <td><button class="btn-danger" onclick="deleteClienteFact(${Number(c.id)})">🗑️</button></td>
                </tr>
            `).join('');
        }
        const select = $('fact-cliente');
        if (select) {
            select.innerHTML = '<option value="">Seleccione cliente...</option>' + data.map(c =>
                `<option value="${Number(c.id)}">${sanitize(c.nombre)} - ${sanitize(c.rnc_cedula || '')}</option>`
            ).join('');
        }
    } catch (err) {
        mostrarToast('Error al cargar clientes', 'error');
    }
}

async function loadServiciosFact() {
    try {
        const data = await getServicios();
        $('fact-total-servicios').innerText = data.length;
        const tbody = $('tabla-servicios-fact');
        if (tbody) {
            tbody.innerHTML = data.map(s => `
                <tr>
                    <td>${Number(s.id)}</td><td>${sanitize(s.tipo)}</td><td>${sanitize(s.codigo || '-')}</td>
                    <td>${sanitize(s.nombre)}</td><td>${sanitize(s.descripcion || '-')}</td>
                    <td>$${parseFloat(s.precio || 0).toFixed(2)}</td><td>${Number(s.itbis_tasa) || 0}%</td>
                    <td><button class="btn-danger" onclick="deleteServicioFact(${Number(s.id)})">🗑️</button></td>
                </tr>
            `).join('');
        }
    } catch (err) {
        mostrarToast('Error al cargar servicios', 'error');
    }
}

async function loadFacturasFact() {
    try {
        const data = await getFacturas();
        $('fact-total-facturas').innerText = data.length;
        let totalFacturado = 0;
        const tbody = $('tabla-facturas-fact');
        if (tbody) {
            tbody.innerHTML = data.map(f => {
                totalFacturado += parseFloat(f.total || 0);
                const nombre = f.clientes?.nombre || '-';
                return `
                    <tr>
                        <td>${sanitize(f.ncf || '-')}</td><td>${sanitize(nombre)}</td>
                        <td>${formatearFecha(f.created_at)}</td>
                        <td>$${parseFloat(f.subtotal || 0).toFixed(2)}</td>
                        <td>$${parseFloat(f.itbis || 0).toFixed(2)}</td>
                        <td><strong>$${parseFloat(f.total || 0).toFixed(2)}</strong></td>
                        <td>
                            <select class="estado-factura form-input" data-id="${Number(f.id)}">
                                <option value="PENDIENTE" ${f.estatus === 'PENDIENTE' ? 'selected' : ''}>PENDIENTE</option>
                                <option value="PAGADA" ${f.estatus === 'PAGADA' ? 'selected' : ''}>PAGADA</option>
                                <option value="ANULADA" ${f.estatus === 'ANULADA' ? 'selected' : ''}>ANULADA</option>
                            </select>
                        </td>
                        <td>
                            <button class="btn-danger" onclick="eliminarFactura(${Number(f.id)})">🗑️</button>
                            <button class="btn-primary" onclick="abrirPrintFactura(${Number(f.id)})" style="padding:4px 8px;">🖨️</button>
                        </td>
                    </tr>
                `;
            }).join('');
        }
        $('fact-total-facturado').innerText = `$${totalFacturado.toFixed(2)}`;
    } catch (err) {
        mostrarToast('Error al cargar facturas', 'error');
    }
}

// ========== CMS ==========
let proyectosCacheAdmin = [];

async function cargarProyectosCMS() {
    const { data } = await supabase.from('proyectos').select('*').order('id', { ascending: false });
    proyectosCacheAdmin = data || [];
    renderizarTablaProyectos();
}

function renderizarTablaProyectos() {
    const tbody = $('tabla-proyectos-cms');
    if (!tbody) return;

    const busqueda = $('buscar-proyecto')?.value.toLowerCase() || '';
    let filtrados = proyectosCacheAdmin;

    if (busqueda) {
        filtrados = filtrados.filter(p => (p.titulo || '').toLowerCase().includes(busqueda));
    }

    if (filtrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="loader">No hay proyectos registrados.</td></tr>';
        return;
    }

    tbody.innerHTML = filtrados.map(p => `
        <tr>
            <td>${Number(p.id)}</td>
            <td>${p.imagen_portada ? `<img src="${sanitize(p.imagen_portada)}" alt="" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px;" loading="lazy">` : '-'}</td>
            <td>${sanitize(p.titulo)}</td>
            <td><code style="background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px;">${sanitize(p.youtube_id || '-')}</code></td>
            <td><input type="checkbox" ${p.activo ? 'checked' : ''} onchange="toggleProyecto(${Number(p.id)}, this.checked)"></td>
            <td><button class="btn-danger" onclick="eliminarProyecto(${Number(p.id)})" style="padding:6px 12px;">🗑️ Eliminar</button></td>
        </tr>
    `).join('');
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

async function subirImagen(file) {
    if (!file) throw new Error('No se seleccionó archivo');
    if (!ALLOWED_MIME.includes(file.type)) throw new Error('Formato no permitido. Usa JPG, PNG, WEBP o GIF.');
    if (file.size > MAX_IMAGE_SIZE) throw new Error('La imagen supera los 5MB.');

    const fileExt = file.name.split('.').pop().toLowerCase();
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `portadas/${fileName}`;

    const { error } = await supabase.storage.from('imagenes-proyectos').upload(filePath, file, { contentType: file.type, upsert: false });
    if (error) throw error;

    const { data } = supabase.storage.from('imagenes-proyectos').getPublicUrl(filePath);
    return { url: data.publicUrl, path: filePath };
}

async function guardarProyecto() {
    const titulo = $('proy-titulo').value.trim();
    let youtube = $('proy-youtube').value.trim();
    const descripcion = $('proy-descripcion').value.trim();
    const file = $('proy-imagen').files[0];

    if (!titulo) return mostrarToast('El título es obligatorio', 'error');

    if (youtube.includes('youtube.com') || youtube.includes('youtu.be')) {
        try {
            const urlParams = new URLSearchParams(new URL(youtube).search);
            youtube = urlParams.get('v') || youtube.split('/').pop().split('?')[0];
        } catch (e) {
            console.warn('No se pudo extraer el ID');
        }
    }

    let imagenUrl = null;
    let filePath = null;

    try {
        if (file) {
            const res = await subirImagen(file);
            imagenUrl = res.url;
            filePath = res.path;
        }

        const { error } = await supabase.from('proyectos').insert([{
            titulo, youtube_id: youtube, descripcion, imagen_portada: imagenUrl, activo: true
        }]);
        if (error) throw error;

        mostrarToast('✅ Proyecto creado');
        $('proy-titulo').value = '';
        $('proy-youtube').value = '';
        $('proy-descripcion').value = '';
        $('proy-imagen').value = '';
        cargarProyectosCMS();
    } catch (err) {
        if (filePath) {
            await supabase.storage.from('imagenes-proyectos').remove([filePath]).catch(() => {});
        }
        mostrarToast('❌ Error al guardar: ' + (err.message || 'desconocido'), 'error');
    }
}

// ========== ITEMS FACTURA ==========
function renderItemsFactura() {
    const tbody = $('tabla-items-fact');
    if (!tbody) return;
    let subtotal = 0;
    const aplicarItbis = $('check-itbis')?.checked !== false;

    tbody.innerHTML = itemsFactura.map((item, i) => {
        subtotal += item.subtotal;
        const itbis = aplicarItbis ? item.itbis : 0;
        const total = aplicarItbis ? item.total : item.subtotal;
        return `
            <tr>
                <td>${sanitize(item.descripcion)}</td>
                <td>
                    <input type="number" class="cantidad-item form-input" value="${Number(item.cantidad)}" min="1" data-index="${i}" style="width:60px;">
                </td>
                <td>$${item.precio_unitario.toFixed(2)}</td>
                <td>$${item.subtotal.toFixed(2)}</td>
                <td>$${itbis.toFixed(2)}</td>
                <td>$${total.toFixed(2)}</td>
                <td><button class="btn-danger" onclick="removeItemFact(${i})">🗑️</button></td>
            </tr>
        `;
    }).join('');

    document.querySelectorAll('.cantidad-item').forEach(input => {
        input.addEventListener('change', function () {
            const index = parseInt(this.dataset.index);
            const nuevaCantidad = parseInt(this.value) || 1;
            if (nuevaCantidad < 1) { this.value = 1; return; }
            const item = itemsFactura[index];
            if (item) {
                item.cantidad = nuevaCantidad;
                item.subtotal = item.precio_unitario * nuevaCantidad;
                item.itbis = item.subtotal * 0.18;
                item.total = item.subtotal + item.itbis;
                renderItemsFactura();
            }
        });
    });

    const itbisTotal = aplicarItbis ? subtotal * 0.18 : 0;
    const totalGeneral = aplicarItbis ? subtotal + itbisTotal : subtotal;
    $('total-sub').textContent = `$${subtotal.toFixed(2)}`;
    $('total-itb').textContent = `$${itbisTotal.toFixed(2)}`;
    $('total-gen').textContent = `$${totalGeneral.toFixed(2)}`;
}

async function cargarServiciosParaSeleccionar() {
    const { data } = await supabase.from('servicios').select('*').eq('activo', true);
    const tbody = $('tabla-items-seleccionar');
    if (!tbody) return;
    tbody.innerHTML = (data || []).map(s => `
        <tr>
            <td>${sanitize(s.codigo || '-')}</td>
            <td>${sanitize(s.nombre)}</td>
            <td>${sanitize(s.descripcion || '-')}</td>
            <td>$${parseFloat(s.precio || 0).toFixed(2)}</td>
            <td><input type="checkbox" class="checkbox-seleccionar" data-id="${Number(s.id)}" data-nombre="${sanitize(s.nombre)}" data-precio="${Number(s.precio) || 0}"></td>
        </tr>
    `).join('');
}

// ========== IMPRESIÓN ==========
window.abrirPrintFactura = async function (facturaId) {
    try {
        const facturaData = await getFacturaById(facturaId);
        if (!facturaData) return mostrarToast('❌ Error al cargar', 'error');
        const modal = $('modal-print-factura');
        const body = $('print-body');

        body.innerHTML = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 100%; padding: 10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #1a2a3a; padding-bottom:15px; margin-bottom:20px;">
                    <div><h1 style="margin:0; font-size:28px; color:#1a2a3a;">JFriasSystems.do</h1><p style="margin:3px 0; font-size:11px; color:#666;">RNC: 40242884852</p></div>
                    <div style="text-align:right;"><div style="background:#1a2a3a; color:white; padding:8px 20px; border-radius:4px; display:inline-block;"><span style="font-size:12px;">FACTURA</span><span style="font-size:18px; font-weight:700; display:block;">${sanitize(facturaData.ncf)}</span></div></div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; background:#f8f9fa; padding:15px; border-radius:8px; margin-bottom:20px;">
                    <div><p style="margin:0; font-size:10px; color:#999;">Cliente</p><p style="margin:3px 0; font-size:14px; font-weight:600;">${sanitize(facturaData.nombre_cliente || '-')}</p></div>
                    <div style="text-align:right;"><p style="margin:0; font-size:10px; color:#999;">Fecha</p><p style="margin:3px 0; font-size:14px; font-weight:600;">${formatearFecha(facturaData.created_at)}</p></div>
                </div>
                <table style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:20px;">
                    <thead><tr style="background:#1a2a3a; color:white;"><th style="padding:12px; text-align:left;">Descripción</th><th style="padding:12px; text-align:center;">Cant</th><th style="padding:12px; text-align:right;">Precio</th><th style="padding:12px; text-align:right;">Total</th></tr></thead>
                    <tbody>${(facturaData.items || []).map((item, i) => `<tr style="${i % 2 === 0 ? 'background:#fafafa;' : 'background:white;'}"><td style="padding:10px; border-bottom:1px solid #eee;">${sanitize(item.descripcion)}</td><td style="padding:10px; text-align:center;">${Number(item.cantidad)}</td><td style="padding:10px; text-align:right;">$${parseFloat(item.precio_unitario || 0).toFixed(2)}</td><td style="padding:10px; text-align:right; font-weight:600;">$${parseFloat(item.total || 0).toFixed(2)}</td></tr>`).join('')}</tbody>
                </table>
                <div style="display:flex; justify-content:flex-end;"><div style="width:280px;">
                    <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #eee; font-size:13px;"><span>Subtotal</span><span>$${parseFloat(facturaData.subtotal || 0).toFixed(2)}</span></div>
                    <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #eee; font-size:13px;"><span>ITBIS (18%)</span><span>$${parseFloat(facturaData.itbis || 0).toFixed(2)}</span></div>
                    <div style="display:flex; justify-content:space-between; padding:12px 0; font-size:18px; font-weight:700; border-top:3px solid #1a2a3a;"><span>TOTAL</span><span>$${parseFloat(facturaData.total || 0).toFixed(2)}</span></div>
                </div></div>
            </div>
        `;
        modal.style.display = 'flex';
    } catch (error) {
        mostrarToast('❌ Error al cargar factura', 'error');
    }
};

window.imprimirFactura = function () {
    const contenido = $('print-body').innerHTML;
    const ventana = window.open('', '_blank', 'noopener');
    ventana.document.write(`<html><head><title>Factura</title></head><body style="font-family:Arial; padding:20px;">${contenido}</body></html>`);
    ventana.document.close();
    ventana.print();
};

// ========== EVENTOS GLOBALES ==========
window.deleteClienteFact = async (id) => {
    if (!confirm('¿Eliminar cliente?')) return;
    try {
        await deleteCliente(id);
        loadClientesFact();
        mostrarToast('Cliente eliminado');
    } catch (err) { mostrarToast('Error al eliminar', 'error'); }
};

window.deleteServicioFact = async (id) => {
    if (!confirm('¿Desactivar servicio?')) return;
    try {
        await deleteServicio(id);
        loadServiciosFact();
        mostrarToast('Servicio desactivado');
    } catch (err) { mostrarToast('Error al desactivar', 'error'); }
};

window.eliminarFactura = async (id) => {
    if (!confirm('¿Eliminar factura?')) return;
    try {
        await deleteFactura(id);
        loadFacturasFact();
        mostrarToast('Factura eliminada');
    } catch (err) { mostrarToast('Error al eliminar', 'error'); }
};

window.removeItemFact = (i) => { itemsFactura.splice(i, 1); renderItemsFactura(); };
window.toggleProyecto = async (id, activo) => {
    await supabase.from('proyectos').update({ activo }).eq('id', id);
    mostrarToast(activo ? 'Proyecto activado' : 'Proyecto desactivado');
};
window.eliminarProyecto = async (id) => {
    if (!confirm('¿Eliminar este proyecto?')) return;
    await supabase.from('proyectos').delete().eq('id', id);
    cargarProyectosCMS();
    mostrarToast('Proyecto eliminado');
};

// ========== INIT ==========
function initTickets() {
    $('filtro-estado')?.addEventListener('change', () => { currentPage = 1; renderizarTabla(); });
    $('buscar-ticket')?.addEventListener('input', () => { currentPage = 1; renderizarTabla(); });
    $('btn-refresh-stats')?.addEventListener('click', refreshData);
}

function initFacturacion() {
    $('btn-save-cliente')?.addEventListener('click', async () => {
        try {
            await createCliente({
                nombre: $('cli-nombre').value,
                email: $('cli-email').value,
                telefono: $('cli-telefono').value,
                rnc_cedula: $('cli-rnc').value,
                tipo_contribuyente: $('cli-tipo').value
            });
            loadClientesFact();
            mostrarToast('Cliente guardado');
        } catch (err) { mostrarToast('Error al guardar cliente', 'error'); }
    });

    $('btn-save-servicio')?.addEventListener('click', async () => {
        try {
            await createServicio({
                tipo: $('serv-tipo').value,
                codigo: `SERV-${Date.now().toString().slice(-4)}`,
                nombre: $('serv-nombre').value,
                descripcion: $('serv-descripcion').value,
                precio: parseFloat($('serv-precio').value) || 0,
                itbis_tasa: parseFloat($('serv-itbis').value) || 0
            });
            loadServiciosFact();
            mostrarToast('Servicio guardado');
            $('serv-nombre').value = '';
            $('serv-precio').value = '';
        } catch (err) { mostrarToast('Error al guardar servicio', 'error'); }
    });

    $('btn-gen-ncf')?.addEventListener('click', async () => {
        const tipo = $('fact-tipo-ncf').value;
        $('fact-ncf').value = await generarNCF(tipo);
        mostrarToast('NCF generado');
    });

    $('btn-add-item')?.addEventListener('click', function () {
        const seccion = $('seccion-agregar-items');
        if (seccion.style.display === 'none' || seccion.style.display === '') {
            seccion.style.display = 'block';
            cargarServiciosParaSeleccionar();
        } else {
            seccion.style.display = 'none';
            $('tabla-items-seleccionar').innerHTML = '';
        }
    });

    $('btn-create-factura')?.addEventListener('click', async () => {
        const clienteId = $('fact-cliente')?.value;
        const ncf = $('fact-ncf')?.value;
        const tipoNCF = $('fact-tipo-ncf')?.value || 'B01';
        const aplicarItbis = $('check-itbis')?.checked !== false;

        if (!clienteId) return mostrarToast('❌ Seleccione un cliente', 'error');
        if (!ncf) return mostrarToast('❌ Genere un NCF', 'error');
        if (itemsFactura.length === 0) return mostrarToast('❌ Agregue un item', 'error');

        try {
            const itemsParaFactura = itemsFactura.map(item => ({
                servicio_id: item.servicio_id || null,
                descripcion: item.descripcion,
                cantidad: item.cantidad,
                precio_unitario: item.precio_unitario,
                subtotal: item.subtotal,
                tasa_itbis: aplicarItbis ? 18 : 0,
                itbis: aplicarItbis ? item.itbis : 0,
                total: aplicarItbis ? item.total : item.subtotal
            }));

            await createFactura({
                cliente_id: parseInt(clienteId),
                tipo_ncf: tipoNCF,
                items: itemsParaFactura
            });

            mostrarToast(`✅ Factura creada: ${ncf}`);
            itemsFactura = [];
            renderItemsFactura();
            $('fact-ncf').value = '';
            $('fact-cliente').value = '';
            $('seccion-agregar-items').style.display = 'none';
            loadFacturasFact();
        } catch (err) {
            mostrarToast('❌ Error al crear factura: ' + err.message, 'error');
        }
    });

    $('check-itbis')?.addEventListener('change', renderItemsFactura);

    $('tabla-items-seleccionar')?.addEventListener('change', function (e) {
        if (e.target.classList.contains('checkbox-seleccionar')) {
            const checkbox = e.target;
            const id = parseInt(checkbox.dataset.id);
            const nombre = checkbox.dataset.nombre;
            const precio = parseFloat(checkbox.dataset.precio);

            if (checkbox.checked) {
                const existe = itemsFactura.some(item => item.servicio_id === id);
                if (existe) {
                    mostrarToast('⚠️ Ya está agregado', 'error');
                    checkbox.checked = false;
                    return;
                }
                const itbis = precio * 0.18;
                itemsFactura.push({
                    descripcion: nombre, cantidad: 1, precio_unitario: precio,
                    subtotal: precio, itbis, total: precio + itbis, servicio_id: id
                });
                mostrarToast(`✅ ${nombre} agregado`);
                checkbox.checked = false;
            }
            renderItemsFactura();
        }
    });

    $('tabla-facturas-fact')?.addEventListener('change', async function (e) {
        if (e.target.classList.contains('estado-factura')) {
            const id = parseInt(e.target.dataset.id);
            const estado = e.target.value;
            try {
                await updateFacturaEstado(id, estado);
                mostrarToast('✅ Estado actualizado');
                loadFacturasFact();
            } catch (err) { mostrarToast('Error al actualizar estado', 'error'); }
        }
    });

    document.querySelectorAll('.tab-fact').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-fact').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-fact-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            $(`tab-${btn.dataset.tab}`)?.classList.add('active');
            if (btn.dataset.tab === 'clientes') loadClientesFact();
            if (btn.dataset.tab === 'servicios') loadServiciosFact();
            if (btn.dataset.tab === 'facturas') loadFacturasFact();
        });
    });
}

function initCMS() {
    $('btn-save-proyecto')?.addEventListener('click', guardarProyecto);
    $('buscar-proyecto')?.addEventListener('input', renderizarTablaProyectos);
}

function initNav() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            document.querySelectorAll('.content-section').forEach(sec => sec.classList.remove('active'));
            const section = item.dataset.section;
            $(`${section}-section`)?.classList.add('active');

            if (section === 'dashboard') renderizarGrafico();
            if (section === 'cms') cargarProyectosCMS();
        });
    });
}

function initLogout() {
    $('btn-logout')?.addEventListener('click', cerrarSesion);
    $('btn-print')?.addEventListener('click', () => window.imprimirFactura());
    $('btn-close-print')?.addEventListener('click', () => {
        $('modal-print-factura').style.display = 'none';
    });
    document.querySelector('#modal-detalle .modal-close')?.addEventListener('click', cerrarModal);
    document.querySelector('#modal-print-factura .modal-close')?.addEventListener('click', () => {
        $('modal-print-factura').style.display = 'none';
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    const isAuth = await verificarAuth();
    if (!isAuth) return;

    initTickets();
    initFacturacion();
    initCMS();
    initNav();
    initLogout();

    await refreshData();
    loadClientesFact();
    loadServiciosFact();
    loadFacturasFact();
});