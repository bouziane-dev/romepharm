"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShoppingCart,
  Truck,
  MapPin,
  Package,
  Pill,
  Droplets,
  Baby,
  HeartPulse,
  Store,
  Printer,
} from "lucide-react";

const CATEGORY_ICON = {
  Médicaments: Pill,
  "Dermocosmétique": Droplets,
  Bébé: Baby,
  Parapharmacie: HeartPulse,
};
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { discountedPrice, effectiveDiscount, formatDA } from "@/lib/format";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    cartTotal,
    cartCount,
    placeOrder,
    setOrderDelivery,
    hydrated,
    showToast,
    currentUser,
  } = useStore();
  const [notes, setNotes] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [deliveryDeclined, setDeliveryDeclined] = useState(false);
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyRef = useRef(`ck-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const confirm = async () => {
    setSubmitting(true);
    try {
      const order = await placeOrder("aucune", notes, idempotencyRef.current);
      setConfirmedOrder(order);
      setDeliveryDeclined(false);
      showToast("Commande confirmée avec succès");
    } catch (err) {
      showToast(err?.message || "Impossible d'enregistrer la commande. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  };

  const chooseDelivery = async (mode) => {
    if (!confirmedOrder) return;
    setDeliverySaving(true);
    try {
      const updated = await setOrderDelivery(confirmedOrder.id, mode);
      setConfirmedOrder(updated);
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

  if (confirmedOrder) {
    return (
      <>
        <PageHeader
          eyebrow="Commande confirmée"
          title="Merci pour votre commande"
          action={
            <button
              className="button button-secondary"
              onClick={() => router.push("/")}
            >
              <ArrowLeft size={15} />
              Retour à la boutique
            </button>
          }
        />
        <div className="confirmation-card surface">
          <div className="confirmation-badge">
            <CheckCircle2 size={38} />
          </div>
          <h2>Commande {confirmedOrder.id} confirmée</h2>
          <p>
            Votre commande a bien été enregistrée. Notre équipe la prépare et
            vous recevrez une notification dès son expédition.
          </p>

          <div
            className="surface"
            style={{
              textAlign: "left",
              marginTop: 24,
              padding: "18px 20px",
              borderRadius: 14,
              borderColor: "hsl(var(--border))",
              boxShadow: "none",
            }}
          >
            <div className="summary-list">
              <div className="summary-row">
                <span>Numéro de commande</span>
                <strong className="mono">{confirmedOrder.id}</strong>
              </div>
              <div className="summary-row">
                <span>Date</span>
                <strong>{confirmedOrder.date}</strong>
              </div>
              <div className="summary-row">
                <span>Mode de livraison</span>
                <strong>
                  {confirmedOrder.delivery === "livraison"
                    ? "Livraison à l'officine"
                    : confirmedOrder.delivery === "ramassage"
                      ? "Ramassage au dépôt"
                      : "Sans livraison"}
                </strong>
              </div>
              <div className="summary-row">
                <span>Références</span>
                <strong>{confirmedOrder.lines.length}</strong>
              </div>
              <div className="summary-row summary-total">
                <span>Total TTC</span>
                <strong style={{ color: "hsl(var(--primary))", fontFamily: "var(--app-font-mono)" }}>
                  {formatDA(confirmedOrder.total)}
                </strong>
              </div>
            </div>
          </div>

          {confirmedOrder.delivery === "aucune" && !deliveryDeclined ? (
            <div
              className="surface"
              style={{
                textAlign: "left",
                marginTop: 16,
                padding: "18px 20px",
                borderRadius: 14,
                borderColor: "hsl(var(--border))",
                boxShadow: "none",
              }}
            >
              <h3 className="order-card-title">Souhaitez-vous le service de livraison ?</h3>
              <p style={{ margin: "6px 0 14px", fontSize: 12, color: "hsl(var(--muted-foreground))", lineHeight: 1.5 }}>
                Votre commande est enregistrée. Indiquez-nous si vous souhaitez une livraison à
                l&apos;officine ou un ramassage au dépôt. Les frais de livraison seront confirmés
                par notre équipe.
              </p>
              <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => chooseDelivery("livraison")}
                  disabled={deliverySaving}
                >
                  <Truck size={15} />
                  Livraison à l&apos;officine
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => chooseDelivery("ramassage")}
                  disabled={deliverySaving}
                >
                  <Store size={15} />
                  Ramassage au dépôt
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => setDeliveryDeclined(true)}
                  disabled={deliverySaving}
                >
                  Non merci
                </button>
              </div>
            </div>
          ) : null}

          <div className="confirmation-actions">
            <Link href="/orders" className="button button-primary">
              <Package size={15} />
              Suivre ma commande
            </Link>
            <Link
              href={`/orders/${encodeURIComponent(confirmedOrder.id)}/facture`}
              className="button button-secondary"
              data-testid="link-invoice"
            >
              <Printer size={15} />
              Imprimer la facture
            </Link>
            <Link href="/" className="button button-secondary">
              Retour à la boutique
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (!hydrated) return null;

  if (cart.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart size={22} />}
        title="Votre panier est vide"
        description="Ajoutez des produits au panier avant de passer commande."
        action={
          <Link href="/" className="button button-primary">
            Parcourir le catalogue
          </Link>
        }
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Finaliser la commande"
        title="Confirmation de commande"
        description="Vérifiez votre sélection et validez votre commande. La livraison est optionnelle : vous pourrez la demander juste après."
        action={
          <button className="button button-secondary" onClick={() => router.push("/cart")}>
            <ArrowLeft size={15} />
            Retour au panier
          </button>
        }
      />

      <div className="checkout-layout">
        <div>
          <section className="surface checkout-card">
            <h2 className="order-card-title">Votre sélection ({cartCount})</h2>
            <div className="cart-list" style={{ margin: "0 -20px" }}>
              {cart.map((item) => {
                const Icon = CATEGORY_ICON[item.category] || Pill;
                return (
                <div className="cart-item" key={item.id} style={{ gridTemplateColumns: "1fr 130px 115px" }}>
                  <div className="cart-product">
                    <div className={`mini-art ${item.art}`}>
                      <Icon size={16} />
                    </div>
                    <div>
                      <strong>{item.name}</strong>
                      <span>{item.detail}</span>
                    </div>
                  </div>
                  <span className="cart-price">
                    {effectiveDiscount(item) ? (
                      <>
                        {formatDA(discountedPrice(item))}{" "}
                        <s style={{ fontSize: 9, fontWeight: 400, color: "hsl(var(--muted-foreground))" }}>
                          {formatDA(item.price)}
                        </s>
                      </>
                    ) : (
                      formatDA(item.price)
                    )}
                  </span>
                  <span className="qty-control">
                    <b
                      style={{
                        width: "100%",
                        textAlign: "center",
                        padding: "8px 0",
                        fontFamily: "var(--app-font-mono)",
                        fontSize: 11,
                      }}
                    >
                      × {item.quantity}
                    </b>
                  </span>
                </div>
              );
              })}
            </div>
          </section>

          <section className="surface checkout-card">
            <h2 className="order-card-title">Coordonnées de livraison</h2>
            <div className="info-grid" style={{ marginTop: 14 }}>
              <div>
                <div className="info-label">Adresse de livraison</div>
                <div className="info-value">
                  {currentUser?.name || "—"}
                  <br />
                  {currentUser?.address || "—"}
                </div>
              </div>
              <div>
                <div className="info-label">Réceptionnaire</div>
                <div className="info-value">{currentUser?.shortName || currentUser?.name || "—"}</div>
              </div>
              <div className="field full">
                <label htmlFor="checkout-notes">Note pour le préparateur (facultatif)</label>
                <textarea
                  id="checkout-notes"
                  className="textarea-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Indiquez une précaution particulière, un commentaire..."
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="summary-sticky">
          <section className="surface checkout-card">
            <h2 className="order-card-title">Récapitulatif</h2>
            <div className="summary-list" style={{ marginTop: 16 }}>
              <div className="summary-row">
                <span>Sous-total</span>
                <strong>{formatDA(cartTotal)}</strong>
              </div>
              <div className="summary-row">
                <span>Livraison</span>
                <strong style={{ color: "hsl(var(--muted-foreground))" }}>Optionnelle</strong>
              </div>
              <div className="summary-row checkout-total">
                <span>Total TTC</span>
                <strong>{formatDA(cartTotal)}</strong>
              </div>
            </div>
            <p style={{ margin: "12px 0 0", fontSize: 11, lineHeight: 1.5, color: "hsl(var(--muted-foreground))" }}>
              Vous pourrez choisir la livraison ou le ramassage au dépôt après avoir passé votre commande.
            </p>

            <button
              className="button button-primary"
              style={{ width: "100%", marginTop: 18 }}
              onClick={confirm}
              disabled={submitting}
              data-testid="button-place-order"
            >
              {submitting ? "Enregistrement..." : "Confirmer la commande"}
              {!submitting && <ArrowRight size={15} />}
            </button>
            <button
              className="button button-secondary"
              style={{ width: "100%", marginTop: 10 }}
              onClick={() => router.push("/cart")}
            >
              <MapPin size={14} />
              Modifier le panier
            </button>
          </section>
        </aside>
      </div>
    </>
  );
}
