"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, FileQuestion } from "lucide-react";
import { useStore } from "@/components/store";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import BrandMark from "@/components/layout/BrandMark";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { discountedPrice, formatDA } from "@/lib/format";

export default function InvoicePage({ params }) {
  const orderId = decodeURIComponent(params.id);
  const { orders, hydrated, currentUser } = useStore();

  useEffect(() => {
    document.body.classList.add("print-invoice");
    return () => document.body.classList.remove("print-invoice");
  }, []);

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

  return (
    <>
      <div className="header-actions no-print" style={{ justifyContent: "flex-end", marginBottom: 16 }}>
        <Link href={`/orders/${encodeURIComponent(order.id)}`} className="button button-secondary">
          <ArrowLeft size={15} />
          Retour à la commande
        </Link>
        <Button onClick={() => window.print()}>
          <Printer size={15} />
          Imprimer la facture
        </Button>
      </div>

      <div className="invoice-sheet" data-testid="invoice-sheet">
        <div className="invoice-head">
          <div className="invoice-brand">
            <BrandMark />
            <div>
              <div className="invoice-brand-name">XPharm</div>
              <div className="invoice-brand-sub">Parapharmacie — Fournisseur</div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <h1 className="invoice-title">Facture</h1>
            <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>{order.id}</div>
            <div style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", marginTop: 3 }}>
              Émise le {order.date}
            </div>
            <div style={{ marginTop: 7 }}>
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
        </div>

        <div className="invoice-parties">
          <div>
            <div className="info-label">Fournisseur</div>
            <div className="info-value">
              XPharm Parapharmacie
              <br />
              Zone industrielle, Bab Ezzouar, Alger
              <br />
              contact@romepharm.dz
            </div>
          </div>
          <div>
            <div className="info-label">Client</div>
            <div className="info-value">
              {currentUser?.name || "—"} ({currentUser?.name || "—"})
              <br />
              {currentUser?.address || "—"}
              <br />
              {currentUser?.phone || "—"}
            </div>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
        <table className="invoice-lines">
          <thead>
            <tr>
              <th>Référence</th>
              <th>Quantité</th>
              <th>Prix unitaire</th>
              <th style={{ textAlign: "right" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => {
              const unitPrice = line.unitSellingPrice ?? discountedPrice(line);
              const amount = line.lineRevenue ?? unitPrice * line.quantity;
              return (
                <tr key={line.id}>
                  <td>
                    <strong>{line.name}</strong>
                    <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                      {line.detail}
                    </span>
                  </td>
                  <td>{line.quantity}</td>
                  <td>
                    {formatDA(unitPrice)}
                    {line.discount ? (
                      <span
                        className="mono"
                        style={{ display: "block", fontSize: 9, color: "#256b4f", fontWeight: 700 }}
                      >
                        Remise -{line.discount}%
                      </span>
                    ) : null}
                  </td>
                  <td style={{ textAlign: "right" }} className="mono">
                    {formatDA(amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>

        <div className="summary-list invoice-totals">
          <div className="summary-row">
            <span>Sous-total marchandises</span>
            <strong>{formatDA(order.total)}</strong>
          </div>
          <div className="summary-row">
            <span>Livraison ({deliveryLabel})</span>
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
            <strong>{formatDA(order.total + (deliveryPrice || 0))}</strong>
          </div>
        </div>

        <div className="invoice-foot">
          Frais de livraison confirmés par le fournisseur avant expédition (0 DA si la livraison est offerte).
          Document valant bon de commande pour la pharmacie{" "}
          {currentUser?.name || "—"}.
        </div>
      </div>
    </>
  );
}
