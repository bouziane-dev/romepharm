"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Euro,
  Package,
  Users,
  ShoppingBag,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  ArrowRight,
  BarChart3,
  Layers,
  Wallet,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import Skeleton from "@/components/ui/Skeleton";
import { formatDA } from "@/lib/format";
import api from "@/lib/api";
import { useStore } from "@/components/store";

const STAT_ICON = {
  revenue: Euro,
  orders: Package,
  clients: Users,
  avg: ShoppingBag,
};

const STAT_ICON_CLASS = {
  revenue: "",
  orders: "orange",
  clients: "blue",
  avg: "green",
};

function StatChart({ data }) {
  if (!data || !data.weekChart || !data.weekChart.length) return null;
  const chart = data.weekChart;
  const MAX_BAR = Math.max(...chart.map((d) => d.value), 1);
  return (
    <section className="surface admin-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="order-card-title">Commandes — 7 derniers jours</h2>
        <Link
          href="/admin/statistics?period=week"
          className="button button-ghost"
          style={{ minHeight: 30, padding: "5px 10px" }}
        >
          Détail
          <ChevronRight size={13} />
        </Link>
      </div>
      <div className="bars">
        {chart.map((d) => (
          <div
            key={d.day}
            className="bar"
            style={{ height: `${Math.max(6, (d.value / MAX_BAR) * 100)}%` }}
            title={`${d.day} : ${d.value} commandes (${formatDA(d.revenue)})`}
          />
        ))}
      </div>
      <div className="bar-labels">
        {chart.map((d) => (
          <span key={d.day}>{d.day}</span>
        ))}
      </div>
    </section>
  );
}

function TopProducts({ data }) {
  if (!data || !data.topProducts || !data.topProducts.length) return null;
  return (
    <section className="surface admin-card">
      <h2 className="order-card-title">Top produits du mois</h2>
      <div style={{ marginTop: 12 }}>
        {data.topProducts.map((p) => (
          <div key={p.name} className="top-product">
            <div className={`rank ${p.rank === 1 ? "first" : ""}`}>{p.rank}</div>
            <div>
              <strong>{p.name}</strong>
              <span>{p.category}</span>
            </div>
            <span className="units">
              {p.units} {p.units === 1 ? "unité" : "unités"} · {formatDA(p.revenue)}
              {p.profit !== undefined ? ` · marge ${formatDA(p.profit)}` : ""}
            </span>
          </div>
        ))}
      </div>
      <Link
        href="/admin/statistics?tab=products"
        className="button button-ghost"
        style={{ marginTop: 12, minHeight: 30, padding: "5px 10px" }}
      >
        Voir les statistiques
        <BarChart3 size={13} />
      </Link>
    </section>
  );
}

export default function AdminDashboard() {
  const { orders, refreshOrders, apiAvailable, hydrated } = useStore();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") refreshOrders();
    };
    refreshOrders();
    window.addEventListener("focus", refreshOrders);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOrders);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [refreshOrders]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await api.stats.overview();
        if (active) setStats(data);
      } catch {
        if (active) setStats(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    if (apiAvailable || !hydrated) {
      load();
    } else {
      setLoading(false);
    }
    return () => { active = false; };
  }, [apiAvailable, hydrated]);

  if (!hydrated) return null;

  const statItems = [
    {
      key: "revenue",
      label: "Chiffre d'affaires du mois",
      value: stats ? formatDA(stats.periods.month.revenue) : formatDA(0),
      delta: stats?.comparisons?.monthRevenueDelta ?? null,
      icon: "revenue",
      href: "/admin/statistics?period=month",
    },
    {
      key: "orders",
      label: "Commandes ce mois",
      value: stats ? String(stats.periods.month.count) : String(orders.length),
      delta: stats?.comparisons?.monthCountDelta ?? null,
      icon: "orders",
      href: "/admin/statistics?period=month",
    },
    {
      key: "clients",
      label: "Clients actifs",
      value: stats ? String(stats.clientCount) : "—",
      delta: null,
      icon: "clients",
      href: "/admin/statistics?tab=clients",
    },
    {
      key: "avg",
      label: "Panier moyen",
      value: stats ? formatDA(stats.averageMonthOrder) : formatDA(0),
      delta: null,
      icon: "avg",
      href: "/admin/statistics",
    },
  ];

  const latestOrders = orders.slice(0, 5);

  return (
    <>
      <PageHeader
        eyebrow="Vue d'ensemble"
        title="Bonjour, équipe XPharm"
        description="Suivez votre activité, vos ventes et vos clients en un coup d'œil."
        action={
          <Link href="/admin/statistics" className="button button-secondary">
            <BarChart3 size={14} />
            Statistiques détaillées
          </Link>
        }
      />

      {loading ? (
        <div className="stat-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="surface stat-card">
              <Skeleton height={18} width={70} />
              <Skeleton height={26} width={110} />
              <Skeleton height={12} width={80} />
            </div>
          ))}
        </div>
      ) : (
        <div className="stat-grid">
          {statItems.map((stat) => {
            const Icon = STAT_ICON[stat.icon] || Euro;
            const up = stat.delta === null || stat.delta >= 0;
            const showTrend = stat.delta !== null;
            return (
              <Link
                key={stat.key}
                href={stat.href}
                className="surface stat-card stat-card-link"
                data-testid={`link-stat-${stat.key}`}
              >
                <div className="stat-card-head">
                  <div className={`stat-icon ${STAT_ICON_CLASS[stat.icon]}`}>
                    <Icon size={18} />
                  </div>
                  <span className={`stat-trend ${up ? "up" : "down"}`}>
                    {showTrend ? (
                      <>
                        {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                        {stat.delta >= 0 ? "+" : ""}
                        {stat.delta}%
                      </>
                    ) : (
                      <ChevronRight size={13} />
                    )}
                  </span>
                </div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-label">{stat.label}</div>
              </Link>
            );
          })}
        </div>
      )}

      {stats?.financial ? (
        <section className="finance-strip" aria-label="Rentabilité et inventaire">
          <Link href="/admin/statistics" className="finance-item">
            <span className="finance-icon"><TrendingUp size={16} /></span>
            <div>
              <span>Marge brute du mois</span>
              <strong className="mono">{formatDA(stats.financial.month?.grossProfit || 0)}</strong>
              <small>{stats.financial.month?.marginPct || 0} % · Coût d'achat des ventes {formatDA(stats.financial.month?.cogs || 0)}</small>
            </div>
          </Link>
          <Link href="/admin/products" className="finance-item">
            <span className="finance-icon green"><Layers size={16} /></span>
            <div>
              <span>Valeur du stock restant</span>
              <strong className="mono">{formatDA(stats.financial.inventory?.value || 0)}</strong>
              <small>{stats.financial.inventory?.trackedUnits || 0} unités en stock · {stats.financial.inventory?.batchCount || 0} lots</small>
            </div>
          </Link>
          <Link href="/admin/products" className="finance-item">
            <span className="finance-icon orange"><Wallet size={16} /></span>
            <div>
              <span>Total achats enregistrés</span>
              <strong className="mono">{formatDA(stats.financial.inventory?.purchaseSpend || 0)}</strong>
              <small>Enregistrer un lot d'achat →</small>
            </div>
          </Link>
        </section>
      ) : null}

      <div className="admin-layout">
        <StatChart data={stats} />
        <TopProducts data={stats} />
      </div>

      <section className="surface table-surface" style={{ marginTop: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 20px 0" }}>
          <h2 className="order-card-title">Dernières commandes</h2>
          <Link
            href="/admin/orders"
            className="button button-ghost"
            style={{ minHeight: 34, padding: "7px 12px" }}
          >
            Voir tout
            <ChevronRight size={13} />
          </Link>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>N° commande</th>
              <th>Date</th>
              <th>Références</th>
              <th>Montant</th>
              <th>Statut</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {latestOrders.slice(0, 5).map((o) => (
              <tr key={o.id}>
                <td data-label="N° commande">
                  <strong className="mono">{o.id}</strong>
                </td>
                <td data-label="Date">{o.date}</td>
                <td data-label="Références">{o.lines?.length ?? 0}</td>
                <td data-label="Montant">
                  <strong className="mono" style={{ color: "hsl(25 79% 49%)" }}>
                    {formatDA(o.total)}
                  </strong>
                </td>
                <td data-label="Statut">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td data-label="Action" style={{ textAlign: "right" }}>
                  <Link
                    href={`/admin/orders/${encodeURIComponent(o.id)}`}
                    className="button button-secondary"
                    style={{ display: "inline-flex" }}
                  >
                    Détail
                    <ChevronRight size={13} />
                  </Link>
                </td>
              </tr>
            ))}

            {latestOrders.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "hsl(var(--muted-foreground))", fontSize: 13 }}>
                  Aucune commande enregistrée
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </>
  );
}
