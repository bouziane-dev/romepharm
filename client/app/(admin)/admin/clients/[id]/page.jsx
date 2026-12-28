"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, KeyRound, ShieldAlert, Tag, Trash2 } from "lucide-react";
import { useStore } from "@/components/store";
import { ClientStatusBadge } from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { discountedPrice, formatDA, formatShortDate } from "@/lib/format";

const STATUSES = ["Actif", "Suspendu", "En attente"];

export default function AdminClientDetail() {
  const params = useParams();
  const id = params?.id;
  const { users, updateUser, orders, products, showToast } = useStore();
  const [revealOpen, setRevealOpen] = useState(false);
  const [confirmStep, setConfirmStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [discountInput, setDiscountInput] = useState("");

  const user = useMemo(
    () => users.find((u) => u.id === id) || null,
    [users, id]
  );

  const clientOrders = useMemo(() => {
    if (!user) return [];
    const key = user.pharmacyName || user.name || user.username || user.clientName;
    return orders
      .filter(
        (o) =>
          o.clientName === key ||
          o.clientId === key ||
          o.userName === key ||
          o.buyer === key
      )
      .sort((a, b) => {
        const ta = a.date ? new Date(a.date).getTime() : 0;
        const tb = b.date ? new Date(b.date).getTime() : 0;
        return tb - ta;
      });
  }, [orders, user]);

  if (!user) {
    return (
      <div className="surface" style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "hsl(var(--muted-foreground))", fontSize: 14 }}>
          Client introuvable.
        </p>
        <Link href="/admin/clients" className="button button-secondary" style={{ marginTop: 12 }}>
          Retour aux clients
        </Link>
      </div>
    );
  }

  const displayName = user.name || user.username || "Client";
  const username = user.name || user.username || "";
  const totals = clientOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const productDiscounts = Array.isArray(user.productDiscounts)
    ? user.productDiscounts.map((d) => ({
        product: String(d.product),
        discount: Number(d.discount) || 0,
      }))
    : [];

  const changeStatus = async (status) => {
    await updateUser(user.id, { status });
    showToast(`Statut mis à jour : ${status}`);
  };

  const saveProductDiscount = async () => {
    const productId = String(selectedProductId || "");
    const pct = Number(discountInput);
    if (!productId) {
      showToast("Sélectionnez un produit");
      return;
    }
    if (!Number.isInteger(pct) || pct < 0 || pct > 99) {
      showToast("La remise doit être un entier entre 0 et 99 %");
      return;
    }
    const next = [
      ...productDiscounts.filter((d) => d.product !== productId),
      { product: productId, discount: pct },
    ];
    await updateUser(user.id, { productDiscounts: next });
    setSelectedProductId("");
    setDiscountInput("");
    showToast(
      pct === 0
        ? "Remise client retirée (0 % appliqué)"
        : `Remise personnalisée enregistrée : -${pct} %`
    );
  };

  const removeProductDiscount = async (productId) => {
    const next = productDiscounts.filter((d) => d.product !== productId);
    await updateUser(user.id, { productDiscounts: next });
    showToast("Remise personnalisée supprimée");
  };

  const handleReveal = () => setRevealed(true);

  const handleResetPassword = async () => {
    if (newPassword.trim().length < 8) {
      showToast("Le mot de passe doit contenir au moins 8 caractères");
      return;
    }
    await updateUser(user.id, { password: newPassword.trim() });
    setNewPassword("");
    setRevealOpen(false);
    setConfirmStep(0);
    setRevealed(false);
    showToast("Mot de passe réinitialisé");
  };

  return (
    <>
      <Link
        href="/admin/clients"
        className="crumb-link"
        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, marginBottom: 14 }}
      >
        <ChevronLeft size={14} />
        Retour aux clients
      </Link>

      <div className="detail-hero surface" style={{ padding: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div className="avatar" style={{ width: 48, height: 48, fontSize: 17 }}>
            {(displayName.match(/[A-Za-z0-9]/g) || ["?"]).slice(0, 2).join("").toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ margin: 0, fontSize: 20 }}>{displayName}</h1>
              <ClientStatusBadge status={user.status} />
            </div>
            <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
              @{username} · {user.role === "admin" ? "Administrateur" : "Client"}
            </span>
          </div>
          <strong className="mono" style={{ color: "#b45309", fontSize: 16 }}>
            {formatDA(user.encours || 0)}
            <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
              encours
            </span>
          </strong>
        </div>
      </div>

      <div className="stats-layout" style={{ marginBottom: 18 }}>
        <div className="surface">
          <h3 style={{ margin: "0 0 4px", fontSize: 14 }}>Profil</h3>
          <p style={{ margin: "0 0 14px", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
            Coordonnées et informations du compte
          </p>
          <div className="kv">
            <div className="kv-row">
              <span>Nom d'utilisateur</span>
              <strong>{username || "—"}</strong>
            </div>
            <div className="kv-row">
              <span>Téléphone</span>
              <strong>{user.phone || "—"}</strong>
            </div>
            <div className="kv-row">
              <span>Adresse</span>
              <strong>{user.address || "—"}</strong>
            </div>
            <div className="kv-row">
              <span>Encours</span>
              <strong className="mono" style={{ color: "#b45309" }}>
                {formatDA(user.encours || 0)}
              </strong>
            </div>
            <div className="kv-row">
              <span>Compte créé</span>
              <strong>{user.createdAt ? formatShortDate(user.createdAt) : "—"}</strong>
            </div>
          </div>
        </div>

        <div className="surface">
          <h3 style={{ margin: "0 0 4px", fontSize: 14 }}>Statut du compte</h3>
          <p style={{ margin: "0 0 14px", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
            Contrôle l'accès à la plateforme
          </p>
          <div className="seg-control" style={{ marginBottom: 18 }}>
            {STATUSES.map((s) => (
              <button
                key={s}
                className={user.status === s ? "active" : ""}
                onClick={() => changeStatus(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setRevealOpen(true)} data-testid="button-reveal-password">
            <KeyRound size={15} />
            Mot de passe
          </Button>
          <div className="menu-sep" style={{ margin: "16px 0" }} />
          <div className="kv">
            <div className="kv-row">
              <span>Commandes</span>
              <strong>{clientOrders.length}</strong>
            </div>
            <div className="kv-row">
              <span>Total commandes</span>
              <strong className="mono">{formatDA(totals)}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="surface" style={{ padding: 22, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 4 }}>
          <Tag size={16} color="#256b4f" />
          <h3 style={{ margin: 0, fontSize: 14 }}>Remises personnalisées</h3>
        </div>
        <p style={{ margin: "0 0 16px", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
          Remise appliquée à ce client uniquement. Elle remplace la remise catalogue du produit (0 % = aucune remise pour ce client).
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select
            className="text-input"
            style={{ flex: "1 1 220px" }}
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            data-testid="select-discount-product"
          >
            <option value="">Choisir un produit...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatDA(p.price)} · catalogue -{Number(p.discount) || 0} %)
              </option>
            ))}
          </select>
          <input
            className="text-input"
            style={{ width: 110 }}
            type="number"
            min="0"
            max="99"
            step="1"
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            placeholder="%"
            aria-label="Remise personnalisée"
            data-testid="input-discount-pct"
          />
          <Button onClick={saveProductDiscount} data-testid="button-save-discount">
            Enregistrer
          </Button>
        </div>

        <div className="menu-sep" style={{ margin: "16px 0" }} />
        {productDiscounts.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
            Aucune remise personnalisée : ce client utilise les remises du catalogue.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Catalogue</th>
                <th>Pour ce client</th>
                <th>Prix client</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {productDiscounts.map((d) => {
                const product = products.find((p) => p.id === d.product);
                const effective = product
                  ? { ...product, effectiveDiscount: d.discount }
                  : null;
                return (
                  <tr key={d.product}>
                    <td data-label="Produit">
                      <strong style={{ fontSize: 12 }}>{product?.name || "Produit supprimé"}</strong>
                    </td>
                    <td data-label="Catalogue">
                      <span className="mono" style={{ fontSize: 12 }}>
                        -{Number(product?.discount) || 0} %
                      </span>
                    </td>
                    <td data-label="Pour ce client">
                      <strong className="mono" style={{ fontSize: 12, color: "#256b4f" }}>
                        -{d.discount} %
                      </strong>
                    </td>
                    <td data-label="Prix client">
                      <strong className="mono" style={{ fontSize: 12 }}>
                        {effective ? formatDA(discountedPrice(effective)) : "—"}
                      </strong>
                    </td>
                    <td data-label="Action" style={{ textAlign: "right" }}>
                      <button
                        className="remove-button"
                        onClick={() => removeProductDiscount(d.product)}
                        aria-label={`Retirer la remise sur ${product?.name || d.product}`}
                        title="Supprimer la remise personnalisée"
                        data-testid={`button-remove-discount-${d.product}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </div>

      <div className="surface table-surface">
        <h3 style={{ margin: "0 0 12px", fontSize: 14 }}>Historique des commandes</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Commande</th>
              <th>Date</th>
              <th>Statut</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {clientOrders.map((o) => (
              <tr key={o.id}>
                <td data-label="Commande">
                  <strong style={{ fontSize: 12 }}>{o.id}</strong>
                </td>
                <td data-label="Date">{formatShortDate(o.date)}</td>
                <td data-label="Statut">
                  <ClientStatusBadge status={o.status} />
                </td>
                <td data-label="Total">
                  <strong className="mono" style={{ fontSize: 12 }}>
                    {formatDA(o.total)}
                  </strong>
                </td>
              </tr>
            ))}
            {clientOrders.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: "center", padding: 24, color: "hsl(var(--muted-foreground))", fontSize: 13 }}>
                  Aucune commande pour ce client
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <Modal
        open={revealOpen}
        onClose={() => {
          setRevealOpen(false);
          setConfirmStep(0);
          setRevealed(false);
          setNewPassword("");
        }}
        title="Mot de passe"
      >
        {!revealed ? (
          <div style={{ textAlign: "center", padding: "4px 0 8px" }}>
            <ShieldAlert size={30} color="#b45309" style={{ marginBottom: 10 }} />
            <p style={{ fontSize: 14, margin: 0 }}>
              {confirmStep === 0
                ? "Réinitialiser le mot de passe de cet utilisateur ? Veuillez confirmer."
                : "Dernière confirmation : le mot de passe actuel sera remplacé."}
            </p>
            {confirmStep === 1 ? (
              <p style={{ fontSize: 13, color: "hsl(var(--destructive))", marginTop: 8, fontWeight: 700 }}>
                Cette opération est sensible.
              </p>
            ) : null}
            <div style={{ display: "flex", justifyContent: "center", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
              <Button
                variant="secondary"
                onClick={() => {
                  setRevealOpen(false);
                  setConfirmStep(0);
                }}
              >
                Annuler
              </Button>
              <Button onClick={handleReveal} data-testid="button-confirm-reveal-password">
                {confirmStep === 0 ? "Confirmer" : "Continuer"}
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ padding: "4px 0 8px" }}>
            <p style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", margin: "0 0 10px" }}>
              Mot de passe actuel :
            </p>
            <div className="password-reveal" data-testid="revealed-password">
              (haché — non récupérable)
            </div>
            <div className="menu-sep" style={{ margin: "16px 0" }} />
            <p style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", margin: "0 0 10px" }}>
              Ou réinitialisez avec un nouveau mot de passe :
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                className="text-input"
                style={{ flex: "1 1 180px", minWidth: 0 }}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nouveau mot de passe"
                data-testid="input-reset-password"
              />
              <Button onClick={handleResetPassword} variant="secondary">
                Réinitialiser
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
