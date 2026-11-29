# jfrias-V2

Portafolio profesional y sitio web corporativo de ing.Jfrias.

## Tecnologías
- HTML5 / CSS3 / Vanilla JS
- Supabase (Base de datos y Autenticación)
- Vercel (Despliegue)

## Estructura del proyecto
- `/admin`: Panel de administración protegido.
- `/css`: Estilos específicos por vista.
- `/js`: Lógica específica por vista y módulos de Supabase.
- `/page`: Vistas (fragmentos HTML) inyectadas por el router.
- `app.js`: Router y lógica global.
- `estilos.css`: Sistema de diseño global y utilidades.
- `index.html`: Shell principal (SPA).

## Desarrollo Local
Abre el proyecto con cualquier servidor local o usa:
`npm run dev`

## Despliegue
El proyecto está conectado a Vercel. Cualquier push a la rama `main` despliega automáticamente.