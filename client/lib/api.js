const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
const API_URL = rawApiUrl && !/^https?:\/\//i.test(rawApiUrl) ? `https://${rawApiUrl}` : rawApiUrl;

const getToken = () => {
  try {
    const raw =
      window.localStorage.getItem("romepharm-token") ||
      window.sessionStorage.getItem("romepharm-token");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const request = async (path, options = {}) => {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const error = new Error(body.message || `Erreur ${res.status}`);
    error.status = res.status;
    throw error;
  }

  return res.json();
};

const api = {
  auth: {
    login: (name, password) =>
      request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ name, password }),
      }),
    register: (name, password) =>
      request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, password }),
      }),
    logout: () =>
      request("/api/auth/logout", {
        method: "POST",
      }),
    me: () => request("/api/auth/me"),
    updateProfile: (data) =>
      request("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
  },

  products: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/products${qs ? `?${qs}` : ""}`);
    },
    get: (id) => request(`/api/products/${id}`),
    create: (data) =>
      request("/api/products", { method: "POST", body: JSON.stringify(data) }),
    update: (id, data) =>
      request(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    remove: (id) => request(`/api/products/${id}`, { method: "DELETE" }),
    updateMaxOrder: (id, maxOrder) =>
      request(`/api/products/${id}/max-order`, {
        method: "PUT",
        body: JSON.stringify({ maxOrder }),
      }),
  },

  purchases: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/purchases${qs ? `?${qs}` : ""}`);
    },
    forProduct: (productId) => request(`/api/purchases/product/${productId}`),
    create: (data) =>
      request("/api/purchases", { method: "POST", body: JSON.stringify(data) }),
    update: (id, data) =>
      request(`/api/purchases/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    remove: (id) => request(`/api/purchases/${id}`, { method: "DELETE" }),
  },

  orders: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/orders${qs ? `?${qs}` : ""}`);
    },
    get: (id) => request(`/api/orders/${encodeURIComponent(id)}`),
    create: (data) =>
      request("/api/orders", { method: "POST", body: JSON.stringify(data) }),
    setDelivery: (id, delivery) =>
      request(`/api/orders/${encodeURIComponent(id)}/delivery`, {
        method: "PUT",
        body: JSON.stringify({ delivery }),
      }),
    confirm: (id, deliveryPrice) =>
      request(`/api/orders/${encodeURIComponent(id)}/confirm`, {
        method: "PUT",
        body: JSON.stringify({ deliveryPrice }),
      }),
    cancel: (id) =>
      request(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: "PUT" }),
    deliver: (id) =>
      request(`/api/orders/${encodeURIComponent(id)}/deliver`, { method: "PUT" }),
    complete: (id) =>
      request(`/api/orders/${encodeURIComponent(id)}/complete`, { method: "PUT" }),
    archive: (id) =>
      request(`/api/orders/${encodeURIComponent(id)}/archive`, { method: "PUT" }),
    remove: (id) =>
      request(`/api/orders/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },

  notifications: {
    list: () => request("/api/notifications"),
    markRead: (id) =>
      request(`/api/notifications/${id}/read`, { method: "PUT" }),
    markAllRead: () =>
      request("/api/notifications/read-all", { method: "PUT" }),
    remove: (id) =>
      request(`/api/notifications/${id}`, { method: "DELETE" }),
  },

  users: {
    list: () => request("/api/users"),
    get: (id) => request(`/api/users/${id}`),
    create: (data) =>
      request("/api/users", { method: "POST", body: JSON.stringify(data) }),
    update: (id, data) =>
      request(`/api/users/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    remove: (id) => request(`/api/users/${id}`, { method: "DELETE" }),
  },

  siteSettings: {
    get: () => request("/api/site-settings"),
    update: (data) =>
      request("/api/site-settings", { method: "PUT", body: JSON.stringify(data) }),
  },

  clients: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/clients${qs ? `?${qs}` : ""}`);
    },
    get: (id) => request(`/api/clients/${id}`),
    create: (data) =>
      request("/api/clients", { method: "POST", body: JSON.stringify(data) }),
    update: (id, data) =>
      request(`/api/clients/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    remove: (id) => request(`/api/clients/${id}`, { method: "DELETE" }),
  },

  stats: {
    overview: () => request("/api/stats/overview"),
  },
};

export default api;
