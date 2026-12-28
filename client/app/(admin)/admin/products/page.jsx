"use client";

import { useMemo, useState } from "react";
import { Search, Plus, RotateCcw, Pencil, Trash2, Layers } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import ProductBatchesModal from "@/components/products/ProductBatchesModal";
import { StockBadge } from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { discountedPrice, formatDA } from "@/lib/format";
import {
  CATEGORIES,
  AVAILABILITY,
  CATEGORY_CODES,
  PRODUCT_STOCKS,
} from "@/lib/data";
import { useStore } from "@/components/store";

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  name: "",
  detail: "",
  category: CATEGORIES[1],
  price: "",
  stock: "Disponible",
  discount: "",
  maxOrder: "",
  quantity: "",
  unitCost: "",
  expiryDate: "",
  reference: "",
  supplier: "",
};

export default function AdminProducts() {
  const {
    products,
    updateMaxOrder,
    addProduct,
    updateProduct,
    removeProduct,
    showToast,
  } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [availability, setAvailability] = useState(AVAILABILITY[0]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [batchesProduct, setBatchesProduct] = useState(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q || `${p.name} ${p.detail}`.toLowerCase().includes(q);
      const matchesCategory =
        category === CATEGORIES[0] || p.category === category;
      const matchesAvailability =
        availability === AVAILABILITY[0] || p.stock === availability;
      return matchesQuery && matchesCategory && matchesAvailability;
    });
  }, [products, query, category, availability]);

  const reset = () => {
    setQuery("");
    setCategory(CATEGORIES[0]);
    setAvailability(AVAILABILITY[0]);
  };

  const update = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setForm({
      ...EMPTY_FORM,
      name: p.name,
      detail: p.detail,
      category: p.category,
      price: String(p.price),
      stock: p.stock,
      discount: p.discount ? String(p.discount) : "",
      maxOrder: p.maxOrder ? String(p.maxOrder) : "",
    });
    setEditingId(p.id);
    setFormError("");
    setModalOpen(true);
  };

  const canSave = (() => {
    if (saving) return false;
    if (!form.name.trim() || !form.detail.trim() || !(Number(form.price) > 0)) {
      return false;
    }
    if (!editingId) {
      const qty = Number(form.quantity);
      if (!String(form.quantity).trim() || !Number.isInteger(qty) || qty < 1) {
        return false;
      }
      const costRaw = String(form.unitCost).trim();
      const cost = Number(costRaw);
      if (costRaw === "" || !Number.isFinite(cost) || cost < 0) return false;
    }
    return true;
  })();

  const save = async () => {
    if (!canSave) return;
    setFormError("");
    setSaving(true);
    const discountPct = Math.min(
      100,
      Math.max(0, Number.parseInt(form.discount, 10) || 0)
    );
    const payload = {
      name: form.name.trim(),
      detail: form.detail.trim(),
      category: form.category,
      price: Number(form.price),
      stock: form.stock,
      discount: discountPct,
      maxOrder:
        form.stock === "Stock limité"
          ? Math.max(1, Number.parseInt(form.maxOrder, 10) || 1)
          : undefined,
    };
    try {
      if (editingId) {
        await updateProduct(editingId, payload);
        showToast(`${payload.name} mis à jour`);
      } else {
        await addProduct({
          ...payload,
          batch: {
            quantity: Number(form.quantity),
            unitCost: Number(form.unitCost),
            purchaseDate: today(),
            expiryDate: form.expiryDate || null,
            reference: form.reference.trim(),
            supplier: form.supplier.trim(),
          },
        });
        showToast(`${payload.name} et son lot d'achat ajoutés au catalogue`);
      }
      setModalOpen(false);
    } catch (e) {
      setFormError(e.message || "Impossible d'enregistrer le produit.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || saving) return;
    const name = deleteTarget.name;
    setSaving(true);
    try {
      await removeProduct(deleteTarget.id);
      setDeleteTarget(null);
      showToast(`${name} supprimé du catalogue`);
    } catch (e) {
      showToast(e.message || "Impossible de supprimer le produit.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Catalogue fournisseur"
        title="Produits"
        description="Ajoutez vos produits avec leur lot d'achat, gérez les prix et la disponibilité du catalogue Romepharm."
        action={
          <Button variant="primary" onClick={openCreate}>
            <Plus size={15} />
            Nouveau produit
          </Button>
        }
      />

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un produit, un code..."
          />
        </div>
        <select
          className="select-control"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          className="select-control"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
        >
          {AVAILABILITY.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button className="button button-secondary" onClick={reset}>
          <RotateCcw size={15} />
          Réinitialiser
        </button>
      </div>

      <div className="surface table-surface">
        <table className="data-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Catégorie</th>
              <th>Prix de vente</th>
              <th>Disponibilité</th>
              <th>Quantité max / client</th>
              <th>Stock &amp; lots</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const cat = CATEGORY_CODES[p.category];
              return (
                <tr key={p.id}>
                  <td data-label="Produit">
                    <strong>{p.name}</strong>
                  </td>
                  <td data-label="Catégorie">
                    <span
                      className={`cat-code ${cat ? cat.cls : ""}`}
                      title={p.category}
                    >
                      {cat ? cat.code : p.category}
                    </span>
                  </td>
                  <td data-label="Prix de vente">
                    <strong className="mono" style={{ color: "#b45309", fontSize: 12 }}>
                      {p.discount ? (
                        <>
                          {formatDA(discountedPrice(p))}{" "}
                          <s style={{ fontSize: 10, fontWeight: 400, color: "hsl(var(--muted-foreground))" }}>
                            {formatDA(p.price)}
                          </s>
                        </>
                      ) : (
                        formatDA(p.price)
                      )}
                    </strong>
                    {p.discount ? (
                      <span
                        className="mono"
                        style={{ display: "block", fontSize: 9, fontWeight: 700, color: "#256b4f", marginTop: 2 }}
                      >
                        Remise -{p.discount}%
                      </span>
                    ) : null}
                  </td>
                  <td data-label="Disponibilité">
                    <StockBadge stock={p.stock} />
                  </td>
                  <td data-label="Quantité max / client">
                    {p.stock === "Stock limité" ? (
                      <input
                        type="number"
                        className="text-input"
                        style={{ width: 76, height: 34 }}
                        min={1}
                        value={p.maxOrder}
                        title="Quantité maximale commandable par client pour ce produit"
                        onChange={(e) => updateMaxOrder(p.id, e.target.value)}
                      />
                    ) : (
                      <span style={{ color: "hsl(var(--muted-foreground))" }}>
                        —
                      </span>
                    )}
                  </td>
                  <td data-label="Stock & lots">
                    <button
                      type="button"
                      className="stock-lot-trigger"
                      onClick={() => setBatchesProduct(p)}
                      title="Voir les lots d'achat et enregistrer un achat"
                    >
                      <Layers size={13} />
                      <span>
                        {(p.trackedStock || 0) + (p.untrackedStock || 0)}{" "}
                        {(p.trackedStock || 0) + (p.untrackedStock || 0) === 1 ? "unité" : "unités"}{" "}
                        · {p.batchCount || 0} lot{(p.batchCount || 0) === 1 ? "" : "s"}
                      </span>
                      <strong className="mono">{formatDA(p.inventoryValue || 0)} DA</strong>
                    </button>
                  </td>
                  <td data-label="Action" style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <Button
                        variant="secondary"
                        onClick={() => openEdit(p)}
                        style={{ display: "inline-flex" }}
                      >
                        Modifier
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => setDeleteTarget(p)}
                        style={{ display: "inline-flex" }}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Modifier le produit" : "Nouveau produit"}
      >
        {formError ? (
          <div className="form-alert" role="alert" style={{ marginBottom: 14 }}>
            <span>{formError}</span>
          </div>
        ) : null}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="pr-name">Produit</label>
            <input
              id="pr-name"
              className="text-input"
              value={form.name}
              onChange={update("name")}
              placeholder="Ex : Doliprane 1000 mg"
            />
          </div>
          <div className="field full">
            <label htmlFor="pr-detail">Description</label>
            <input
              id="pr-detail"
              className="text-input"
              value={form.detail}
              onChange={update("detail")}
              placeholder="Ex : Boîte de 8 comprimés"
            />
          </div>
          {!editingId ? (
            <div className="field">
              <label htmlFor="pr-qty">Quantité</label>
              <input
                id="pr-qty"
                className="text-input"
                type="number"
                min={1}
                step={1}
                value={form.quantity}
                onChange={update("quantity")}
                placeholder="Ex : 20"
              />
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="pr-category">Catégorie</label>
            <select
              id="pr-category"
              className="select-control"
              value={form.category}
              onChange={update("category")}
            >
              {CATEGORIES.slice(1).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pr-price">Prix de vente (DA)</label>
            <input
              id="pr-price"
              className="text-input"
              type="number"
              min={1}
              value={form.price}
              onChange={update("price")}
            />
          </div>
          <div className="field">
            <label htmlFor="pr-stock">Disponibilité</label>
            <select
              id="pr-stock"
              className="select-control"
              value={form.stock}
              onChange={update("stock")}
            >
              {PRODUCT_STOCKS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {!editingId ? (
            <div className="field">
              <label htmlFor="pr-cost">Prix d'achat (DA)</label>
              <input
                id="pr-cost"
                className="text-input"
                type="number"
                min={0}
                step="0.01"
                value={form.unitCost}
                onChange={update("unitCost")}
                placeholder="Ex : 450"
              />
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="pr-discount">Remise (%)</label>
            <input
              id="pr-discount"
              className="text-input"
              type="number"
              min={0}
              max={100}
              value={form.discount}
              onChange={update("discount")}
              placeholder="0"
            />
          </div>
          {!editingId ? (
            <div className="field">
              <label htmlFor="pr-expiry">Date de péremption</label>
              <input
                id="pr-expiry"
                className="text-input"
                type="date"
                value={form.expiryDate}
                onChange={update("expiryDate")}
              />
            </div>
          ) : null}
          {!editingId ? (
            <div className="field">
              <label htmlFor="pr-reference">Référence (facture / bon)</label>
              <input
                id="pr-reference"
                className="text-input"
                value={form.reference}
                onChange={update("reference")}
                placeholder="Ex : FAC-2026-14"
              />
            </div>
          ) : null}
          {!editingId ? (
            <div className="field full">
              <label htmlFor="pr-supplier">Fournisseur</label>
              <input
                id="pr-supplier"
                className="text-input"
                value={form.supplier}
                onChange={update("supplier")}
                placeholder="Nom du fournisseur"
              />
            </div>
          ) : null}
          {form.stock === "Stock limité" && (
            <div className="field full">
              <label htmlFor="pr-max">Quantité maximale par client</label>
              <input
                id="pr-max"
                className="text-input"
                type="number"
                min={1}
                value={form.maxOrder}
                onChange={update("maxOrder")}
              />
            </div>
          )}
        </div>
        {!editingId ? (
          <p className="muted-note" style={{ marginTop: 12 }}>
            Le produit et son premier lot d'achat sont enregistrés ensemble.
          </p>
        ) : null}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" disabled={!canSave}>
            {saving ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Supprimer le produit"
      >
        <p style={{ margin: 0, color: "hsl(var(--muted-foreground))", fontSize: 13, lineHeight: 1.6 }}>
          Voulez-vous vraiment supprimer{" "}
          <strong style={{ color: "hsl(var(--foreground))" }}>
            {deleteTarget?.name}
          </strong>{" "}
          du catalogue ? Cette action est irréversible.
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Annuler
          </Button>
          <Button variant="danger" onClick={confirmDelete}>
            <Trash2 size={13} />
            Supprimer
          </Button>
        </div>
      </Modal>

      <ProductBatchesModal
        product={batchesProduct}
        open={Boolean(batchesProduct)}
        onClose={() => setBatchesProduct(null)}
      />
    </>
  );
}
