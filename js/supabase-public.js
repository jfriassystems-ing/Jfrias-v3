// js/supabase-public.js
// Módulo público: solo lectura de datos. Sin auth, sin realtime, sin storage.
import { PostgrestClient } from 'https://cdn.jsdelivr.net/npm/@supabase/postgrest-js@2/+esm';

const SUPABASE_URL = 'https://ojczmkjhrxigpxcxladg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MraYD-I1K8zhgXOcDP_HrQ_SYbcTXUE';

const rest = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, {
    headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    }
});

// ===== CACHÉ DE CONFIG =====
const configCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

export async function obtenerConfigPagina(slug) {
    const cached = configCache.get(slug);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return cached.data;
    }

    try {
        // 1. Buscamos la página por su slug
        const { data: pagina, error: errPagina } = await rest
            .from('paginas')
            .select('id, titulo, activa')
            .eq('slug', slug)
            .eq('activa', true)
            .maybeSingle();

        if (errPagina || !pagina) return null;

        // 2. Buscamos sus secciones usando el ID
        const { data: secciones, error: errSec } = await rest
            .from('secciones')
            .select('clave, tipo, valor')
            .eq('pagina_id', pagina.id);

        // Unimos los datos manualmente
        pagina.secciones = secciones || [];

        configCache.set(slug, { data: pagina, timestamp: Date.now() });
        return pagina;
    } catch (err) {
        console.warn('Error al obtener config:', err.message);
        return null;
    }
}

export async function obtenerProyectosActivos(limit = 20) {
    try {
        const { data, error } = await rest
            .from('proyectos')
            .select('*')
            .eq('activo', true)
            .order('id', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return data || [];
    } catch (err) {
        console.error('Error al obtener proyectos:', err.message);
        return [];
    }
}

export async function insertTicket(ticket) {
    // Se eliminó el .select() para evitar el error 403/401 de RLS (falta de permiso SELECT)
    const { error } = await rest
        .from('tickets')
        .insert([ticket]);

    if (error) throw error;
    return true; // Retornamos true para indicar que el ticket se guardó correctamente
}

export function limpiarCacheConfig() {
    configCache.clear();
}