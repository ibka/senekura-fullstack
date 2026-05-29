// ================================================
// SÈNÈKURA PRO — Client API Frontend
// Connecte toutes les pages au backend Node.js
// ================================================

const API_URL = window.SENEKURA_API || 'http://localhost:3000/api';

// ── Utilitaire fetch avec token JWT ──
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('snk_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401) {
    // Token expiré — tenter le refresh
    const refreshed = await refreshToken();
    if (refreshed) return apiFetch(path, options); // retry
    logout();
    return null;
  }
  return res.json();
}

// ── Auth ──
const Auth = {
  async register(email, name, phone, password) {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body:   JSON.stringify({ email, name, phone, password }),
    });
    if (data?.token) {
      localStorage.setItem('snk_token',   data.token);
      localStorage.setItem('snk_refresh', data.refreshToken);
      localStorage.setItem('snk_user',    JSON.stringify(data.user));
    }
    return data;
  },

  async login(email, password) {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body:   JSON.stringify({ email, password }),
    });
    if (data?.token) {
      localStorage.setItem('snk_token',   data.token);
      localStorage.setItem('snk_refresh', data.refreshToken);
      localStorage.setItem('snk_user',    JSON.stringify(data.user));
    }
    return data;
  },

  async me() {
    return apiFetch('/auth/me');
  },

  logout() {
    localStorage.removeItem('snk_token');
    localStorage.removeItem('snk_refresh');
    localStorage.removeItem('snk_user');
    window.location.href = '../pages/login.html';
  },

  currentUser() {
    try { return JSON.parse(localStorage.getItem('snk_user')); }
    catch { return null; }
  },

  isLoggedIn() {
    return !!localStorage.getItem('snk_token');
  },
};

async function refreshToken() {
  const refresh = localStorage.getItem('snk_refresh');
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ refreshToken: refresh }),
    });
    const data = await res.json();
    if (data?.token) {
      localStorage.setItem('snk_token',   data.token);
      localStorage.setItem('snk_refresh', data.refreshToken);
      return true;
    }
  } catch {}
  return false;
}

function logout() { Auth.logout(); }

// ── Produits ──
const Products = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters);
    return apiFetch(`/products?${params}`);
  },
  async getById(id) {
    return apiFetch(`/products/${id}`);
  },
  async create(data) {
    return apiFetch('/products', { method:'POST', body:JSON.stringify(data) });
  },
};

// ── Véhicules ──
const Vehicles = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters);
    return apiFetch(`/vehicles?${params}`);
  },
  async getById(id) {
    return apiFetch(`/vehicles/${id}`);
  },
  async create(data) {
    return apiFetch('/vehicles', { method:'POST', body:JSON.stringify(data) });
  },
  async estimate(params) {
    const qs = new URLSearchParams(params);
    return apiFetch(`/vehicles/estimate?${qs}`);
  },
  async contact(id) {
    return apiFetch(`/vehicles/${id}/contact`, { method:'POST' });
  },
};

// ── Commandes ──
const Orders = {
  async getMyOrders(filters = {}) {
    const params = new URLSearchParams(filters);
    return apiFetch(`/orders/me?${params}`);
  },
  async create(items, address, paymentMethod, promoCode) {
    return apiFetch('/orders', {
      method: 'POST',
      body:   JSON.stringify({ items, address, paymentMethod, promoCode }),
    });
  },
};

// ── Panier ──
const Cart = {
  async get()              { return apiFetch('/cart'); },
  async add(productId, qty = 1) {
    return apiFetch('/cart/add', { method:'POST', body:JSON.stringify({ productId, qty }) });
  },
  async update(itemId, qty) {
    return apiFetch(`/cart/${itemId}`, { method:'PUT', body:JSON.stringify({ qty }) });
  },
  async clear() {
    return apiFetch('/cart/clear', { method:'DELETE' });
  },
};

// ── Livraison ──
const Delivery = {
  async create(data)   { return apiFetch('/delivery', { method:'POST', body:JSON.stringify(data) }); },
  async track(id)      { return apiFetch(`/delivery/${id}/track`); },
  async getMine()      { return apiFetch('/delivery/me'); },
};

// ── Paiements ──
const Payments = {
  async orangeMoney(orderId, amount, phone) {
    return apiFetch('/payments/orange-money', { method:'POST', body:JSON.stringify({ orderId, amount, phone }) });
  },
  async moov(orderId, amount, phone) {
    return apiFetch('/payments/moov', { method:'POST', body:JSON.stringify({ orderId, amount, phone }) });
  },
  async simulate(orderId) {
    return apiFetch('/payments/simulate', { method:'POST', body:JSON.stringify({ orderId }) });
  },
  async status(ref) {
    return apiFetch(`/payments/status/${ref}`);
  },
};

// ── IA ──
const AI = {
  async chat(message, history = []) {
    return apiFetch('/ai/chat', { method:'POST', body:JSON.stringify({ message, history }) });
  },
  async insights() {
    return apiFetch('/ai/insights');
  },
  async generateDescription(vehicleData) {
    return apiFetch('/ai/generate-description', { method:'POST', body:JSON.stringify(vehicleData) });
  },
  async priceEstimate(vehicleData) {
    return apiFetch('/ai/price-estimate', { method:'POST', body:JSON.stringify(vehicleData) });
  },
};

// ── Notifications ──
const Notifications = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters);
    return apiFetch(`/notifications?${params}`);
  },
  async markRead(id)   { return apiFetch(`/notifications/${id}/read`, { method:'PUT' }); },
  async markAllRead()  { return apiFetch('/notifications/read-all', { method:'PUT' }); },
};

// ── Analytics ──
const Analytics = {
  async dashboard() { return apiFetch('/analytics/dashboard'); },
};

// ── Services ──
const Services = {
  async getAll(cat)          { return apiFetch(cat ? `/services?category=${cat}` : '/services'); },
  async book(serviceId, date, notes) {
    return apiFetch('/services/appointment', { method:'POST', body:JSON.stringify({ serviceId, date, notes }) });
  },
};

// ── Upload ──
const Upload = {
  async image(file) {
    const token = localStorage.getItem('snk_token');
    const form  = new FormData();
    form.append('image', file);
    const res = await fetch(`${API_URL}/upload/image`, {
      method:  'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body:    form,
    });
    return res.json();
  },
  async images(files) {
    const token = localStorage.getItem('snk_token');
    const form  = new FormData();
    files.forEach(f => form.append('images', f));
    const res = await fetch(`${API_URL}/upload/images`, {
      method:  'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body:    form,
    });
    return res.json();
  },
};

// ── Profil ──
const User = {
  async getProfile() { return apiFetch('/users/profile'); },
  async update(data) { return apiFetch('/users/profile', { method:'PUT', body:JSON.stringify(data) }); },
  async addFavorite(productId, vehicleId) {
    return apiFetch('/users/favorites', { method:'POST', body:JSON.stringify({ productId, vehicleId }) });
  },
  async getFavorites() { return apiFetch('/users/favorites'); },
};

// ── Remplacement de DB (ancien data.js) par l'API ──
// Ces fonctions remplacent les builders statiques du frontend
async function loadFlashProducts() {
  const data = await Products.getAll({ flash: true, limit: 8 });
  return data?.products || [];
}

async function loadAutoPreview() {
  const data = await Vehicles.getAll({ sort: 'createdAt', limit: 5 });
  return data?.vehicles || [];
}

async function loadShopProducts(filter = 'tout', search = '', sort = 'createdAt') {
  const filters = { sort, limit: 20 };
  if (filter !== 'tout') filters.category = filter;
  if (search) filters.search = search;
  const data = await Products.getAll(filters);
  return data?.products || [];
}

async function loadVehicles(type = 'tout', maxPrice = '', sortBy = 'createdAt') {
  const filters = { sort: sortBy };
  if (type !== 'tout') filters.type = type;
  if (maxPrice) filters.maxPrice = maxPrice;
  const data = await Vehicles.getAll(filters);
  return data?.vehicles || [];
}

// ── Initialisation : mettre à jour le profil dans la topnav ──
document.addEventListener('DOMContentLoaded', () => {
  const user = Auth.currentUser();
  if (user) {
    document.querySelectorAll('.avatar, .avc').forEach(el => {
      el.textContent = user.name?.slice(0,2).toUpperCase() || 'IB';
    });
    document.querySelectorAll('.hero-greeting, .hhi, .hero-hi').forEach(el => {
      el.textContent = `I ni sogoma, ${user.name?.split(' ')[0]} 👋`;
    });
  }
});

// ── Export global ──
window.SenekuraAPI = { Auth, Products, Vehicles, Orders, Cart, Delivery, Payments, AI, Notifications, Analytics, Services, Upload, User, loadFlashProducts, loadAutoPreview, loadShopProducts, loadVehicles };
