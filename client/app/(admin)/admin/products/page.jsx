"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RotateCcw,
  Pencil,
  Trash2,
  Layers,
  PackagePlus,
  Wallet,
  TrendingUp,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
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
import api from "@/lib/api";

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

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

const EMPTY_BATCH_FORM = {
  product: "",
  quantity: "",
  unitCost: "",
  sellingPrice: "",
  purchaseDate: today(),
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
    refreshProducts,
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

  const [batches, setBatches] = useState([]);
  const [stats, setStats] = useState(null);
  const [purchasesError, setPurchasesError] = useState("");
  const [batchForm, setBatchForm] = useState(EMPTY_BATCH_FORM);
  const [batchSaving, setBatchSaving] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState(null);
  const [editBatchForm, setEditBatchForm] = useState({});
  const [deleteBatchTarget, setDeleteBatchTarget] = useState(null);
  const [batchSearch, setBatchSearch] = useState("");

  const loadPurchases = useCallback(async () => {
    try {
      const [list, overview] = await Promise.all([
        api.purchases.list(),
        api.stats.overview().catch(() => null),
      ]);
      setBatches(list);
      setStats(overview);
      setPurchasesError("");
    } catch (e) {
      setPurchasesError(e.message || "Impossible de charger les achats.");
    }
  }, []);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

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

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return !q
      ? batches
      : batches.filter((b) =>
          `${b.productName || ""} ${b.reference || ""} ${b.supplier || ""} ${b.note || ""}`
            .toLowerCase()
            .includes(q)
        );
  }, [batches, batchSearch]);

  const financial = stats?.financial || null;
  const inv = financial?.inventory || null;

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
      await loadPurchases();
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
      await loadPurchases();
      setDeleteTarget(null);
      showToast(`${name} supprimé du catalogue`);
    } catch (e) {
      showToast(e.message || "Impossible de supprimer le produit.");
    } finally {
      setSaving(false);
    }
  };

  const selectedBatchProduct = products.find((p) => p.id === batchForm.product);

  const addBatch = async (e) => {
    e.preventDefault();
    setPurchasesError("");
    const hasSellingPrice = String(batchForm.sellingPrice).trim() !== "";
    if (hasSellingPrice && !(Number(batchForm.sellingPrice) > 0)) {
      setPurchasesError("Le prix de vente doit être supérieur à 0.");
      return;
    }
    setBatchSaving(true);
    try {
      await api.purchases.create({
        product: batchForm.product,
        quantity: Number(batchForm.quantity),
        unitCost: Number(batchForm.unitCost),
        sellingPrice: hasSellingPrice ? Number(batchForm.sellingPrice) : undefined,
        purchaseDate: batchForm.purchaseDate || today(),
        expiryDate: batchForm.expiryDate || null,
        reference: batchForm.reference,
        supplier: batchForm.supplier,
      });
      setBatchForm({ ...EMPTY_BATCH_FORM, product: batchForm.product });
      await Promise.all([refreshProducts(), loadPurchases()]);
      showToast(
        hasSellingPrice
          ? "Achat enregistré et prix de vente mis à jour"
          : "Achat enregistré"
      );
    } catch (err) {
      setPurchasesError(err.message || "Impossible d'enregistrer l'achat.");
    } finally {
      setBatchSaving(false);
    }
  };

  const startEditBatch = (b) => {
    setEditingBatchId(b.id);
    setEditBatchForm({
      quantity: String(b.quantity),
      unitCost: String(b.unitCost),
      purchaseDate: toDateInput(b.purchaseDate),
      expiryDate: toDateInput(b.expiryDate),
      reference: b.reference || "",
      supplier: b.supplier || "",
    });
    setPurchasesError("");
  };

  const saveEditBatch = async (id) => {
    setPurchasesError("");
    setBatchSaving(true);
    try {
      await api.purchases.update(id, {
        quantity: Number(editBatchForm.quantity),
        unitCost: Number(editBatchForm.unitCost),
        purchaseDate: editBatchForm.purchaseDate,
        expiryDate: editBatchForm.expiryDate || null,
        reference: editBatchForm.reference,
        supplier: editBatchForm.supplier,
      });
      setEditingBatchId(null);
      await Promise.all([refreshProducts(), loadPurchases()]);
      showToast("Lot mis à jour");
    } catch (err) {
      setPurchasesError(err.message || "Impossible de modifier le lot.");
    } finally {
      setBatchSaving(false);
    }
  };

  const confirmDeleteBatch = async () => {
    if (!deleteBatchTarget) return;
    setPurchasesError("");
    setBatchSaving(true);
    try {
      await api.purchases.remove(deleteBatchTarget.id);
      setDeleteBatchTarget(null);
      await Promise.all([refreshProducts(), loadPurchases()]);
      showToast("Lot supprimé");
    } catch (err) {
      setPurchasesError(err.message || "Impossible de supprimer le lot.");
      setDeleteBatchTarget(null);
    } finally {
      setBatchSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Catalogue & inventaire"
        title="Produits & stocks"
        description="Ajoutez vos produits avec leur lot d'achat, gérez les prix, la disponibilité et suivez vos achats et la valeur du stock."
        action={
          <Button variant="primary" onClick={openCreate}>
            <Plus size={15} />
            Nouveau produit
          </Button>
        }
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

      <div className="section-heading">
        <div>
          <h2>Catalogue produits</h2>
          <p>Prix de vente, disponibilité et lots d'achat de chaque produit.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un produit ou une description..."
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

      <div className="section-heading">
        <div>
          <h2>Achats &amp; lots</h2>
          <p>
            Enregistrez un nouvel achat et gérez les lots selon la méthode du premier entré, premier sorti.
          </p>
        </div>
      </div>

      {purchasesError ? (
        <div className="form-alert" role="alert" style={{ marginBottom: 18 }}>
          <AlertCircle size={15} />
          <span>{purchasesError}</span>
        </div>
      ) : null}

      <section className="surface purchases-form-card" style={{ marginTop: 0 }}>
        <div className="order-card-head">
          <div>
            <h3 className="order-card-title">Nouvel achat</h3>
            <p className="order-card-sub">
              Chaque lot conserve sa quantité restante et son prix d'achat unitaire pour le calcul du coût des ventes.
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
              value={batchForm.product}
              onChange={(e) => setBatchForm((f) => ({ ...f, product: e.target.value }))}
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
              value={batchForm.quantity}
              onChange={(e) => setBatchForm((f) => ({ ...f, quantity: e.target.value }))}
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
              value={batchForm.unitCost}
              onChange={(e) => setBatchForm((f) => ({ ...f, unitCost: e.target.value }))}
              placeholder="Ex : 450"
            />
          </div>
          <div className="field">
            <label htmlFor="pur-selling-price">Prix de vente (DA)</label>
            <input
              id="pur-selling-price"
              className="text-input"
              type="number"
              min={0.01}
              step="0.01"
              value={batchForm.sellingPrice}
              onChange={(e) => setBatchForm((f) => ({ ...f, sellingPrice: e.target.value }))}
              placeholder={
                selectedBatchProduct
                  ? `Actuel : ${formatDA(selectedBatchProduct.price)} DA`
                  : "Laisser vide pour conserver le prix"
              }
            />
            <span style={{ fontSize: 10.5, color: "hsl(var(--muted-foreground))", lineHeight: 1.45 }}>
              {selectedBatchProduct
                ? "Saisissez un nouveau prix pour modifier le prix de vente de ce produit, même s'il existe déjà. Laissez vide pour conserver le prix actuel."
                : "Optionnel : permet de définir un prix de vente différent de celui du catalogue."}
            </span>
          </div>
          <div className="field">
            <label htmlFor="pur-date">Date d'achat</label>
            <input
              id="pur-date"
              className="text-input"
              type="date"
              required
              value={batchForm.purchaseDate}
              onChange={(e) => setBatchForm((f) => ({ ...f, purchaseDate: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="pur-expiry">Date de péremption</label>
            <input
              id="pur-expiry"
              className="text-input"
              type="date"
              value={batchForm.expiryDate}
              onChange={(e) => setBatchForm((f) => ({ ...f, expiryDate: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="pur-ref">Référence (facture / bon)</label>
            <input
              id="pur-ref"
              className="text-input"
              value={batchForm.reference}
              onChange={(e) => setBatchForm((f) => ({ ...f, reference: e.target.value }))}
              placeholder="Numéro de facture ou de bon"
            />
          </div>
          <div className="field">
            <label htmlFor="pur-supplier">Fournisseur</label>
            <input
              id="pur-supplier"
              className="text-input"
              value={batchForm.supplier}
              onChange={(e) => setBatchForm((f) => ({ ...f, supplier: e.target.value }))}
              placeholder="Nom du fournisseur"
            />
          </div>
          <div className="field full form-actions-row">
            <Button type="submit" variant="primary" disabled={batchSaving || !batchForm.product}>
              <PackagePlus size={15} />
              {batchSaving ? "Enregistrement..." : "Enregistrer l'achat"}
            </Button>
          </div>
        </form>
      </section>

      <div className="toolbar" style={{ marginTop: 22 }}>
        <div className="search-wrap">
          <Layers size={16} />
          <input
            className="search-input"
            value={batchSearch}
            onChange={(e) => setBatchSearch(e.target.value)}
            placeholder="Rechercher un produit, un fournisseur ou une référence..."
          />
        </div>
        <button className="button button-secondary" onClick={loadPurchases} disabled={batchSaving}>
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
                {editingBatchId === b.id ? (
                  <td data-label="Modifier" colSpan={10}>
                    <div className="batch-edit-form wide">
                      <div className="field">
                        <label>Quantité</label>
                        <input
                          className="text-input"
                          type="number"
                          min={b.quantity - b.remainingQuantity || 1}
                          value={editBatchForm.quantity}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, quantity: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Prix d'achat</label>
                        <input
                          className="text-input"
                          type="number"
                          min={0}
                          step="0.01"
                          value={editBatchForm.unitCost}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, unitCost: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Date d'achat</label>
                        <input
                          className="text-input"
                          type="date"
                          value={editBatchForm.purchaseDate}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, purchaseDate: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Date de péremption</label>
                        <input
                          className="text-input"
                          type="date"
                          value={editBatchForm.expiryDate}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, expiryDate: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Référence (facture / bon)</label>
                        <input
                          className="text-input"
                          value={editBatchForm.reference}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, reference: e.target.value }))}
                        />
                      </div>
                      <div className="field">
                        <label>Fournisseur</label>
                        <input
                          className="text-input"
                          value={editBatchForm.supplier}
                          onChange={(e) => setEditBatchForm((f) => ({ ...f, supplier: e.target.value }))}
                        />
                      </div>
                      <div className="batch-actions">
                        <Button onClick={() => saveEditBatch(b.id)} disabled={batchSaving}>
                          <Check size={14} />
                          Valider
                        </Button>
                        <Button variant="secondary" onClick={() => setEditingBatchId(null)}>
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
                          onClick={() => startEditBatch(b)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="icon-action danger"
                          title="Supprimer le lot"
                          aria-label="Supprimer le lot"
                          onClick={() => setDeleteBatchTarget(b)}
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
            {!filteredBatches.length ? (
              <tr>
                <td colSpan={10} className="empty-cell">
                  Aucun achat enregistré. Ajoutez un lot ci-dessus pour suivre votre stock.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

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
          <Button variant="danger" onClick={confirmDelete} disabled={saving}>
            <Trash2 size={13} />
            Supprimer
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteBatchTarget)}
        onClose={() => setDeleteBatchTarget(null)}
        title="Supprimer le lot"
      >
        <p style={{ margin: 0, fontSize: 13, color: "hsl(var(--muted-foreground))", lineHeight: 1.6 }}>
          Supprimer le lot de{" "}
          <strong>{deleteBatchTarget?.productName}</strong> du{" "}
          {deleteBatchTarget
            ? new Date(deleteBatchTarget.purchaseDate).toLocaleDateString("fr-FR")
            : ""}{" "}
          ({deleteBatchTarget?.quantity} unités à {formatDA(deleteBatchTarget?.unitCost || 0)} DA) ?
        </p>
        <div className="form-actions-row" style={{ marginTop: 18 }}>
          <Button variant="secondary" onClick={() => setDeleteBatchTarget(null)}>
            Annuler
          </Button>
          <Button variant="danger" onClick={confirmDeleteBatch} disabled={batchSaving}>
            <Trash2 size={14} />
            Supprimer
          </Button>
        </div>
      </Modal>

      <ProductBatchesModal
        product={batchesProduct}
        open={Boolean(batchesProduct)}
        onClose={() => setBatchesProduct(null)}
        onChanged={loadPurchases}
      />
    </>
  );
}
