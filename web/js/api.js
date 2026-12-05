/**
 * GoRide · Cliente de API (fetch + sesión por token en localStorage)
 * El token se envía como Authorization: Bearer <token>.
 */
'use strict';
window.GRApi = (function () {
  const TOKEN_KEY = 'gr-token';
  const USER_KEY = 'gr-user';

  function getToken() { return localStorage.getItem(TOKEN_KEY) || null; }
  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
  }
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
      res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el backend esté en ejecución (node backend/server.js).');
    }
    let data = null;
    try { data = await res.json(); } catch { /* respuesta vacía */ }
    if (!res.ok) {
      const msg = (data && data.error) || ('Error ' + res.status);
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    getToken, getUser, setSession, clearSession,
    isAuthed: () => !!getToken(),
    health: () => request('GET', '/api/health'),
    register: (payload) => request('POST', '/api/auth/register', payload),
    login: (email, password) => request('POST', '/api/auth/login', { email, password }),
    logout: () => request('POST', '/api/auth/logout').catch(() => null).finally(clearSession),
    me: () => request('GET', '/api/auth/me'),
    locations: () => request('GET', '/api/locations'),
    quote: (payload) => request('POST', '/api/quote', payload),
    nearbyDrivers: () => request('GET', '/api/drivers/nearby'),
    createTrip: (payload) => request('POST', '/api/trips', payload),
    myTrips: () => request('GET', '/api/trips'),
    createCustomLocation: (lat, lng, label, nombre) => request('POST', '/api/locations/custom', { lat, lng, label, nombre }),
    getTrip: (id) => request('GET', '/api/trips/' + encodeURIComponent(id)),
    cancelTrip: (id, motivo) => request('POST', `/api/trips/${encodeURIComponent(id)}/cancel`, { motivo }),
    completeTrip: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/complete`),
    rateTrip: (id, stars, comment, incident) => request('POST', `/api/trips/${encodeURIComponent(id)}/rate`, { stars, comment, incident }),
    driverSummary: () => request('GET', '/api/driver/summary'),
    driverRequests: () => request('GET', '/api/driver/requests'),
    acceptDriverRequest: (id) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/accept`),
    declineDriverRequest: (id) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/decline`),
    counterOffer: (id, price, mensaje) => request('POST', `/api/driver/requests/${encodeURIComponent(id)}/counter`, { price, mensaje }),
    acceptOffer: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/accept-offer`),
    rejectOffer: (id) => request('POST', `/api/trips/${encodeURIComponent(id)}/reject-offer`),
    setAvailability: (available) => request('POST', '/api/driver/availability', { available }),
    dashboard: () => request('GET', '/api/dashboard'),
    adminOverview: () => request('GET', '/api/admin/overview'),
    adminDrivers: () => request('GET', '/api/admin/drivers'),
    adminVerifyDriver: (id, action) => request('POST', `/api/admin/drivers/${encodeURIComponent(id)}/verify`, { action }),
    adminUsers: (role, q) => request('GET', `/api/admin/users?role=${encodeURIComponent(role || '')}&q=${encodeURIComponent(q || '')}`),
    adminTrips: (status) => request('GET', `/api/admin/trips?status=${encodeURIComponent(status || '')}`),
  };
})();
