"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Check, ChevronRight, Archive, Trash2, ShieldAlert } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { formatDA } from "@/lib/format";
import { useStore } from "@/components/store";

const STATUSES = [
  "Tous les statuts",
  "En attente",
  "Confirmée",
  "Livrée",
  "Terminée",
  "Archivée",
  "Annulée",
];

export default function AdminOrders() {
  const { orders, refreshOrders, confirmOrder, archiveOrder, removeOrder, showToast, users } = useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(STATUSES[0]);
  const [priceDrafts, setPriceDrafts] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmStep, setConfirmStep] = useState(0);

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

  const clientName = (order) => {
    const u = users.find((x) => x._id === order.clientId || x.id === order.clientId);
    return (u && (u.pharmacyName || u.name)) || "—";
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesQuery = !q || o.id.toLowerCase().includes(q);
      const matchesStatus = status === STATUSES[0] || o.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [orders, query, status]);

  const setDraft = (id) => (e) =>
    setPriceDrafts((prev) => ({ ...prev, [id]: e.target.value }));

  const isPriceValid = (value) =>
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0;

  const confirm = (o) => {
    if (!isPriceValid(priceDrafts[o.id])) return;
    const price = Number(priceDrafts[o.id]);
    confirmOrder(o.id, price);
    showToast(
      `Commande ${o.id} confirmée — ${
        price === 0 ? "livraison offerte (0 DA)" : `livraison ${formatDA(price)}`
      }`
    );
  };

  const archive = (o) => {
    archiveOrder(o.id);
    showToast(`Commande ${o.id} archivée`);
  };

  const openDelete = (o) => {
    setDeleteTarget(o);
    setConfirmStep(0);
  };

  const doDelete = () => {
    if (!deleteTarget) return;
    removeOrder(deleteTarget.id);
    showToast(`Commande ${deleteTarget.id} supprimée`);
    setDeleteTarget(null);
    setConfirmStep(0);
  };

  return (
    <>
      <PageHeader
        eyebrow="Gestion des commandes"
        title="Commandes clients"
        description="Suivez le cycle complet des commandes, de la réception à la livraison."
      />

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une commande..."
          />
        </div>
        <select
          className="select-control"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="surface table-surface">
        <table className="data-table">
          <thead>
            <tr>
              <th>N° commande</th>
              <th>Client</th>
              <th>Date</th>
              <th>Références</th>
              <th>Montant</th>
              <th>Statut</th>
              <th style={{ textAlign: "right" }}>Livraison & action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id}>
                <td data-label="N° commande">
                  <strong className="mono">{o.id}</strong>
                </td>
                <td data-label="Client">{clientName(o)}</td>
                <td data-label="Date">{o.date}</td>
                <td data-label="Références">{o.lines.length}</td>
                <td data-label="Montant">
                  <strong className="mono" style={{ color: "hsl(25 79% 49%)" }}>
                    {formatDA(o.total)}
                  </strong>
                </td>
                <td data-label="Statut">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td data-label="Livraison & action" style={{ textAlign: "right" }}>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      flexWrap: "wrap",
                      gap: 7,
                      maxWidth: "100%",
                    }}
                  >
                    <Link
                      href={`/admin/orders/${encodeURIComponent(o.id)}`}
                      className="button button-secondary"
                      style={{ display: "inline-flex" }}
                      title="Voir le détail de la commande"
                    >
                      Détail
                      <ChevronRight size={13} />
                    </Link>
                    {o.status === "En attente" ? (
                      <>
                        <input
                          type="number"
                          className="text-input"
                          style={{ width: 150, height: 34 }}
                          min={0}
                          step="1"
                          placeholder="Prix livraison (0 possible)"
                          title="Frais de livraison à fixer avant confirmation (0 autorisé)"
                          value={priceDrafts[o.id] ?? ""}
                          onChange={setDraft(o.id)}
                        />
                        <Button
                          onClick={() => confirm(o)}
                          disabled={!isPriceValid(priceDrafts[o.id])}
                          style={{ display: "inline-flex" }}
                        >
                          Confirmer
                          <Check size={13} />
                        </Button>
                      </>
                    ) : (
                      <>
                        {o.deliveryPrice !== undefined && o.deliveryPrice !== null ? (
                          <span
                            className="mono"
                            style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}
                            title="Frais de livraison"
                          >
                            Livraison : {formatDA(o.deliveryPrice)}
                          </span>
                        ) : null}
                        {o.status === "Livrée" || o.status === "Terminée" ? (
                          <Button
                            variant="secondary"
                            onClick={() => archive(o)}
                            style={{ display: "inline-flex" }}
                          >
                            Archiver
                            <Archive size={13} />
                          </Button>
                        ) : null}
                      </>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() => openDelete(o)}
                      title="Supprimer la commande"
                      aria-label={`Supprimer la commande ${o.id}`}
                      style={{
                        display: "inline-flex",
                        color: "hsl(var(--destructive))",
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!deleteTarget}
        onClose={() => {
          setDeleteTarget(null);
          setConfirmStep(0);
        }}
        title="Supprimer la commande"
      >
        <div style={{ textAlign: "center", padding: "4px 0 8px" }}>
          <ShieldAlert size={30} color="#b45309" style={{ marginBottom: 10 }} />
          <p style={{ fontSize: 14, margin: 0 }}>
            {confirmStep === 0
              ? `Supprimer définitivement la commande ${deleteTarget?.id} ?`
              : "Dernière confirmation : la commande sera définitivement supprimée."}
          </p>
          {confirmStep === 1 ? (
            <p style={{ fontSize: 13, color: "hsl(var(--destructive))", marginTop: 8, fontWeight: 700 }}>
              Cette action est irréversible.
            </p>
          ) : null}
          <div style={{ display: "flex", justifyContent: "center", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteTarget(null);
                setConfirmStep(0);
              }}
            >
              Annuler
            </Button>
            <Button
              variant={confirmStep === 1 ? "danger" : "primary"}
              onClick={() => {
                if (confirmStep === 0) {
                  setConfirmStep(1);
                } else {
                  doDelete();
                }
              }}
            >
              {confirmStep === 0 ? "Confirmer" : "Supprimer définitivement"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
