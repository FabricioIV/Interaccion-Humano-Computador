/**
 * GoRide · Configuración de Google Maps JavaScript API
 *
 * Para habilitar el mapa INTERACTIVO (tocar el mapa y fijar el destino,
 * marcadores A/B, ruta en vivo), pega aquí tu clave de Google Cloud:
 *
 *   window.GORIDE_GMAPS_KEY = 'AIzaSy...tu_clave...';
 *
 * Cómo obtenerla (gratis, ~5 minutos):
 *   1. https://console.cloud.google.com/  → Nueva cuenta o selecciona un proyecto
 *   2. APIs y servicios → Biblioteca → habilita «Maps JavaScript API»
 *   3. Credenciales → Crear credenciales → Clave de API → Copia la clave
 *   4. Restricción recomendada: HTTP referrers → localhost:3000/* (y tu dominio)
 *
 * Con la clave, el mapa carga de forma interactiva dentro de la página.
 * SIN clave, la página usa el iframe embebido de Google Maps (funciona igual
 * para ver la ruta, pero no permite fijar el destino con un toque en el mapa).
 */
window.GORIDE_GMAPS_KEY = '';
