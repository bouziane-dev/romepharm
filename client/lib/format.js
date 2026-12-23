export const formatDA = (value) =>
  `${Number(value || 0).toLocaleString("fr-FR")} DA`;

export const formatQuantity = (value) =>
  `${Number(value || 0).toLocaleString("fr-FR")}`;

// Per-client override takes precedence over the catalogue discount, including
// an explicit 0 % override (no discount for that client).
export const effectiveDiscount = (item) => {
  if (!item) return 0;
  const value =
    item.effectiveDiscount !== undefined && item.effectiveDiscount !== null
      ? item.effectiveDiscount
      : item.discount;
  return Number(value) || 0;
};

export const discountedPrice = (item) => {
  const base = Number(item && item.price) || 0;
  const pct = effectiveDiscount(item);
  return pct > 0 && pct < 100 ? Math.round(base - (base * pct) / 100) : base;
};

export const nowLabel = () => {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hour = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} à ${hour}:${min}`;
};

export const formatShortDate = (input) => {
  if (!input) return "";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};
