import { useState } from "react";
import { Minus, Plus, ShoppingCart, Pill, Droplets, Baby, HeartPulse } from "lucide-react";
import { discountedPrice, effectiveDiscount, formatDA } from "@/lib/format";
import { STOCK_CLASS } from "@/lib/data";

const CATEGORY_ICON = {
  Médicaments: Pill,
  "Dermocosmétique": Droplets,
  Bébé: Baby,
  Parapharmacie: HeartPulse,
};

export default function ProductCard({ product, onAdd, index = 0, loading }) {
  const [qty, setQty] = useState(1);
  const out = product.stock === "Rupture";
  const max = product.maxOrder && product.stock === "Stock limité" ? product.maxOrder : null;
  const Icon = CATEGORY_ICON[product.category] || Pill;

  if (loading) {
    return (
      <div className="product-card" aria-hidden="true">
        <div className="skeleton" style={{ height: 94, borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 10, width: "40%", marginTop: 14 }} />
        <div className="skeleton" style={{ height: 18, width: "80%", marginTop: 12 }} />
        <div className="skeleton" style={{ height: 12, width: "55%", marginTop: 8 }} />
        <div className="skeleton" style={{ height: 12, width: "30%", marginTop: 20 }} />
      </div>
    );
  }

  return (
    <article
      className="product-card"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      data-testid={`card-product-${product.id}`}
    >
      <div className={`product-art ${product.art}`}>
        <Icon size={40} strokeWidth={1.6} />
      </div>
      <div className="product-meta">
        <span className="category-tag">{product.category}</span>
        <span className={`stock-tag ${STOCK_CLASS[product.stock] || "stock-out"}`}>
          <i className="stock-dot" />
          {product.stock}
        </span>
      </div>
      <h3 className="product-name">{product.name}</h3>
      <p className="product-sub">{product.detail}</p>
      <div className="product-footer">
        <div className="product-footer-top">
          {effectiveDiscount(product) ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <span className="price">{formatDA(discountedPrice(product))}</span>
              <s style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                {formatDA(product.price)}
              </s>
              <span style={{ fontSize: 9, fontWeight: 800, color: "#256b4f" }}>
                -{effectiveDiscount(product)}%
              </span>
            </div>
          ) : (
            <span className="price">{formatDA(product.price)}</span>
          )}
          <div className="qty-control">
            <button
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={out}
              aria-label="Diminuer la quantité"
            >
              <Minus size={13} />
            </button>
            <span>{qty}</span>
            <button
              onClick={() => setQty((q) => (max ? Math.min(max, q + 1) : q + 1))}
              disabled={out}
              aria-label="Augmenter la quantité"
              title={max ? `Maximum ${max} par commande` : undefined}
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
        <button
          className="add-to-cart-btn"
          onClick={() => { onAdd(product, qty); setQty(1); }}
          disabled={out}
          data-testid={`button-add-${product.id}`}
          aria-label={`Ajouter ${product.name}`}
          title={out ? "Épuisé" : "Ajouter au panier"}
        >
          <ShoppingCart size={15} />
          Ajouter au panier
        </button>
      </div>
    </article>
  );
}
