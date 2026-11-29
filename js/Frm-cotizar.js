// js/Frm-cotizar.js - VERSIÓN DEFINITIVA PARA SPA
import { insertTicket } from './supabase-public.js';

// En una SPA, el HTML ya está inyectado cuando este script se carga.
// No usamos DOMContentLoaded para evitar que el script se detenga.

const form = document.getElementById('form-cotizacion');
const mensajeExito = document.getElementById('mensaje-exito');
const ticketNumeroSpan = document.getElementById('ticketNumero');
const btnCerrar = document.getElementById('btnCerrarMensaje');
const btnNueva = document.getElementById('btnNuevaCotizacion');

if (form) {
    function generarCodigoTicket() {
        const fecha = new Date();
        const año = fecha.getFullYear().toString().slice(-2);
        const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
        const dia = fecha.getDate().toString().padStart(2, '0');
        const aleatorio = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `TK-${año}${mes}${dia}-${aleatorio}`;
    }

    function cerrarMensaje() {
        if (mensajeExito) mensajeExito.style.display = 'none';
        if (form) {
            form.style.display = 'block';
            form.reset();
        }
    }

    if (btnCerrar) btnCerrar.addEventListener('click', cerrarMensaje);
    if (btnNueva) btnNueva.addEventListener('click', cerrarMensaje);

    let enviando = false;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (enviando) return;
        enviando = true;

        const codigoTicket = generarCodigoTicket();

        const nombreEl = document.getElementById('nombre');
        const emailEl = document.getElementById('email');
        const telefonoEl = document.getElementById('telefono');
        const tipoProyectoEl = document.getElementById('tipo-proyecto');
        const presupuestoEl = document.getElementById('presupuesto');
        const plazoEl = document.getElementById('plazo');
        const descripcionEl = document.getElementById('descripcion');

        const ticketData = {
            codigo_ticket: codigoTicket,
            nombre: nombreEl ? nombreEl.value.trim() : '',
            email: emailEl ? emailEl.value.trim() : '',
            telefono: telefonoEl ? telefonoEl.value.trim() : '',
            tipo_proyecto: tipoProyectoEl ? tipoProyectoEl.value : '',
            presupuesto: presupuestoEl ? presupuestoEl.value : '',
            plazo: plazoEl ? plazoEl.value : '',
            descripcion: descripcionEl ? descripcionEl.value.trim() : '',
            estado: 'recibido'
        };

        if (!ticketData.nombre || !ticketData.email || !ticketData.tipo_proyecto || !ticketData.descripcion) {
            alert('Por favor, completa todos los campos obligatorios (*)');
            enviando = false;
            return;
        }

        const btn = form.querySelector('.btn-enviar');
        const originalText = btn ? btn.innerHTML : 'Enviar';
        
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Procesando...';
            btn.disabled = true;
        }

        try {
            await insertTicket(ticketData);

            if (ticketNumeroSpan) ticketNumeroSpan.textContent = codigoTicket;
            if (form) form.style.display = 'none';
            if (mensajeExito) mensajeExito.style.display = 'block';
            
            window.scrollTo({ top: 0, behavior: 'smooth' });

        } catch (error) {
            console.error('Error al insertar ticket:', error);
            alert('Hubo un inconveniente al procesar tu solicitud: ' + (error.message || 'Error desconocido'));
        } finally {
            if (btn) {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
            enviando = false;
        }
    });
} else {
    console.warn('El formulario de cotización no está en el DOM todavía.');
}