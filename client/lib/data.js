export const CATEGORIES = [
  "Toutes les catégories",
  "Médicaments",
  "Dermocosmétique",
  "Bébé",
  "Parapharmacie",
];

export const AVAILABILITY = [
  "Tous les stocks",
  "Disponibles",
  "Stock limité",
  "En arrivée",
  "Rupture",
];

export const SORTS = ["Pertinence", "Alphabétique", "Prix croissant", "Prix décroissant"];

export const PRODUCT_STOCKS = ["Disponible", "Stock limité", "En arrivée", "Rupture"];

export const STOCK_CLASS = {
  Disponible: "stock-ok",
  "Stock limité": "stock-low",
  Rupture: "stock-out",
  "En arrivée": "stock-arrival",
};

export const CATEGORY_CODES = {
  Médicaments: { code: "MDT", cls: "mdt" },
  Dermocosmétique: { code: "DCM", cls: "dcm" },
  Bébé: { code: "BB", cls: "bb" },
  Parapharmacie: { code: "PPA", cls: "ppa" },
};

export const CATEGORY_ART = {
  Médicaments: "art-blue",
  "Dermocosmétique": "art-mint",
  Bébé: "art-lilac",
  Parapharmacie: "art-coral",
};

