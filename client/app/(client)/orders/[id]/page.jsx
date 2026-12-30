"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Package, FileQuestion, MapPin, StickyNote, Printer, PackageCheck, Truck, Store } from "lucide-react";
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import { discountedPrice, formatDA } from "@/lib/format";

export default function OrderDetailPage({ params }) {
  const orderId = decodeURIComponent(params.id);
  const { orders, hydrated, currentUser, completeOrder, setOrderDelivery, showToast } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [deliveryDeclined, setDeliveryDeclined] = useState(false);
  const [deliverySaving, setDeliverySaving] = useState(false);

  if (!hydrated) return null;

  const order = orders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <EmptyState
        icon={<FileQuestion size={22} />}
        title="Commande introuvable"
        description="Cette commande n'existe pas ou a été retirée de votre historique."
        action={
          <Link href="/orders" className="button button-primary">
            Retour aux commandes
          </Link>
        }
      />
    );
  }

  const deliveryLabel =
    order.delivery === "ramassage"
      ? "Ramassage au dépôt"
      : order.delivery === "livraison"
        ? "Livraison à l'officine"
        : "Sans livraison";
  const hasDeliveryPrice = order.deliveryPrice !== undefined && order.deliveryPrice !== null;
  const deliveryPrice = hasDeliveryPrice ? Number(order.deliveryPrice) : null;

  const chooseDelivery = async (mode) => {
    setDeliverySaving(true);
    try {
      await setOrderDelivery(order.id, mode);
      showToast(
        mode === "livraison"
          ? "Livraison à l'officine demandée"
          : "Ramassage au dépôt demandé"
      );
    } catch {
      showToast("Impossible de modifier le mode de livraison. Réessayez.");
    } finally {
      setDeliverySaving(false);
    }
  };

  return (
    <>
          <PageHeader
            eyebrow={`Commande ${order.id}`}
            title="Détail de la commande"
            action={
              <div className="header-actions" style={{ justifyContent: "flex-end" }}>
                <Link href={`/orders/${encodeURIComponent(order.id)}/facture`} className="button button-primary" data-testid="link-invoice">
                  <Printer size={15} />
                  Imprimer la facture
                </Link>
                <Link href="/orders" className="button button-secondary" data-testid="button-back-orders">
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
                {order.note}
              </div>
            ) : null}
          </section>

          <section className="surface order-card" style={{ marginTop: 18 }}>
            <h2 className="order-card-title">Articles commandés</h2>
            <div className="order-lines">
              {order.lines.map((line) => {
                const unitPrice = line.unitSellingPrice ?? discountedPrice(line);
                const amount = line.lineRevenue ?? unitPrice * line.quantity;
                return (
                  <div key={line.id} className="order-line">
                    <div style={{ minWidth: 0 }}>
                      <b>{line.quantity} × </b>
                      <span>{line.name}</span>
                      <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>
                        {line.detail} — {formatDA(unitPrice)} / u
                      </span>
                    </div>
                    <strong className="mono" style={{ whiteSpace: "nowrap", fontSize: 10 }}>
                      {formatDA(amount)}
                    </strong>
                  </div>
                );
              })}
            </div>
            <div className="summary-list" style={{ marginTop: 20 }}>
              <div className="summary-row">
                <span>Sous-total</span>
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
                  {order.delivery === "aucune"
                    ? "Non demandée"
                    : deliveryPrice !== null
                      ? formatDA(deliveryPrice)
                      : "À confirmer"}
                </strong>
              </div>
              <div className="summary-row summary-total">
                <span>Total TTC</span>
                <strong data-testid="text-order-total">
                  {formatDA(order.total + (deliveryPrice || 0))}
                </strong>
              </div>
            </div>
          </section>

          {order.delivery === "aucune" &&
          order.status === "En attente" &&
          !deliveryDeclined ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Souhaitez-vous le service de livraison ?</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                Votre commande est enregistrée. Indiquez-nous si vous souhaitez une livraison à
                l&apos;officine ou un ramassage au dépôt. Les frais seront confirmés par notre équipe.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <Button onClick={() => chooseDelivery("livraison")} disabled={deliverySaving}>
                  <Truck size={15} />
                  Livraison à l&apos;officine
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => chooseDelivery("ramassage")}
                  disabled={deliverySaving}
                >
                  <Store size={15} />
                  Ramassage au dépôt
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setDeliveryDeclined(true)}
                  disabled={deliverySaving}
                >
                  Non merci
                </Button>
              </div>
            </section>
          ) : null}

          {order.status === "Livrée" ? (
            <section className="surface order-card" style={{ marginTop: 18 }}>
              <h2 className="order-card-title">Réception de la commande</h2>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 6 }}>
                Confirmez que la commande est bien arrivée dans votre officine.
              </p>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <Button
                  onClick={async () => {
                    setConfirming(true);
                    await completeOrder(order.id);
                    setConfirming(false);
                    showToast(`Commande ${order.id} marquée comme reçue`);
                  }}
                  disabled={confirming}
                  data-testid="button-confirm-delivery"
                >
                  <PackageCheck size={15} />
                  Confirmer la réception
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
                  <div className="info-label">Adresse</div>
                  <div className="info-value">{currentUser?.name || "—"}<br />{currentUser?.address || "—"}</div>
                </div>
              </div>
              <div style={{ marginTop: 4 }}>
                <div className="info-label">Mode</div>
                <div className="info-value">{deliveryLabel}</div>
              </div>
              <div style={{ marginTop: 12 }}>
                <div className="info-label">Réceptionnaire</div>
                <div className="info-value">{currentUser?.shortName || currentUser?.name || "—"}</div>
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
