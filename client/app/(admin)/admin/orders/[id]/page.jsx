"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, X, PackageCheck, Archive, MapPin, StickyNote } from "lucide-react";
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
      : "Livraison à l'officine";
  const deliveryPrice = Number(order.deliveryPrice) || null;
  const pending = order.status === "En attente";

  const confirm = () => {
    const price = Number(priceDraft);
    if (!(price > 0)) return;
    confirmOrder(order.id, price);
    showToast(`Commande ${order.id} confirmée — livraison ${formatDA(price)}`);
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
          <div style={{ display: "flex", gap: 9 }}>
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
                      {line.detail} — {formatDA(discountedPrice(line))} / u
                    </span>
                  </div>
                  <strong className="mono" style={{ whiteSpace: "nowrap", fontSize: 10 }}>
                    {formatDA(discountedPrice(line) * line.quantity)}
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
                <strong style={deliveryPrice ? undefined : { color: "hsl(var(--muted-foreground))" }}>
                  {deliveryPrice ? formatDA(deliveryPrice) : "À confirmer"}
                </strong>
              </div>
              <div className="summary-row summary-total">
                <span>Total TTC</span>
                <strong>{formatDA(order.total + (deliveryPrice || 0))}</strong>
              </div>
            </div>
          </section>

          {pending ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Validation de la commande</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                Fixez les frais de livraison avant de confirmer cette commande.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <input
                  type="number"
                  className="text-input"
                  style={{ width: 160 }}
                  min={1}
                  placeholder="Prix de livraison (DA)"
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                />
                <Button onClick={confirm} disabled={!(Number(priceDraft) > 0)}>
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
