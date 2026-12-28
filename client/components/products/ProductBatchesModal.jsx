"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PackagePlus, Pencil, Trash2, Check, X, AlertCircle } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import api from "@/lib/api";
import { formatDA } from "@/lib/format";
import { useStore } from "@/components/store";

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

const EMPTY_BATCH = {
  quantity: "",
  unitCost: "",
  purchaseDate: today(),
  expiryDate: "",
  reference: "",
  supplier: "",
};

export default function ProductBatchesModal({ product, open, onClose, onChanged }) {
  const { refreshProducts, showToast } = useStore();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_BATCH);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    if (!product?.id || !open) return;
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await api.purchases.forProduct(product.id);
      if (requestRef.current !== requestId) return;
      setData(res);
    } catch (e) {
      if (requestRef.current !== requestId) return;
      setData(null);
      setError(e.message || "Impossible de charger les lots d'achat.");
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [product?.id, open]);

  useEffect(() => {
    if (open) {
      setData(null);
      setForm({ ...EMPTY_BATCH, purchaseDate: today() });
      setEditingId(null);
      setDeleteTarget(null);
      setError("");
      load();
    }
    return () => {
      // Ignore any in-flight response after closing or switching product.
      requestRef.current += 1;
    };
  }, [open, load]);

  const notifyChanged = async (message) => {
    await refreshProducts();
    onChanged?.();
    await load();
    if (message) showToast(message);
  };

  const addBatch = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.purchases.create({
        product: product.id,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        purchaseDate: form.purchaseDate || today(),
        expiryDate: form.expiryDate || null,
        reference: form.reference,
        supplier: form.supplier,
      });
      setForm({ ...EMPTY_BATCH, purchaseDate: today() });
      await notifyChanged("Lot d'achat enregistré");
    } catch (err) {
      setError(err.message || "Impossible d'enregistrer le lot.");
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
      await notifyChanged("Lot mis à jour");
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
      await notifyChanged("Lot supprimé");
    } catch (err) {
      setError(err.message || "Impossible de supprimer le lot.");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Lots d'achat — ${product?.name || ""}`}
    >
      {error ? (
        <div className="form-alert" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      {loading && !data ? (
        <p className="muted-note">Chargement des lots...</p>
      ) : data ? (
        <>
          <div className="batch-summary">
            <div>
              <span>Stock disponible</span>
              <strong>
                {(data.trackedStock || 0) + (data.untrackedStock || 0)}{" "}
                {(data.trackedStock || 0) + (data.untrackedStock || 0) === 1 ? "unité" : "unités"}
              </strong>
            </div>
            <div>
              <span>Prix d'achat moyen</span>
              <strong className="mono">
                {data.trackedStock > 0
                  ? `${formatDA(data.inventoryValue / data.trackedStock)} DA`
                  : "—"}
              </strong>
            </div>
            <div>
              <span>Valeur restante</span>
              <strong className="mono">{formatDA(data.inventoryValue)} DA</strong>
            </div>
            <div>
              <span>Lots</span>
              <strong>{data.batchCount}</strong>
            </div>
          </div>

          <div className="batch-section">
            <h4>
              <PackagePlus size={15} />
              Enregistrer un achat
            </h4>
            <form className="batch-form" onSubmit={addBatch}>
              <div className="field">
                <label htmlFor="batch-qty">Quantité achetée</label>
                <input
                  id="batch-qty"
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
                <label htmlFor="batch-cost">Prix d'achat unitaire (DA)</label>
                <input
                  id="batch-cost"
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
                <label htmlFor="batch-date">Date d'achat</label>
                <input
                  id="batch-date"
                  className="text-input"
                  type="date"
                  required
                  value={form.purchaseDate}
                  onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="batch-expiry">Date de péremption</label>
                <input
                  id="batch-expiry"
                  className="text-input"
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="batch-ref">Référence (facture / bon)</label>
                <input
                  id="batch-ref"
                  className="text-input"
                  value={form.reference}
                  onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                  placeholder="Numéro de facture ou de bon"
                />
              </div>
              <div className="field">
                <label htmlFor="batch-supplier">Fournisseur</label>
                <input
                  id="batch-supplier"
                  className="text-input"
                  value={form.supplier}
                  onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
                  placeholder="Nom du fournisseur"
                />
              </div>
              <div className="batch-form-foot">
                <Button type="submit" variant="primary" disabled={saving}>
                  <PackagePlus size={14} />
                  Ajouter le lot
                </Button>
              </div>
            </form>
          </div>

          <div className="batch-section">
            <h4>Lots d'achat (premier entré, premier sorti)</h4>
            {data.batches.length ? (
              <div className="batch-list">
                {data.batches.map((b) => (
                  <div key={b.id} className={`batch-item ${editingId === b.id ? "editing" : ""}`}>
                    {editingId === b.id ? (
                      <div className="batch-edit-form">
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
                          <label>Prix d'achat unitaire</label>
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
                    ) : (
                      <>
                        <div className="batch-item-main">
                          <div>
                            <strong className="mono">
                              {new Date(b.purchaseDate).toLocaleDateString("fr-FR")}
                            </strong>
                            {b.reference ? <span className="batch-ref">{b.reference}</span> : null}
                          </div>
                          <div className="batch-item-meta mono">
                            {b.quantity} achetés · <b>{b.remainingQuantity} restants</b> ·{" "}
                            {formatDA(b.unitCost)} DA / unité ·{" "}
                            <b>{formatDA(b.remainingValue)} DA</b>
                          </div>
                          {b.supplier || b.expiryDate ? (
                            <div className="batch-item-meta">
                              {b.supplier ? <>Fournisseur : {b.supplier}</> : null}
                              {b.supplier && b.expiryDate ? " · " : ""}
                              {b.expiryDate
                                ? <>Péremption : {new Date(b.expiryDate).toLocaleDateString("fr-FR")}</>
                                : null}
                            </div>
                          ) : null}
                        </div>
                        <div className="batch-actions">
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
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-note">Aucun lot d'achat enregistré pour ce produit.</p>
            )}
          </div>
        </>
      ) : null}

      {deleteTarget ? (
        <div className="form-alert" role="alert">
          <AlertCircle size={15} />
          <span>
            Supprimer le lot du{" "}
            {new Date(deleteTarget.purchaseDate).toLocaleDateString("fr-FR")} (
            {deleteTarget.quantity} unités à {formatDA(deleteTarget.unitCost)} DA) ?
          </span>
          <div className="batch-actions">
            <Button variant="danger" onClick={confirmDelete} disabled={saving}>
              Supprimer
            </Button>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Annuler
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
