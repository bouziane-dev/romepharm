export const formatDA = (v) => `${Number(v || 0).toLocaleString("fr-FR")} DA`;

export const pctText = (delta) => {
  if (delta === null || delta === undefined) return null;
  return `${delta >= 0 ? "+" : ""}${delta}%`;
};

export const trendTone = (delta, invert = false) => {
  if (delta === null || delta === undefined) return "neutral";
  const good = invert ? delta < 0 : delta >= 0;
  if (delta > 0.01 || delta < -0.01) return good ? "up" : "down";
  return "neutral";
};

export const statCardItems = (data) => {
  if (!data) return [];
  const m = data.periods?.month || {};
  return [
    {
      key: "revenue",
      label: "Chiffre d'affaires du mois",
      value: formatDA(m.revenue),
      trend: data.comparisons?.monthRevenueDelta,
      icon: "revenue",
      href: "/admin/statistics?period=month",
    },
    {
      key: "orders",
      label: "Commandes ce mois",
      value: String(m.count),
      trend: data.comparisons?.monthCountDelta,
      icon: "orders",
      href: "/admin/statistics?period=month",
    },
    {
      key: "clients",
      label: "Clients",
      value: String(data.clientCount ?? 0),
      trendDelta: null,
      icon: "clients",
      href: "/admin/statistics?tab=clients",
    },
    {
      key: "avg",
      label: "Panier moyen",
      value: formatDA(data.averageMonthOrder),
      icon: "avg",
      href: "/admin/statistics",
    },
  ];
};
