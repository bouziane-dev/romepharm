import { useState } from "react";
import { Minus, Plus, ShoppingCart } from "lucide-react";
import { discountedPrice, effectiveDiscount, formatDA } from "@/lib/format";
import { STOCK_CLASS } from "@/lib/data";

export default function ProductTable({ products, onAdd }) {
  return (
    <div className="surface table-surface">
      <table className="data-table">
        <thead>
          <tr>
            <th>Produit</th>
            <th>Prix</th>
            <th>Disponibilité</th>
            <th style={{ textAlign: "right" }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <ProductRow key={p.id} product={p} onAdd={onAdd} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProductRow({ product, onAdd }) {
  const [qty, setQty] = useState(1);
  const out = product.stock === "Rupture";
  const max = product.maxOrder && product.stock === "Stock limité" ? product.maxOrder : null;

  return (
    <tr>
      <td data-label="Produit">
        <strong>{product.name}</strong>
      </td>
      <td data-label="Prix">
        <strong className="mono" style={{ color: "#b45309" }}>
          {effectiveDiscount(product) ? (
            <>
              {formatDA(discountedPrice(product))}{" "}
              <s style={{ fontSize: 10, fontWeight: 400, color: "hsl(var(--muted-foreground))" }}>
                {formatDA(product.price)}
              </s>
            </>
          ) : (
            formatDA(product.price)
          )}
        </strong>
      </td>
      <td data-label="Disponibilité">
        <span className={`stock-tag ${STOCK_CLASS[product.stock] || "stock-out"}`}>
          <i className="stock-dot" />
          {product.stock}
        </span>
      </td>
      <td data-label="Action" style={{ textAlign: "right" }}>
        <div className="product-add-row" style={{ justifyContent: "flex-end" }}>
          <div className="qty-control">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={out}>
              <Minus size={13} />
            </button>
            <span>{qty}</span>
            <button onClick={() => setQty((q) => (max ? Math.min(max, q + 1) : q + 1))} disabled={out} title={max ? `Maximum ${max} par commande` : undefined}>
              <Plus size={13} />
            </button>
          </div>
          <button
            className="add-to-cart-btn-inline"
            onClick={() => { onAdd(product, qty); setQty(1); }}
            disabled={out}
          >
            <ShoppingCart size={13} />
            Ajouter
          </button>
        </div>
      </td>
    </tr>
  );
}
