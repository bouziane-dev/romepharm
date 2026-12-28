"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Euro,
  Package,
  Users,
  ShoppingBag,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Star,
  Trophy,
  ChevronUp,
  ChevronDown,
  Calendar,
  Layers,
  Activity,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Skeleton from "@/components/ui/Skeleton";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { formatDA } from "@/lib/format";
import { useStore } from "@/components/store";
import api from "@/lib/api";

const PERIODS = [
  { key: "month", label: "Mois" },
  { key: "week", label: "Semaine" },
  { key: "day", label: "Jour" },
  { key: "year", label: "Année" },
  { key: "all", label: "Tout" },
];

const STATUSES = ["Tous", "En attente", "Confirmée", "Livrée", "Terminée", "Archivée", "Annulée"];

const CATEGORIES = [
  "Toutes",
  "Médicaments",
  "Dermocosmétique",
  "Bébé",
  "Parapharmacie",
];

const orderDate = (o) => {
  if (o.createdAt) return new Date(o.createdAt);
  const match = String(o.date || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) return new Date(+match[3], +match[2] - 1, +match[1]);
  return new Date();
};

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const inPeriod = (date, period) => {
  const now = new Date();
  switch (period) {
    case "day":
      return startOfDay(date).getTime() === startOfDay(now).getTime();
    case "week": {
      const d = startOfDay(date);
      const n = startOfDay(now);
      const dayDiff = (n.getDay() + 6) % 7;
      const weekStart = new Date(n);
      weekStart.setDate(n.getDate() - dayDiff);
      return d >= weekStart && d <= n;
    }
    case "month":
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    case "year":
      return date.getFullYear() === now.getFullYear();
    default:
      return true;
  }
};

const discounted = (line) => {
  const base = Number(line.price) || 0;
  const disc = Number(line.discount) || 0;
  return disc > 0 ? Math.round(base - (base * disc) / 100) : base;
};

// Historical selling amount actually charged at sale time; fall back to the
// catalogue price + discount for legacy orders created before cost tracking.
const lineAmount = (line) =>
  line.lineRevenue !== undefined && line.lineRevenue !== null
    ? Number(line.lineRevenue) || 0
    : line.quantity * discounted(line);

const lineCost = (line) => Number(line.cogs) || 0;

const TONE = {
  up: { icon: TrendingUp, cls: "insight-up", label: "Hausse" },
  down: { icon: TrendingDown, cls: "insight-down", label: "Baisse" },
  "best-client": { icon: Trophy, cls: "insight-best", label: "Top client" },
  "best-product": { icon: Star, cls: "insight-best", label: "Top produit" },
  "best-category": { icon: Layers, cls: "insight-best", label: "Top catégorie" },
  attention: { icon: AlertTriangle, cls: "insight-warn", label: "À traiter" },
  concentration: { icon: AlertTriangle, cls: "insight-warn", label: "Risque" },
  neutral: { icon: Activity, cls: "insight-neutral", label: "Info" },
};

export default function AdminStatistics() {
  const searchParams = useSearchParams();
  const { orders, products, users, apiAvailable, hydrated } = useStore();
  const [server, setServer] = useState(null);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState(searchParams.get("period") || "month");
  const [status, setStatus] = useState("Tous");
  const [category, setCategory] = useState("Toutes");
  const [client, setClient] = useState("Tous");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      try {
        const data = await api.stats.overview();
        if (active) setServer(data);
      } catch {
        if (active) setServer(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    if ((apiAvailable || !hydrated) && !searchParams.get("from") && !searchParams.get("to")) {
      load();
    } else {
      setLoading(false);
    }
    return () => { active = false; };
  }, [apiAvailable, hydrated, searchParams]);

  const clients = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      const key = o.clientId ? String(o.clientId) : "";
      if (!key) continue;
      if (!map.has(key)) {
        const u = users.find((x) => x.id === key || x._id === key);
        map.set(key, { id: key, name: u ? u.name : "Client", total: 0, count: 0 });
      }
      if (o.status !== "Annulée") {
        map.get(key).total += (Number(o.total) || 0) + (Number(o.deliveryPrice) || 0);
        map.get(key).count += 1;
      }
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [orders, users]);

  const filterOrders = useMemo(() => {
    return orders.filter((o) => {
      const d = orderDate(o);
      const inPeriodMatch = period === "all" ? true : inPeriod(d, period);
      if (!inPeriodMatch) return false;
      if (status !== "Tous" && o.status !== status) return false;
      if (category !== "Toutes") {
        const hasCat = (o.lines || []).some((l) => l.category === category);
        if (!hasCat) return false;
      }
      if (client !== "Tous") {
        if (String(o.clientId || "") !== String(client)) return false;
      }
      if (fromDate) {
        const fd = new Date(fromDate + "T00:00:00");
        if (d < fd) return false;
      }
      if (toDate) {
        const td = new Date(toDate + "T23:59:59");
        if (d > td) return false;
      }
      return true;
    });
  }, [orders, period, status, category, client, fromDate, toDate]);

  const breakdown = useMemo(() => {
    let revenue = 0;
    let productRevenue = 0;
    let cogs = 0;
    let untrackedUnits = 0;
    let units = 0;
    let count = 0;
    const statusBreakdown = {};
    const categoryBreakdown = {};
    const productBreakdown = {};

    for (const o of filterOrders) {
      statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1;
      if (o.status === "Annulée") continue;
      const amt = (Number(o.total) || 0) + (Number(o.deliveryPrice) || 0);
      revenue += amt;
      count += 1;

      for (const line of o.lines || []) {
        const amtLine = lineAmount(line);
        const costLine = lineCost(line);
        productRevenue += amtLine;
        cogs += costLine;
        untrackedUnits += Number(line.untrackedQuantity) || 0;
        units += Number(line.quantity) || 0;
        const cat = line.category || "Autre";
        categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + amtLine;
        const key = line.id || line.name;
        productBreakdown[key] = productBreakdown[key] || {
          id: line.id,
          name: line.name,
          category: cat,
          revenue: 0,
          cogs: 0,
          units: 0,
        };
        productBreakdown[key].revenue += amtLine;
        productBreakdown[key].cogs += costLine;
        productBreakdown[key].units += Number(line.quantity) || 0;
      }
    }

    const topProducts = Object.values(productBreakdown)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((p, i) => ({ rank: i + 1, ...p, profit: p.revenue - p.cogs }));

    const productMargins = Object.values(productBreakdown)
      .map((p) => ({
        ...p,
        profit: p.revenue - p.cogs,
        marginPct: p.revenue ? Math.round(((p.revenue - p.cogs) / p.revenue) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    const topCategories = Object.entries(categoryBreakdown)
      .map(([name, rev]) => ({ name, revenue: rev }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      revenue,
      productRevenue,
      deliveryRevenue: revenue - productRevenue,
      cogs,
      grossProfit: revenue - cogs,
      marginPct: revenue ? Math.round(((revenue - cogs) / revenue) * 1000) / 10 : 0,
      untrackedUnits,
      units,
      count,
      statusBreakdown,
      topProducts,
      productMargins,
      topCategories,
      average: count ? Math.round(revenue / count) : 0,
    };
  }, [filterOrders]);

  const statusRows = useMemo(() => {
    const all = filterOrders.length;
    return STATUSES.filter((s) => s !== "Tous").map((s) => ({
      status: s,
      count: breakdown.statusBreakdown[s] || 0,
      pct: all ? Math.round(((breakdown.statusBreakdown[s] || 0) / all) * 1000) / 10 : 0,
    }));
  }, [filterOrders, breakdown]);

  const filteredClients = useMemo(() => {
    const map = new Map();
    for (const o of filterOrders) {
      if (o.status === "Annulée") continue;
      const key = o.clientId ? String(o.clientId) : "autre";
      if (!map.has(key)) {
        const u = users.find((x) => x.id === key || x._id === key);
        map.set(key, { id: key, name: u ? u.name : "Autre", spent: 0, count: 0 });
      }
      map.get(key).spent += (Number(o.total) || 0) + (Number(o.deliveryPrice) || 0);
      map.get(key).count += 1;
    }
    return [...map.values()].sort((a, b) => b.spent - a.spent);
  }, [filterOrders, users]);

  return (
    <>
      <PageHeader
        eyebrow="Analyse de l'activité"
        title="Statistiques"
        description="Vue approfondie de vos ventes, revenus et performances, filtrée selon vos besoins."
        action={
          <div className="header-actions">
            <Link href="/admin/purchases" className="button button-secondary">
              <Layers size={15} />
              Achats & stocks
            </Link>
            <Link href="/admin" className="button button-ghost">
              Retour au dashboard
            </Link>
          </div>
        }
      />

      <div className="surface stat-filters">
        <div className="filter-group">
          <span className="filter-label">Période</span>
          <div className="seg-control">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                className={period === p.key ? "active" : ""}
                onClick={() => setPeriod(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-row">
          <div className="field">
            <label>Statut</label>
            <select className="select-control" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Catégorie</label>
            <select className="select-control" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Client</label>
            <select className="select-control" value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="Tous">Tous</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Du</label>
            <input type="date" className="text-input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Au</label>
            <input type="date" className="text-input" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonBox />
      ) : (
        <>
          <div className="stat-grid">
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon"><Euro size={18} /></div>
                <span className="stat-trend up"><TrendingUp size={11} />CA</span>
              </div>
              <div className="stat-value">{formatDA(breakdown.revenue)}</div>
              <div className="stat-label">Chiffre d'affaires (hors annulées)</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon orange"><Package size={18} /></div>
                <span className="stat-trend up">Vol.</span>
              </div>
              <div className="stat-value">{breakdown.count}</div>
              <div className="stat-label">Commandes</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon blue"><ShoppingBag size={18} /></div>
              </div>
              <div className="stat-value">{formatDA(breakdown.average)}</div>
              <div className="stat-label">Panier moyen</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon green"><Layers size={18} /></div>
              </div>
              <div className="stat-value">{breakdown.units}</div>
              <div className="stat-label">Unités vendues</div>
            </div>
          </div>

          <div className="section-heading">
            <div>
              <h2>Rentabilité & coûts (FIFO)</h2>
              <p>
                Chiffre d'affaires au prix réellement facturé, coût d'achat des lots consommés et valeur du stock restant.
              </p>
            </div>
            <Link href="/admin/purchases" className="auth-link">Gérer les achats →</Link>
          </div>

          <div className="stat-grid finance-grid">
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon"><ShoppingBag size={18} /></div>
              </div>
              <div className="stat-value mono">{formatDA(breakdown.cogs)}</div>
              <div className="stat-label">Coût d'achat des ventes (COGS)</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon green"><TrendingUp size={18} /></div>
              </div>
              <div className="stat-value mono">{formatDA(breakdown.grossProfit)}</div>
              <div className="stat-label">Marge brute · {breakdown.marginPct} %</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon orange"><Layers size={18} /></div>
              </div>
              <div className="stat-value mono">{formatDA(server?.financial?.inventory?.value || 0)}</div>
              <div className="stat-label">Valeur du stock restant</div>
            </div>
            <div className="surface stat-card">
              <div className="stat-card-head">
                <div className="stat-icon blue"><Euro size={18} /></div>
              </div>
              <div className="stat-value mono">{formatDA(breakdown.deliveryRevenue)}</div>
              <div className="stat-label">Revenus de livraison</div>
            </div>
          </div>

          {breakdown.untrackedUnits > 0 ? (
            <div className="form-alert" role="status" style={{ marginTop: 14 }}>
              <AlertTriangle size={15} />
              <span>
                {breakdown.untrackedUnits} unité(s) vendue(s) sur cette période sans coût d'achat enregistré (stock historique). La marge brute est donc surestimée tant que ces unités ne sont pas valorisées.
              </span>
            </div>
          ) : null}

          <section className="surface table-surface" style={{ marginTop: 18 }}>
            <div className="order-card-head" style={{ padding: "18px 20px 0" }}>
              <div>
                <h3 className="order-card-title">Rentabilité par produit</h3>
                <p className="order-card-sub">
                  Revenu réel, coût FIFO et marge sur les commandes filtrées.
                </p>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Unités</th>
                  <th style={{ textAlign: "right" }}>Revenu</th>
                  <th style={{ textAlign: "right" }}>Coût d'achat</th>
                  <th style={{ textAlign: "right" }}>Marge brute</th>
                  <th style={{ textAlign: "right" }}>Marge %</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.productMargins.map((p) => (
                  <tr key={p.id || p.name}>
                    <td data-label="Produit"><strong>{p.name}</strong></td>
                    <td data-label="Unités" className="mono">{p.units}</td>
                    <td data-label="Revenu" className="mono" style={{ textAlign: "right" }}>{formatDA(p.revenue)} DA</td>
                    <td data-label="Coût d'achat" className="mono" style={{ textAlign: "right" }}>{formatDA(p.cogs)} DA</td>
                    <td data-label="Marge brute" className="mono" style={{ textAlign: "right" }}><strong>{formatDA(p.profit)} DA</strong></td>
                    <td data-label="Marge %" className="mono" style={{ textAlign: "right" }}>{p.marginPct} %</td>
                  </tr>
                ))}
                {!breakdown.productMargins.length ? (
                  <tr>
                    <td colSpan={6} className="empty-cell">Aucune vente sur cette sélection.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <div className="stats-layout" style={{ marginTop: 18 }}>
            <section className="surface admin-card">
              <h2 className="order-card-title">Répartition par statut</h2>
              <div style={{ marginTop: 14 }}>
                {statusRows.map((row) => (
                  <div key={row.status} style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                      <OrderStatusBadge status={row.status} />
                      <strong className="mono">{row.count} · {row.pct}%</strong>
                    </div>
                    <div className="progress">
                      <div className="progress-bar" style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <h2 className="order-card-title" style={{ marginTop: 24 }}>Top catégories</h2>
              <div style={{ marginTop: 12 }}>
                {breakdown.topCategories.map((c, idx) => (
                  <div key={c.name} className="top-product">
                    <div className={`rank ${idx === 0 ? "first" : ""}`}>{idx + 1}</div>
                    <div><strong>{c.name}</strong><span>CA</span></div>
                    <span className="units">{formatDA(c.revenue)}</span>
                  </div>
                ))}
                {breakdown.topCategories.length === 0 ? <EmptyNote text="Aucune donnée sur cette période" /> : null}
              </div>
            </section>

            <section className="surface admin-card">
              <h2 className="order-card-title">Revenus des clients</h2>
              <div className="client-spend-list">
                {filteredClients.length === 0 ? <EmptyNote text="Aucun client sur cette période" /> : null}
                {filteredClients.map((c) => (
                  <div key={c.id} className="client-spend-row">
                    <div className="avatar">{c.name.slice(0, 2).toUpperCase()}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <strong style={{ fontSize: 12 }}>{c.name}</strong>
                        <strong className="mono" style={{ fontSize: 12, color: "hsl(25 79% 49%)" }}>
                          {formatDA(c.spent)}
                        </strong>
                      </div>
                      <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                        {c.count} commande{c.count > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="stats-layout">
            <section className="surface admin-card">
              <h2 className="order-card-title">Top produits</h2>
              <div style={{ marginTop: 12 }}>
                {breakdown.topProducts.map((p) => (
                  <div key={p.name} className="top-product">
                    <div className={`rank ${p.rank === 1 ? "first" : ""}`}>{p.rank}</div>
                    <div>
                      <strong>{p.name}</strong>
                      <span>{p.category}</span>
                    </div>
                    <span className="units">{p.units} u. · {formatDA(p.revenue)}</span>
                  </div>
                ))}
                {breakdown.topProducts.length === 0 ? <EmptyNote text="Aucun produit vendu sur cette période" /> : null}
              </div>
            </section>

            <section className="surface admin-card">
              <h2 className="order-card-title">Dépenses par client (comparatif)</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 4 }}>
                Total TTC par client, avec comparatif semaine / mois / année.
              </p>
              <div style={{ marginTop: 12 }}>
                {(server?.clientSpending || []).slice(0, 6).map((c) => (
                  <div key={c.userId} className="spend-compare-row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ fontSize: 12 }}>{c.name}</strong>
                      <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                        {c.orderCount} commande{c.orderCount > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="spend-compare">
                      <span title="Cette semaine">{formatDA(c.thisWeek)}</span>
                      <span title="Ce mois">{formatDA(c.thisMonth)}</span>
                      <span title="Cette année">{formatDA(c.thisYear)}</span>
                    </div>
                  </div>
                ))}
                {(!server || !server.clientSpending || server.clientSpending.length === 0) ? (
                  <EmptyNote text="Aucune dépense client enregistrée" />
                ) : null}
              </div>
            </section>
          </div>

          {server && server.insights && server.insights.length > 0 ? (
            <section className="surface admin-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Analyse intelligente</h2>
              <div className="insights-grid">
                {server.insights.map((ins, i) => {
                  const t = TONE[ins.tone] || TONE.neutral;
                  const Icon = t.icon;
                  return (
                    <div key={i} className={`insight-card ${t.cls}`}>
                      <div className="insight-icon"><Icon size={16} /></div>
                      <div>
                        <span className="insight-tag">{t.label}</span>
                        <strong>{ins.label}</strong>
                        <p>{ins.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

function SkeletonBox() {
  return (
    <>
      <div className="stat-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="surface stat-card">
            <Skeleton height={18} width={70} />
            <Skeleton height={26} width={110} />
            <Skeleton height={12} width={80} />
          </div>
        ))}
      </div>
      <div className="stats-layout">
        <div className="surface admin-card"><Skeleton height={180} /></div>
        <div className="surface admin-card"><Skeleton height={180} /></div>
      </div>
    </>
  );
}

function EmptyNote({ text }) {
  return <div style={{ padding: 18, textAlign: "center", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>{text}</div>;
}
