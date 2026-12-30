"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, X, PackageCheck, Archive, MapPin, StickyNote, Layers } from "lucide-react";
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import { discountedPrice, formatDA } from "@/lib/format";

export default function AdminOrderDetailPage({ params }) {
  const orderId = decodeURIComponent(params.id);
  const { orders, hydrated, confirmOrder, cancelOrder, deliverOrder, archiveOrder, showToast, users } = useStore();
  const [priceDraft, setPriceDraft] = useState("");

  if (!hydrated) return null;

  const order = orders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <EmptyState
        icon={<StickyNote size={22} />}
        title="Commande introuvable"
        description="Cette commande n'existe pas ou a été retirée."
        action={
          <Link href="/admin/orders" className="button button-primary">
            Retour aux commandes
          </Link>
        }
      />
    );
  }

  const client = users.find((x) => x._id === order.clientId || x.id === order.clientId) || {};

  const deliveryLabel =
    order.delivery === "ramassage"
      ? "Ramassage au dépôt"
      : order.delivery === "livraison"
        ? "Livraison à l'officine"
        : "Sans livraison";
  const hasDeliveryPrice = order.deliveryPrice !== undefined && order.deliveryPrice !== null;
  const deliveryPrice = hasDeliveryPrice ? Number(order.deliveryPrice) : null;
  const pending = order.status === "En attente";
  const isPriceValid = (value) =>
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0;

  const confirm = () => {
    if (!isPriceValid(priceDraft)) return;
    const price = Number(priceDraft);
    confirmOrder(order.id, price);
    showToast(
      `Commande ${order.id} confirmée — ${
        price === 0 ? "livraison offerte (0 DA)" : `livraison ${formatDA(price)}`
      }`
    );
  };

  const cancel = () => {
    cancelOrder(order.id);
    showToast(`Commande ${order.id} annulée`);
  };

  const deliver = () => {
    deliverOrder(order.id);
    showToast(`Commande ${order.id} livrée`);
  };

  const archive = () => {
    archiveOrder(order.id);
    showToast(`Commande ${order.id} archivée`);
  };

  return (
    <>
      <PageHeader
        eyebrow={`Commande ${order.id}`}
        title="Détail de la commande"
        action={
          <div className="header-actions" style={{ justifyContent: "flex-end" }}>
            <Link href={`/orders/${encodeURIComponent(order.id)}/facture`} className="button button-secondary">
              Facture
            </Link>
            <Link href="/admin/orders" className="button button-secondary">
              <ArrowLeft size={15} />
              Retour aux commandes
            </Link>
          </div>
        }
      />

      <div className="order-layout">
        <div>
          <section className="surface order-card">
            <div className="order-card-head">
              <div>
                <h2 className="order-card-title">{order.id}</h2>
                <p className="order-card-sub">
                  {order.date} — {order.lines.length} référence{order.lines.length > 1 ? "s" : ""}
                </p>
              </div>
              <OrderStatusBadge status={order.status} />
            </div>

            <OrderTimeline status={order.status} eta={order.eta} startDate={order.date} />

            {order.note ? (
              <div
                className="notice"
                style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderRadius: 10, background: "#f5f5f5", fontSize: 12, color: "hsl(var(--muted-foreground))" }}
              >
                <StickyNote size={14} />
                Note du client : {order.note}
              </div>
            ) : null}
          </section>

          <section className="surface order-card" style={{ marginTop: 18 }}>
            <h2 className="order-card-title">Articles commandés</h2>
            <div className="order-lines">
              {order.lines.map((line) => (
                <div key={line.id} className="order-line">
                  <div style={{ minWidth: 0 }}>
                    <b>{line.quantity} × </b>
                    <span>{line.name}</span>
                    <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>
                      {line.detail} — {formatDA(line.unitSellingPrice ?? discountedPrice(line))} / u
                      {line.discount ? ` (${line.discount} %)` : ""}
                    </span>
                  </div>
                  <strong className="mono" style={{ whiteSpace: "nowrap", fontSize: 10 }}>
                    {formatDA(line.lineRevenue ?? discountedPrice(line) * line.quantity)}
                  </strong>
                </div>
              ))}
            </div>
            <div className="summary-list" style={{ marginTop: 20 }}>
              <div className="summary-row">
                <span>Sous-total marchandises</span>
                <strong>{formatDA(order.total)}</strong>
              </div>
              <div className="summary-row">
                <span>Livraison</span>
                <strong
                  style={
                    deliveryPrice !== null || order.delivery === "aucune"
                      ? undefined
                      : { color: "hsl(var(--muted-foreground))" }
                  }
                >
                  {order.delivery === "aucune" && deliveryPrice === null
                    ? "Non demandée"
                    : deliveryPrice !== null
                      ? formatDA(deliveryPrice)
                      : "À confirmer"}
                </strong>
              </div>
              <div className="summary-row summary-total">
                <span>Total TTC</span>
                <strong>{formatDA(order.total + (deliveryPrice || 0))}</strong>
              </div>
            </div>
          </section>

          <CostTraceability order={order} />

          {pending ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Validation de la commande</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                Fixez les frais de livraison avant de confirmer cette commande. Saisissez 0 pour
                une livraison offerte ou sans frais.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <input
                  type="number"
                  className="text-input"
                  style={{ width: 180 }}
                  min={0}
                  step="1"
                  placeholder="Prix de livraison (0 possible)"
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                />
                <Button onClick={confirm} disabled={!isPriceValid(priceDraft)}>
                  Confirmer la commande
                  <Check size={15} />
                </Button>
                <Button variant="secondary" onClick={cancel}>
                  <X size={15} />
                  Annuler
                </Button>
              </div>
            </section>
          ) : null}

          {order.status === "Confirmée" ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Suivi de la commande</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                Marquez la commande comme livrée, ou annulez-la si nécessaire.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <Button onClick={deliver}>
                  <PackageCheck size={15} />
                  Marquer comme livrée
                </Button>
                <Button variant="secondary" onClick={cancel}>
                  <X size={15} />
                  Annuler
                </Button>
              </div>
            </section>
          ) : null}

          {order.status === "Livrée" || order.status === "Terminée" ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Archivage</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                La commande est livrée. Vous pouvez l'archiver, même si le client n'a
                pas encore confirmé la réception.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <Button variant="secondary" onClick={archive}>
                  <Archive size={15} />
                  Archiver la commande
                </Button>
              </div>
            </section>
          ) : null}
        </div>

        <aside>
          <section className="surface order-card">
            <h2 className="order-card-title">Livraison</h2>
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <MapPin size={15} color="hsl(var(--primary))" />
                <div>
                  <div className="info-label">Mode</div>
                  <div className="info-value">{deliveryLabel}</div>
                </div>
              </div>
              <div style={{ marginTop: 4 }}>
                <div className="info-label">Client</div>
                <div className="info-value">
                  {(client.pharmacyName || client.name) || "—"}
                  <br />
                  {client.address || "—"}
                  <br />
                  {client.phone || "—"}
                </div>
              </div>
              {order.eta ? (
                <div style={{ marginTop: 12 }}>
                  <div className="info-label">Estimation</div>
                  <div className="info-value">{order.eta}</div>
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

function CostTraceability({ order }) {
  const lines = order.lines || [];
  const hasCostData = lines.some(
    (l) => l.cogs !== undefined || (l.costAllocations && l.costAllocations.length)
  );
  if (!hasCostData) return null;

  const productRevenue = lines.reduce(
    (s, l) => s + (l.lineRevenue ?? discountedPrice(l) * l.quantity),
    0
  );
  const cogs = lines.reduce((s, l) => s + (Number(l.cogs) || 0), 0);
  const delivery = Number(order.deliveryPrice) || 0;
  const revenue = productRevenue + delivery;
  const profit = revenue - cogs;

  return (
    <section className="surface order-card cost-trace" style={{ marginTop: 18 }}>
      <div className="order-card-head">
        <div>
          <h2 className="order-card-title">Traçabilité des coûts & marge</h2>
          <p className="order-card-sub">
            Prix de vente facturé et lots d'achat consommés selon la méthode du premier entré, premier sorti.
          </p>
        </div>
        <Layers size={17} color="hsl(var(--primary))" />
      </div>

      <div className="cost-lines">
        {lines.map((line, i) => (
          <div key={`${line.id}-${i}`} className="cost-line">
            <div className="cost-line-head">
              <strong>{line.name}</strong>
              <span className="mono">
                Revenu {formatDA(line.lineRevenue ?? discountedPrice(line) * line.quantity)} DA
                {" · "}Coût {formatDA(line.cogs || 0)} DA
                {" · "}Marge {formatDA((line.lineRevenue ?? discountedPrice(line) * line.quantity) - (line.cogs || 0))} DA
              </span>
            </div>
            {line.costAllocations && line.costAllocations.length ? (
              <div className="cost-allocations">
                {line.costAllocations.map((a, j) => (
                  <span key={j} className="cost-chip mono">
                    {a.quantity} {a.quantity === 1 ? "unité" : "unités"} × {formatDA(a.unitCost)} DA = {formatDA(a.cost)} DA
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <div className="summary-list" style={{ marginTop: 18 }}>
        <div className="summary-row">
          <span>Revenu marchandises (prix facturés)</span>
          <strong className="mono">{formatDA(productRevenue)} DA</strong>
        </div>
        <div className="summary-row">
          <span>Coût d'achat des ventes</span>
          <strong className="mono">{formatDA(cogs)} DA</strong>
        </div>
        {order.deliveryPrice !== undefined && order.deliveryPrice !== null ? (
          <div className="summary-row">
            <span>Livraison facturée</span>
            <strong className="mono">{formatDA(deliveryPriceValue(order))} DA</strong>
          </div>
        ) : null}
        <div className="summary-row summary-total">
          <span>Marge brute estimée (livraison incluse)</span>
          <strong className="mono">{formatDA(profit)} DA</strong>
        </div>
      </div>
      {order.status === "Annulée" ? (
        <p className="muted-note" style={{ marginTop: 12 }}>
          Commande annulée : les unités et les lots d'achat ont été remis en stock.
        </p>
      ) : null}
    </section>
  );
}

const deliveryPriceValue = (order) => Number(order.deliveryPrice) || 0;
