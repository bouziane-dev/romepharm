"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PackagePlus,
  Layers,
  Wallet,
  TrendingUp,
  Pencil,
  Trash2,
  Check,
  X,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import { formatDA } from "@/lib/format";
import api from "@/lib/api";
import { useStore } from "@/components/store";

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

const EMPTY_FORM = {
  product: "",
  quantity: "",
  unitCost: "",
  purchaseDate: today(),
  expiryDate: "",
  reference: "",
  supplier: "",
};

export default function AdminPurchases() {
  const { products, refreshProducts, showToast } = useStore();
  const [batches, setBatches] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [list, overview] = await Promise.all([
        api.purchases.list(),
        api.stats.overview().catch(() => null),
      ]);
      setBatches(list);
      setStats(overview);
      await refreshProducts();
    } catch (e) {
      setError(e.message || "Impossible de charger les achats.");
    } finally {
      setLoading(false);
    }
  }, [refreshProducts]);

  useEffect(() => {
    load();
  }, [load]);

  const inventoryRows = useMemo(
    () =>
      [...products]
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          trackedStock: p.trackedStock || 0,
          batchCount: p.batchCount || 0,
          inventoryValue: p.inventoryValue || 0,
        }))
        .filter((p) =>
          !search.trim() ||
          `${p.name} ${p.category}`.toLowerCase().includes(search.trim().toLowerCase())
        )
        .sort((a, b) => b.inventoryValue - a.inventoryValue),
    [products, search]
  );

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return !q
      ? batches
      : batches.filter((b) =>
          `${b.productName || ""} ${b.reference || ""} ${b.supplier || ""} ${b.note || ""}`
            .toLowerCase()
            .includes(q)
        );
  }, [batches, search]);

  const financial = stats?.financial || null;
  const inv = financial?.inventory || null;

  const addBatch = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.purchases.create({
        product: form.product,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        purchaseDate: form.purchaseDate || today(),
        expiryDate: form.expiryDate || null,
        reference: form.reference,
        supplier: form.supplier,
      });
      setForm({ ...EMPTY_FORM, product: form.product });
      await load();
      showToast("Achat enregistré");
    } catch (err) {
      setError(err.message || "Impossible d'enregistrer l'achat.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (b) => {
    setEditingId(b.id);
    setEditForm({
      quantity: String(b.quantity),
      unitCost: String(b.unitCost),
      purchaseDate: toDateInput(b.purchaseDate),
      expiryDate: toDateInput(b.expiryDate),
      reference: b.reference || "",
      supplier: b.supplier || "",
    });
    setError("");
  };

  const saveEdit = async (id) => {
    setError("");
    setSaving(true);
    try {
      await api.purchases.update(id, {
        quantity: Number(editForm.quantity),
        unitCost: Number(editForm.unitCost),
        purchaseDate: editForm.purchaseDate,
        expiryDate: editForm.expiryDate || null,
        reference: editForm.reference,
        supplier: editForm.supplier,
      });
      setEditingId(null);
      await load();
      showToast("Lot mis à jour");
    } catch (err) {
      setError(err.message || "Impossible de modifier le lot.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    setSaving(true);
    try {
      await api.purchases.remove(deleteTarget.id);
      setDeleteTarget(null);
      await load();
      showToast("Lot supprimé");
    } catch (err) {
      setError(err.message || "Impossible de supprimer le lot.");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Inventaire & coûts"
        title="Achats & stocks"
        description="Enregistrez vos lots d'achat, suivez le stock restant et calculez la valeur de l'inventaire selon la méthode du premier entré, premier sorti."
      />

      <div className="stat-grid finance-grid">
        <div className="stat-card">
          <div className="stat-card-head">
            <span className="stat-label">Valeur du stock restant</span>
            <span className="stat-icon">
              <Layers size={16} />
            </span>
          </div>
          <div className="stat-value mono">{formatDA(inv?.value || 0)} DA</div>
          <div className="stat-trend">{inv?.trackedUnits || 0} unités en stock</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-head">
            <span className="stat-label">Total des achats</span>
            <span className="stat-icon orange">
              <Wallet size={16} />
            </span>
          </div>
          <div className="stat-value mono">{formatDA(inv?.purchaseSpend || 0)} DA</div>
          <div className="stat-trend">{inv?.batchCount || 0} lot(s) enregistré(s)</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-head">
            <span className="stat-label">Chiffre d'affaires</span>
            <span className="stat-icon blue">
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="stat-value mono">{formatDA(financial?.all?.revenue || 0)} DA</div>
          <div className="stat-trend">Toutes commandes hors annulées</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-head">
            <span className="stat-label">Marge brute</span>
            <span className="stat-icon green">
              <PackagePlus size={16} />
            </span>
          </div>
          <div className="stat-value mono">{formatDA(financial?.all?.grossProfit || 0)} DA</div>
          <div className="stat-trend">
            Coût d'achat : {formatDA(financial?.all?.cogs || 0)} DA · {financial?.all?.marginPct || 0} %
          </div>
        </div>
      </div>

      {error ? (
        <div className="form-alert" role="alert" style={{ marginTop: 18 }}>
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      <section className="surface purchases-form-card">
        <div className="order-card-head">
          <div>
            <h3 className="order-card-title">Nouvel achat</h3>
            <p className="order-card-sub">
              Chaque lot conserve sa quantité restante et son prix d'achat unitaire pour le calcul du coût selon la méthode du premier entré, premier sorti.
            </p>
          </div>
        </div>
        <form className="form-grid" onSubmit={addBatch}>
          <div className="field full">
            <label htmlFor="pur-product">Produit</label>
            <select
              id="pur-product"
              className="select-control"
              required
              value={form.product}
              onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))}
            >
              <option value="">Sélectionner un produit...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pur-qty">Quantité achetée</label>
            <input
              id="pur-qty"
              className="text-input"
              type="number"
              min={1}
              step={1}
              required
              value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
              placeholder="Ex : 20"
            />
          </div>
          <div className="field">
            <label htmlFor="pur-cost">Prix d'achat unitaire (DA)</label>
            <input
              id="pur-cost"
              className="text-input"
              type="number"
              min={0}
              step="0.01"
              required
              value={form.unitCost}
              onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
              placeholder="Ex : 450"
            />
          </div>
          <div className="field">
            <label htmlFor="pur-date">Date d'achat</label>
            <input
              id="pur-date"
              className="text-input"
              type="date"
              required
              value={form.purchaseDate}
              onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="pur-expiry">Date de péremption</label>
            <input
              id="pur-expiry"
              className="text-input"
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="pur-ref">Référence (facture / bon)</label>
            <input
              id="pur-ref"
              className="text-input"
              value={form.reference}
              onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
              placeholder="Numéro de facture ou de bon"
            />
          </div>
          <div className="field">
            <label htmlFor="pur-supplier">Fournisseur</label>
            <input
              id="pur-supplier"
              className="text-input"
              value={form.supplier}
              onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
              placeholder="Nom du fournisseur"
            />
          </div>
          <div className="field full form-actions-row">
            <Button type="submit" variant="primary" disabled={saving || !form.product}>
              <PackagePlus size={15} />
              Enregistrer l'achat
            </Button>
          </div>
        </form>
      </section>

      <div className="toolbar" style={{ marginTop: 22 }}>
        <div className="search-wrap">
          <Layers size={16} />
          <input
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un produit, un fournisseur ou une référence..."
          />
        </div>
        <button className="button button-secondary" onClick={load} disabled={loading}>
          <RotateCcw size={15} />
          Actualiser
        </button>
      </div>

      <section className="surface table-surface">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date d'achat</th>
              <th>Produit</th>
              <th>Quantité</th>
              <th>Restant</th>
              <th>Prix d'achat</th>
              <th>Péremption</th>
              <th>Référence</th>
              <th>Fournisseur</th>
              <th>Coût total</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredBatches.map((b) => (
              <tr key={b.id}>
                {editingId === b.id ? (
                  <td data-label="Modifier" colSpan={10}>
                    <div className="batch-edit-form wide">
                      <div className="field">
                        <label>Quantité</label>
                        <input
                          className="text-input"
                          type="number"
                          min={b.quantity - b.remainingQuantity || 1}
                          value={editForm.quantity}
                          onChange={(e) => setEditForm((f) => ({ ...f, quantity: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Prix d'achat</label>
                        <input
                          className="text-input"
                          type="number"
                          min={0}
                          step="0.01"
                          value={editForm.unitCost}
                          onChange={(e) => setEditForm((f) => ({ ...f, unitCost: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Date d'achat</label>
                        <input
                          className="text-input"
                          type="date"
                          value={editForm.purchaseDate}
                          onChange={(e) => setEditForm((f) => ({ ...f, purchaseDate: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Date de péremption</label>
                        <input
                          className="text-input"
                          type="date"
                          value={editForm.expiryDate}
                          onChange={(e) => setEditForm((f) => ({ ...f, expiryDate: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Référence (facture / bon)</label>
                        <input
                          className="text-input"
                          value={editForm.reference}
                          onChange={(e) => setEditForm((f) => ({ ...f, reference: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Fournisseur</label>
                        <input
                          className="text-input"
                          value={editForm.supplier}
                          onChange={(e) => setEditForm((f) => ({ ...f, supplier: e.target.value }))}
                        />
                      </div>
                      <div className="batch-actions">
                        <Button onClick={() => saveEdit(b.id)} disabled={saving}>
                          <Check size={14} />
                          Valider
                        </Button>
                        <Button variant="secondary" onClick={() => setEditingId(null)}>
                          <X size={14} />
                          Annuler
                        </Button>
                      </div>
                    </div>
                  </td>
                ) : (
                  <>
                    <td data-label="Date d'achat">
                      <span className="mono">
                        {new Date(b.purchaseDate).toLocaleDateString("fr-FR")}
                      </span>
                    </td>
                    <td data-label="Produit">
                      <strong>{b.productName || "—"}</strong>
                    </td>
                    <td data-label="Quantité" className="mono">{b.quantity}</td>
                    <td data-label="Restant" className="mono"><b>{b.remainingQuantity}</b></td>
                    <td data-label="Prix d'achat" className="mono">{formatDA(b.unitCost)} DA</td>
                    <td data-label="Péremption" className="mono">
                      {b.expiryDate ? new Date(b.expiryDate).toLocaleDateString("fr-FR") : "—"}
                    </td>
                    <td data-label="Référence">{b.reference || "—"}</td>
                    <td data-label="Fournisseur">{b.supplier || "—"}</td>
                    <td data-label="Coût total" className="mono">{formatDA(b.totalCost)} DA</td>
                    <td data-label="Action" style={{ textAlign: "right" }}>
                      <div className="inline-actions">
                        <button
                          className="icon-action"
                          title="Modifier le lot"
                          aria-label="Modifier le lot"
                          onClick={() => startEdit(b)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="icon-action danger"
                          title="Supprimer le lot"
                          aria-label="Supprimer le lot"
                          onClick={() => setDeleteTarget(b)}
                          disabled={b.remainingQuantity < b.quantity}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
            {!filteredBatches.length && !loading ? (
              <tr>
                <td colSpan={10} className="empty-cell">
                  Aucun achat enregistré. Ajoutez un lot ci-dessus pour suivre votre stock.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <section className="surface table-surface" style={{ marginTop: 22 }}>
        <div className="order-card-head" style={{ padding: "18px 20px 0" }}>
          <div>
            <h3 className="order-card-title">Valorisation du stock par produit</h3>
            <p className="order-card-sub">
              Valeur au prix d'achat des unités restantes en stock.
            </p>
          </div>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Stock disponible</th>
              <th>Lots</th>
              <th style={{ textAlign: "right" }}>Valeur restante</th>
            </tr>
          </thead>
          <tbody>
            {inventoryRows.map((p) => (
              <tr key={p.id}>
                <td data-label="Produit"><strong>{p.name}</strong></td>
                <td data-label="Stock disponible" className="mono">
                  {p.trackedStock} {p.trackedStock === 1 ? "unité" : "unités"}
                </td>
                <td data-label="Lots" className="mono">{p.batchCount}</td>
                <td data-label="Valeur restante" className="mono" style={{ textAlign: "right" }}>
                  <strong>{formatDA(p.inventoryValue)} DA</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {deleteTarget ? (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setDeleteTarget(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Supprimer le lot">
            <div className="modal-head">
              <h3>Supprimer le lot</h3>
              <button className="modal-close" onClick={() => setDeleteTarget(null)} aria-label="Fermer">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: 13, color: "hsl(var(--muted-foreground))", lineHeight: 1.6 }}>
                Supprimer le lot de{" "}
                <strong>{deleteTarget.productName}</strong> du{" "}
                {new Date(deleteTarget.purchaseDate).toLocaleDateString("fr-FR")} (
                {deleteTarget.quantity} unités à {formatDA(deleteTarget.unitCost)} DA) ?
              </p>
              <div className="form-actions-row" style={{ marginTop: 18 }}>
                <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                  Annuler
                </Button>
                <Button variant="danger" onClick={confirmDelete} disabled={saving}>
                  <Trash2 size={14} />
                  Supprimer
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
