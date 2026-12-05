/**
 * Cliente API — GoRide móvil
 * Se conecta al backend web en :3000 (única fuente de verdad).
 * Token de sesión en localStorage.goride-mobile-token (independiente del web).
 */
'use strict';
window.GorideAPI = (function () {
  const TOKEN_KEY = 'goride-mobile-token';
  const USER_KEY  = 'goride-mobile-user';
  /* Detección de nativo (Capacitor) vs. navegador en desktop.
     Dentro del emulador Android, `localhost:3000` apunta al TELFONNO,
     por lo que usamos la IP alias del host (10.0.2.2) que expone el
     servidor del PC anfitrión en el puerto 3000. */
  const isNative = typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
  const BASE_URL  = (window.GORIDE_API_BASE) || (isNative ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

  function getToken() { return localStorage.getItem(TOKEN_KEY) || null; }
  function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; } }
  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(method, path, body) {
    const headers = { 'Accept': 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    let res;
    try {
      res = await fetch(BASE_URL + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el backend de la web esté ejecutándose.');
    }
    let data = null;
    try { data = await res.json(); } catch { /* respuesta vacía o no-JSON */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || ('Error ' + res.status));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    getToken, getUser, setSession, clearSession,
    isAuthed: () => !!getToken(),
    login: (email, password) => request('POST', '/api/auth/login', { email, password }),
    logout: () => request('POST', '/api/auth/logout').catch(() => null).finally(clearSession),
    me: () => request('GET', '/api/auth/me'),
    locations: () => request('GET', '/api/locations'),
    quote: (originId, destinoId, serviceType, surge) => request('POST', '/api/quote', { origenId, destinoId, serviceType, surge }),
    createTrip: (payload) => request('POST', '/api/trips', payload),
    myTrips: () => request('GET', '/api/trips'),
    getTrip: (id) => request('GET', '/api/trips/' + encodeURIComponent(id)),
    cancelTrip: (id, motivo) => request('POST', `/api/trips/${encodeURIComponent(id)}/cancel`, { motivo }),
    completeTrip: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/complete`),
    rateTrip: (id, stars, comment) => request('POST', `/api/trips/${encodeURIComponent(id)}/rate`, { stars, comment }),
    acceptOffer: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/accept-offer`),
    rejectOffer: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/reject-offer`),
    nearbyDrivers: () => request('GET', '/api/drivers/nearby'),
    driverSummary: () => request('GET', '/api/driver/summary'),
    driverRequests: () => request('GET', '/api/driver/requests'),
    acceptDriverRequest: (id) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/accept`),
    declineDriverRequest: (id) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/decline`),
    counterDriverOffer: (id, price, mensaje) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/counter`, { price, mensaje }),
    setAvailability: (available) => request('POST', '/api/driver/availability', { available }),
    adminOverview: () => request('GET', '/api/admin/overview'),
    adminDrivers: () => request('GET', '/api/admin/drivers'),
    adminTrips: (status) => request('GET', `/api/admin/trips?status=${encodeURIComponent(status || '')}`),
    adminVerifyDriver: (id, action) => request('POST', `/api/admin/drivers/${encodeURIComponent(id)}/verify`, { action }),
  };
})();
