"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  CATEGORY_ART,
} from "@/lib/data";
import { discountedPrice } from "@/lib/format";
import api from "@/lib/api";

const StoreContext = createContext(null);

const KEYS = {
  cart: "romepharm-cart",
  token: "romepharm-token",
  session: "romepharm-session",
};

const readStorage = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const COOKIE_NAME = "romepharm_token";

const readCookieToken = () => {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
};

const writeCookieToken = (token, remember) => {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    const maxAge = remember ? `; Max-Age=${7 * 24 * 60 * 60}` : "";
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secure}${maxAge}`;
  } catch {}
};

const clearCookieToken = () => {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } catch {}
};

const readToken = () => {
  try {
    const stored =
      window.localStorage.getItem(KEYS.token) ||
      window.sessionStorage.getItem(KEYS.token);
    if (stored) return JSON.parse(stored);
  } catch {}
  return readCookieToken();
};

const writeToken = (token, remember) => {
  try {
    if (remember) {
      window.localStorage.setItem(KEYS.token, JSON.stringify(token));
      window.sessionStorage.removeItem(KEYS.token);
    } else {
      window.sessionStorage.setItem(KEYS.token, JSON.stringify(token));
      window.localStorage.removeItem(KEYS.token);
    }
  } catch {}
  writeCookieToken(token, remember);
};

const clearToken = () => {
  try {
    window.localStorage.removeItem(KEYS.token);
    window.sessionStorage.removeItem(KEYS.token);
  } catch {}
  clearCookieToken();
};

export function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [products, setProducts] = useState([]);
  const [siteSettings, setSiteSettings] = useState({
    phone: "021 55 72 44",
    email: "contact@romepharm.dz",
    address: "Zone industrielle, Bab Ezzouar, Alger",
    hours: "Dim – Jeu : 08:00 – 17:00",
    supportHours: "Réponse sous 2 heures",
  });
  const [users, setUsers] = useState([]);
  const [toast, setToast] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [apiAvailable, setApiAvailable] = useState(false);
  const mountedRef = useRef(true);
  const manualLoginRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const logout = useCallback(async () => {
    manualLoginRef.current = false;
    // Start the server logout before clearing local credentials so the request
    // still carries the auth token. Waiting for it lets the server expire the
    // httpOnly cookie before any navigation to /login hits the middleware.
    const remote = api.auth.logout().catch(() => {});
    clearToken();
    window.localStorage.removeItem(KEYS.session);
    await remote;
    setCurrentUser(null);
    setApiAvailable(false);
    setProducts([]);
    setOrders([]);
    setNotifications([]);
  }, []);

  useEffect(() => {
    setCart(readStorage(KEYS.cart, []));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(KEYS.cart, cart);
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;

    const init = async () => {
      const token = readToken();
      if (!token) {
        setSessionChecked(true);
        return;
      }

      try {
        const { user } = await api.auth.me();
        if (!mountedRef.current) return;
        // Ensure a stored token exists for Authorization headers (covers sessions
        // restored from the httpOnly cookie after a reload).
        if (!window.localStorage.getItem(KEYS.token) && !window.sessionStorage.getItem(KEYS.token)) {
          const cookieToken = readCookieToken();
          if (cookieToken) {
            window.localStorage.setItem(KEYS.token, JSON.stringify(cookieToken));
          }
        }
        setCurrentUser(user);
        setApiAvailable(true);

        const results = await Promise.all([
          api.products.list(),
          api.orders.list(),
          api.notifications.list(),
          api.siteSettings.get(),
          user.role === "admin" ? api.users.list() : Promise.resolve([]),
        ]);

        if (!mountedRef.current) return;
        setProducts(results[0]);
        setOrders(results[1]);
        setNotifications(results[2]);
        setSiteSettings(results[3]);
        if (user.role === "admin") setUsers(results[4]);
      } catch (error) {
        if (!mountedRef.current) return;
        // Only clear the session when the token is actually rejected. Network
        // hiccups or aborted requests during navigation must not log users out.
        if (!manualLoginRef.current && (error?.status === 401 || error?.status === 403)) {
          logout();
        }
      } finally {
        if (mountedRef.current) setSessionChecked(true);
      }
    };

    init();
  }, [hydrated, logout]);

  useEffect(() => {
    setProducts((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        const correct = CATEGORY_ART[p.category] || "art-blue";
        if (p.art === correct) return p;
        changed = true;
        return { ...p, art: correct };
      });
      return changed ? next : prev;
    });
  }, [hydrated]);

  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const maxPerBuyer = useCallback(
    (productId) => {
      const p = products.find((x) => x.id === productId);
      if (!p) return Infinity;
      let cap = Infinity;
      if (p.stock === "Stock limité" && p.maxOrder) cap = p.maxOrder;
      if (p.availableStock !== null && p.availableStock !== undefined) {
        cap = Math.min(cap, Math.max(0, p.availableStock));
      }
      return cap;
    },
    [products]
  );

  const refreshProducts = useCallback(async () => {
    if (!apiAvailable) return;
    try {
      const list = await api.products.list();
      setProducts(list);
      return list;
    } catch {
      return null;
    }
  }, [apiAvailable]);

  const updateMaxOrder = useCallback(
    async (id, value) => {
      const parsed = Number.parseInt(value, 10);
      const maxOrder = Number.isNaN(parsed) ? 1 : Math.max(1, parsed);
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, maxOrder } : p))
      );
      if (apiAvailable) {
        try {
          const updated = await api.products.updateMaxOrder(id, maxOrder);
          setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        } catch {}
      }
    },
    [apiAvailable]
  );

  const addProduct = useCallback(
    async (data) => {
      if (!apiAvailable) {
        throw new Error("Service indisponible. Veuillez réessayer.");
      }
      const created = await api.products.create(data);
      setProducts((prev) => [...prev, created]);
      return created;
    },
    [apiAvailable]
  );

  const updateProduct = useCallback(
    async (id, patch) => {
      if (!apiAvailable) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
        );
        return null;
      }
      const updated = await api.products.update(id, patch);
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      return updated;
    },
    [apiAvailable]
  );

  useEffect(() => {
    setCart((prev) => {
      let changed = false;
      const next = prev
        .filter((item) => maxPerBuyer(item.id) >= 1)
        .map((item) => {
          const cap = maxPerBuyer(item.id);
          const correct = CATEGORY_ART[item.category] || "art-blue";
          const needsQty = item.quantity > cap;
          const needsArt = item.art !== correct;
          if (!needsQty && !needsArt) return item;
          changed = true;
          return { ...item, ...(needsQty ? { quantity: cap } : {}), ...(needsArt ? { art: correct } : {}) };
        });
      return changed || next.length !== prev.length ? next : prev;
    });
  }, [maxPerBuyer]);

  const addToCart = useCallback(
    (product, qty = 1) => {
      const cap = maxPerBuyer(product.id);
      if (cap < 1 || product.stock === "En arrivée") {
        showToast(`${product.name} : stock indisponible`);
        return;
      }
      const existing = cart.find((item) => item.id === product.id);
      const requested = (existing ? existing.quantity : 0) + qty;
      const finalQty = Math.min(requested, cap);
      setCart((prev) =>
        prev.some((item) => item.id === product.id)
          ? prev.map((item) =>
              item.id === product.id
                ? { ...item, quantity: Math.min(cap, item.quantity + qty) }
                : item
            )
          : [...prev, { ...product, quantity: Math.min(qty, cap) }]
      );
      showToast(
        finalQty < requested
          ? `${product.name} : quantité limitée à ${finalQty} par commande`
          : `${product.name} ajouté au panier`
      );
    },
    [cart, maxPerBuyer, showToast]
  );

  const updateQuantity = useCallback(
    (id, delta) => {
      setCart((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const cap = maxPerBuyer(id);
          return {
            ...item,
            quantity: Math.min(cap, Math.max(1, item.quantity + delta)),
          };
        })
      );
    },
    [maxPerBuyer]
  );

  const removeFromCart = useCallback((id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce(
    (sum, item) => sum + discountedPrice(item) * item.quantity,
    0
  );

  const refreshOrders = useCallback(async () => {
    if (!apiAvailable) return null;
    try {
      const list = await api.orders.list();
      setOrders(list);
      return list;
    } catch {
      return null;
    }
  }, [apiAvailable]);

  const placeOrder = useCallback(
    async (delivery, notes, idempotencyKey) => {
      if (!apiAvailable) {
        throw new Error("Impossible d'enregistrer la commande. Réessayez.");
      }

      try {
        const order = await api.orders.create({
          lines: cart,
          delivery,
          notes,
          total: cartTotal,
          idempotencyKey,
        });
        setOrders((prev) => [
          ...prev.filter((o) => o.id !== order.id),
          order,
        ]);
        try {
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
        setCart([]);
        return order;
      } catch (e) {
        throw new Error(
          e?.message || "Impossible d'enregistrer la commande. Réessayez."
        );
      }
    },
    [cart, cartTotal, apiAvailable]
  );

  const setOrderDelivery = useCallback(
    async (id, delivery) => {
      if (!apiAvailable) {
        throw new Error("Service indisponible. Veuillez réessayer.");
      }
      const order = await api.orders.setDelivery(id, delivery);
      setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
      return order;
    },
    [apiAvailable]
  );

  const confirmOrder = useCallback(
    async (id, deliveryPrice) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, status: "Confirmée", deliveryPrice } : o
        )
      );
      if (apiAvailable) {
        try {
          const order = await api.orders.confirm(id, deliveryPrice);
          setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const cancelOrder = useCallback(
    async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "Annulée" } : o))
      );
      if (apiAvailable) {
        try {
          const order = await api.orders.cancel(id);
          setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const deliverOrder = useCallback(
    async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "Livrée" } : o))
      );
      if (apiAvailable) {
        try {
          const order = await api.orders.deliver(id);
          setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const completeOrder = useCallback(
    async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "Terminée" } : o))
      );
      if (apiAvailable) {
        try {
          const order = await api.orders.complete(id);
          setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const archiveOrder = useCallback(
    async (id) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: "Archivée" } : o))
      );
      if (apiAvailable) {
        try {
          const order = await api.orders.archive(id);
          setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const removeOrder = useCallback(
    async (id) => {
      setOrders((prev) => prev.filter((o) => o.id !== id));
      if (apiAvailable) {
        try {
          await api.orders.remove(id);
          const notifs = await api.notifications.list();
          setNotifications(notifs);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const markNotificationRead = useCallback(
    async (id) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      if (apiAvailable) {
        try {
          await api.notifications.markRead(id);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (apiAvailable) {
      try {
        await api.notifications.markAllRead();
      } catch {}
    }
  }, [apiAvailable]);

  const deleteNotification = useCallback(
    async (id) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (apiAvailable) {
        try {
          await api.notifications.remove(id);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const login = useCallback(
    async (name, password, remember = true, expectedRole) => {
      try {
        const { token, user } = await api.auth.login(name, password);
        if (expectedRole && user.role !== expectedRole) {
          return { roleMismatch: true, role: user.role };
        }
        manualLoginRef.current = true;
        writeToken(token, remember);
        setCurrentUser(user);
        setApiAvailable(true);

        const results = await Promise.allSettled([
          api.products.list(),
          api.orders.list(),
          api.notifications.list(),
          api.siteSettings.get(),
          user.role === "admin" ? api.users.list() : Promise.resolve([]),
        ]);

        if (results[0].status === "fulfilled") setProducts(results[0].value);
        if (results[1].status === "fulfilled") setOrders(results[1].value);
        if (results[2].status === "fulfilled") setNotifications(results[2].value);
        if (results[3].status === "fulfilled") setSiteSettings(results[3].value);
        if (user.role === "admin" && results[4].status === "fulfilled") {
          setUsers(results[4].value);
        }
        writeStorage(KEYS.session, { name });
        return user;
      } catch {
        return false;
      }
    },
    []
  );

  const updateSiteSettings = useCallback(
    async (patch) => {
      setSiteSettings((prev) => ({ ...prev, ...patch }));
      if (apiAvailable) {
        try {
          const updated = await api.siteSettings.update(patch);
          setSiteSettings(updated);
        } catch {}
      }
    },
    [apiAvailable]
  );

  const updateProfile = useCallback(
    async (patch) => {
      setCurrentUser((prev) => (prev ? { ...prev, ...patch } : prev));
      if (apiAvailable) {
        try {
          const { user } = await api.auth.updateProfile(patch);
          setCurrentUser(user);
          setUsers((prev) =>
            prev.map((u) => (u.id === user.id ? user : u))
          );
        } catch {}
      }
    },
    [apiAvailable]
  );

  const removeProduct = useCallback(
    async (id) => {
      if (!apiAvailable) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      await api.products.remove(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    },
    [apiAvailable]
  );

  const addUser = useCallback(
    async (data) => {
      if (!apiAvailable) {
        throw new Error("Session API indisponible. Reconnectez-vous.");
      }
      const created = await api.users.create(data);
      setUsers((prev) => [...prev, created]);
      return created;
    },
    [apiAvailable]
  );

  const updateUser = useCallback(
    async (id, patch) => {
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
      if (apiAvailable) {
        try {
          const updated = await api.users.update(id, patch);
          setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
          return updated;
        } catch {}
      }
      return patch;
    },
    [apiAvailable]
  );

  const removeUser = useCallback(
    async (id) => {
      setUsers((prev) => prev.filter((u) => u.id !== id));
      if (apiAvailable) {
        try {
          await api.users.remove(id);
        } catch {}
      }
    },
    [apiAvailable]
  );

  return (
    <StoreContext.Provider
      value={{
        hydrated,
        cart,
        cartCount,
        cartTotal,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        orders,
        refreshOrders,
        placeOrder,
        setOrderDelivery,
        confirmOrder,
        cancelOrder,
        deliverOrder,
        completeOrder,
        archiveOrder,
        removeOrder,
        products,
        refreshProducts,
        updateMaxOrder,
        addProduct,
        updateProduct,
        removeProduct,
        notifications,
        unreadCount,
        markNotificationRead,
        markAllRead,
        deleteNotification,
        toast,
        showToast,
        login,
        logout,
        siteSettings,
        updateSiteSettings,
        updateProfile,
        users,
        addUser,
        updateUser,
        removeUser,
        currentUser,
        apiAvailable,
        sessionChecked,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
