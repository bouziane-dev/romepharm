const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const Client = require("../models/Client");
const { getInventorySummary } = require("../utils/inventory");

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

const formatDA = (v) => Math.round(Number(v) || 0);

const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const isSameWeek = (a, b) => {
  const da = new Date(a);
  da.setHours(0, 0, 0, 0);
  const db = new Date(b);
  db.setHours(0, 0, 0, 0);
  const dayA = (da.getDay() + 6) % 7;
  const startA = new Date(da);
  startA.setDate(da.getDate() - dayA);
  const dayB = (db.getDay() + 6) % 7;
  const startB = new Date(db);
  startB.setDate(db.getDate() - dayB);
  return startA.getTime() === startB.getTime();
};

const isSameMonth = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

const isSameYear = (a, b) => a.getFullYear() === b.getFullYear();

const orderTotal = (o) => (Number(o.total) || 0) + (Number(o.deliveryPrice) || 0);

// Historical sale amount of an order line: prefer the price actually charged
// at sale time, falling back to catalogue-price + discount for legacy orders.
const lineSelling = (line) => {
  const q = Number(line.quantity) || 0;
  if (line.lineRevenue !== undefined && line.lineRevenue !== null) {
    return Number(line.lineRevenue) || 0;
  }
  return discounted(line) * q;
};

const lineCogs = (line) => Number(line.cogs) || 0;

const financialFor = (orderList) => {
  const valid = orderList.filter((o) => o.status !== "Annulée");
  let revenue = 0;
  let productRevenue = 0;
  let cogs = 0;
  let untrackedUnits = 0;
  let untrackedCostLines = 0;
  for (const o of valid) {
    revenue += orderTotal(o);
    for (const line of o.lines || []) {
      productRevenue += lineSelling(line);
      cogs += lineCogs(line);
      untrackedUnits += Number(line.untrackedQuantity) || 0;
      if (line.cogs === undefined || line.cogs === null) untrackedCostLines += 1;
    }
  }
  const grossProfit = revenue - cogs;
  return {
    revenue: formatDA(revenue),
    productRevenue: formatDA(productRevenue),
    deliveryRevenue: formatDA(revenue - productRevenue),
    cogs: formatDA(cogs),
    grossProfit: formatDA(grossProfit),
    marginPct: revenue ? Math.round((grossProfit / revenue) * 1000) / 10 : 0,
    untrackedUnits: Math.round(untrackedUnits),
    untrackedCostLines,
    orderCount: valid.length,
  };
};

const pct = (cur, prev) => {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
};

exports.getOverview = async (req, res, next) => {
  try {
    const [orders, products, users, clients, inventory] = await Promise.all([
      Order.find({}).lean(),
      Product.find({}).lean(),
      User.find({}).lean(),
      Client.find({}).lean(),
      getInventorySummary(),
    ]);

    const now = new Date();
    const today = startOfDay(now);

    // ---- Period boundaries & collections ---------------------------------
    const dayOrders = orders.filter((o) => {
      const c = new Date(o.createdAt);
      return isSameDay(c, now);
    });
    const weekOrders = orders.filter((o) => isSameWeek(new Date(o.createdAt), now));
    const monthOrders = orders.filter((o) => isSameMonth(new Date(o.createdAt), now));
    const yearOrders = orders.filter((o) => isSameYear(new Date(o.createdAt), now));

    const validOrders = orders.filter((o) => o.status !== "Annulée");
    const monthValid = monthOrders.filter((o) => o.status !== "Annulée");

    // ---- Selected-period default = this month -----------------------------
    const periodOrders = monthValid;

    // ---- Revenue / order volume -------------------------------------------
    const revenueTotal = validOrders.reduce((s, o) => s + orderTotal(o), 0);
    const revenueMonth = monthValid.reduce((s, o) => s + orderTotal(o), 0);
    const revenueWeek = weekOrders
      .filter((o) => o.status !== "Annulée")
      .reduce((s, o) => s + orderTotal(o), 0);
    const revenueDay = dayOrders
      .filter((o) => o.status !== "Annulée")
      .reduce((s, o) => s + orderTotal(o), 0);

    const countTotal = validOrders.length;
    const countMonth = monthValid.length;
    const countWeek = weekOrders.filter((o) => o.status !== "Annulée").length;
    const countDay = dayOrders.filter((o) => o.status !== "Annulée").length;

    // ---- Comparisons vs previous periods -----------------------------------
    const prevWeekStart = daysAgo(7);
    const prevWeekOrders = orders.filter(
      (o) =>
        o.createdAt >= prevWeekStart &&
        o.createdAt < today &&
        isSameWeek(new Date(o.createdAt), new Date(now.getTime() - 7 * 86400000))
    );
    const prevWeekRevenue = prevWeekOrders
      .filter((o) => o.status !== "Annulée")
      .reduce((s, o) => s + orderTotal(o), 0);

    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevMonthOrdersList = orders.filter(
      (o) => o.createdAt >= prevMonthStart && o.createdAt < prevMonthEnd
    );
    const prevMonthRevenue = prevMonthOrdersList
      .filter((o) => o.status !== "Annulée")
      .reduce((s, o) => s + orderTotal(o), 0);
    const prevMonthCount = prevMonthOrdersList.filter((o) => o.status !== "Annulée").length;

    // ---- Status breakdown ---------------------------------------------------
    const statusBreakdown = [
      { status: "En attente", count: 0, revenue: 0 },
      { status: "Confirmée", count: 0, revenue: 0 },
      { status: "Livrée", count: 0, revenue: 0 },
      { status: "Terminée", count: 0, revenue: 0 },
      { status: "Archivée", count: 0, revenue: 0 },
      { status: "Annulée", count: 0, revenue: 0 },
    ].map((row) => {
      const list = orders.filter((o) => o.status === row.status);
      row.count = list.length;
      row.revenue = list.reduce((s, o) => s + orderTotal(o), 0);
      return row;
    });

    // ---- Per-client spending (grouped by order.clientId -> User) --------------
    const spendingByUser = new Map();
    for (const o of orders) {
      if (o.status === "Annulée" || !o.clientId) continue;
      const key = o.clientId.toString();
      if (!spendingByUser.has(key)) {
        spendingByUser.set(key, {
          userId: key,
          name: "",
          total: 0,
          thisWeek: 0,
          thisMonth: 0,
          thisYear: 0,
          orderCount: 0,
        });
      }
      const entry = spendingByUser.get(key);
      const amt = orderTotal(o);
      const c = new Date(o.createdAt);
      entry.total += amt;
      if (isSameWeek(c, now)) entry.thisWeek += amt;
      if (isSameMonth(c, now)) entry.thisMonth += amt;
      if (isSameYear(c, now)) entry.thisYear += amt;
      entry.orderCount += 1;
    }
    for (const entry of spendingByUser.values()) {
      const u = users.find((x) => x._id.toString() === entry.userId);
      entry.name = u ? u.name : "Client";
    }
    const clientSpending = [...spendingByUser.values()]
      .map((e) => ({
        userId: e.userId,
        name: e.name,
        total: formatDA(e.total),
        thisWeek: formatDA(e.thisWeek),
        thisMonth: formatDA(e.thisMonth),
        thisYear: formatDA(e.thisYear),
        orderCount: e.orderCount,
      }))
      .sort((a, b) => b.total - a.total);

    // ---- Top clients (by recorded orders via clientId) -----------------------
    const topClients = clientSpending.slice(0, 5).map((c, i) => ({
      rank: i + 1,
      ...c,
    }));

    // ---- Top products & categories -------------------------------------------
    const productMap = new Map();
    let totalUnits = 0;
    for (const o of periodOrders) {
      for (const line of o.lines || []) {
        const q = Number(line.quantity) || 0;
        totalUnits += q;
        const key = line.id || line.name;
        const existing = productMap.get(key);
        if (existing) {
          existing.units += q;
          existing.revenue += lineSelling(line);
          existing.cogs += lineCogs(line);
          existing.orders += 1;
        } else {
          productMap.set(key, {
            id: line.id,
            name: line.name,
            category: line.category,
            units: q,
            revenue: lineSelling(line),
            cogs: lineCogs(line),
            orders: 1,
          });
        }
      }
    }
    const topProducts = [...productMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((p, i) => ({
        rank: i + 1,
        ...p,
        revenue: formatDA(p.revenue),
        cogs: formatDA(p.cogs),
        profit: formatDA(p.revenue - p.cogs),
        marginPct: p.revenue ? Math.round(((p.revenue - p.cogs) / p.revenue) * 1000) / 10 : 0,
      }));

    const categoryMap = new Map();
    for (const o of periodOrders) {
      for (const line of o.lines || []) {
        const q = Number(line.quantity) || 0;
        const cat = line.category || "Autre";
        const existing = categoryMap.get(cat);
        if (existing) {
          existing.units += q;
          existing.revenue += lineSelling(line);
          existing.cogs += lineCogs(line);
          existing.orders += 1;
        } else {
          categoryMap.set(cat, {
            category: cat,
            units: q,
            revenue: lineSelling(line),
            cogs: lineCogs(line),
            orders: 1,
          });
        }
      }
    }
    const topCategories = [...categoryMap.values()].sort((a, b) => b.revenue - a.revenue);

    // ---- Daily order volume for chart (last 7 days) ---------------------------
    const weekChart = [];
    for (let i = 6; i >= 0; i--) {
      const day = daysAgo(i);
      const list = orders.filter(
        (o) => o.status !== "Annulée" && isSameDay(new Date(o.createdAt), day)
      );
      const rev = list.reduce((s, o) => s + orderTotal(o), 0);
      const dayLabel = day.toLocaleDateString("fr-FR", { weekday: "short" });
      weekChart.push({
        day: dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1),
        value: list.length,
        revenue: formatDA(rev),
      });
    }

    // ---- Smart insights ---------------------------------------------------------
    const insights = [];

    const addInsight = (type, label, detail, tone) => {
      insights.push({ type, label, detail, tone: tone || "neutral" });
    };

    if (prevMonthRevenue > 0) {
      const delta = pct(revenueMonth, prevMonthRevenue);
      if (delta !== null) {
        if (delta >= 20) addInsight("up", "Forte croissance du chiffre d'affaires", `Le CA du mois est en hausse de +${delta}% par rapport au mois précédent (${formatDA(prevMonthRevenue)} DA).`, "up");
        else if (delta <= -20) addInsight("down", "Baisse marquée du chiffre d'affaires", `Le CA du mois a chuté de ${delta}% par rapport au mois précédent.`, "down");
        else addInsight("neutral", "Évolution stable du chiffre d'affaires", `Le CA du mois est en variation de ${delta}% vs le mois précédent.`, "neutral");
      }
    }

    if (prevMonthCount > 0) {
      const delta = pct(countMonth, prevMonthCount);
      if (delta !== null) {
        addInsight(
          delta >= 0 ? "up" : "down",
          delta >= 0 ? "Hausse du volume de commandes" : "Baisse du volume de commandes",
          `Le nombre de commandes du mois est de ${countMonth} (${delta >= 0 ? "+" : ""}${delta}% vs mois précédent).`,
          delta >= 0 ? "up" : "down"
        );
      }
    }

    if (topClients.length) {
      const best = topClients[0];
      addInsight("best-client", "Top client", `${best.name} mène avec ${formatDA(best.total)} DA de commandes au total (${best.orderCount} commandes).`, "up");
    }
    if (topProducts.length) {
      const best = topProducts[0];
      addInsight("best-product", "Produit le plus vendu", `${best.name} génère ${formatDA(best.revenue)} DA ce mois (${best.units} unités).`, "up");
    }
    if (topCategories.length) {
      const best = topCategories[0];
      addInsight("best-category", "Catégorie en tête", `${best.category} domine ce mois avec ${formatDA(best.revenue)} DA.`, "up");
    }

    const pending = statusBreakdown.find((s) => s.status === "En attente")?.count || 0;
    if (pending > 0) {
      addInsight("attention", `${pending} commande${pending > 1 ? "s" : ""} en attente`, "Des commandes attendent une confirmation de votre part (frais de livraison à définir).", "warn");
    }

    if (weekChart.length >= 2) {
      const last = weekChart[weekChart.length - 1];
      const prev = weekChart[weekChart.length - 2];
      if (prev.value > 0 || last.value > 0) {
        const delta = prev.value ? Math.round(((last.value - prev.value) / prev.value) * 100) : null;
        if (delta !== null && Math.abs(delta) >= 30) {
          addInsight(
            delta >= 0 ? "up" : "down",
            `Pic d'activité ${delta >= 0 ? "en hausse" : "en baisse"}`,
            `Le volume de commandes ${delta >= 0 ? "a augmenté" : "a diminué"} de ${Math.abs(delta)}% par rapport à la veille (${last.value} commandes aujourd'hui).`,
            delta >= 0 ? "up" : "down"
          );
        }
      }
    }

    if (topClients.length >= 2) {
      const first = topClients[0];
      const second = topClients[1];
      if (second.total > 0) {
        const ratio = Math.round((first.total / second.total) * 10) / 10;
        if (ratio >= 2) {
          addInsight("concentration", "Concentration du portefeuille", `${first.name} dépense ${ratio}x plus que le 2e client (${second.name}). Diversifiez vos canaux.`, "warn");
        }
      }
    }

    const revenueShare = statusBreakdown
      .filter((s) => s.status !== "Annulée")
      .reduce((m, s) => ({ ...m, [s.status]: countTotal ? Math.round((s.count / countTotal) * 1000) / 10 : 0 }), {});

    // ---- Profitability by product (all non-cancelled orders) ----------------
    const marginMap = new Map();
    for (const o of validOrders) {
      for (const line of o.lines || []) {
        const key = line.id || line.name;
        const entry = marginMap.get(key) || {
          id: line.id,
          name: line.name,
          units: 0,
          revenue: 0,
          cogs: 0,
        };
        entry.units += Number(line.quantity) || 0;
        entry.revenue += lineSelling(line);
        entry.cogs += lineCogs(line);
        marginMap.set(key, entry);
      }
    }
    const productMargins = [...marginMap.values()]
      .map((p) => ({
        ...p,
        revenue: formatDA(p.revenue),
        cogs: formatDA(p.cogs),
        profit: formatDA(p.revenue - p.cogs),
        marginPct: p.revenue ? Math.round(((p.revenue - p.cogs) / p.revenue) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    const financial = {
      all: financialFor(orders),
      day: financialFor(dayOrders),
      week: financialFor(weekOrders),
      month: financialFor(monthOrders),
      year: financialFor(yearOrders),
      inventory: {
        value: inventory.inventoryValue,
        trackedUnits: inventory.trackedUnits,
        untrackedStockUnits: inventory.untrackedStockUnits,
        purchaseSpend: inventory.purchaseSpend,
        batchCount: inventory.batchCount,
        productCount: products.length,
      },
      productMargins,
    };

    if (inventory.untrackedStockUnits > 0 || financial.all.untrackedUnits > 0) {
      addInsight(
        "attention",
        "Stock ou ventes sans historique de coût",
        `${inventory.untrackedStockUnits} unité(s) en stock et ${financial.all.untrackedUnits} unité(s) vendue(s) n'ont pas de prix d'achat enregistré. Ajoutez des lots d'achat pour fiabiliser la marge.`,
        "warn"
      );
    }

    res.json({
      financial,
      periods: {
        day: { revenue: formatDA(revenueDay), count: countDay },
        week: { revenue: formatDA(revenueWeek), count: countWeek },
        month: { revenue: formatDA(revenueMonth), count: countMonth },
        year: { revenue: formatDA(revenueYear(validOrders)), count: yearOrders.filter((o) => o.status !== "Annulée").length },
        total: { revenue: formatDA(revenueTotal), count: countTotal },
      },
      comparisons: {
        monthRevenueDelta: prevMonthRevenue ? pct(revenueMonth, prevMonthRevenue) : null,
        monthCountDelta: prevMonthCount ? pct(countMonth, prevMonthCount) : null,
        weekRevenueDelta: prevWeekRevenue ? pct(revenueWeek, prevWeekRevenue) : null,
        prevMonthRevenue: formatDA(prevMonthRevenue),
        prevWeekRevenue: formatDA(prevWeekRevenue),
      },
      statusBreakdown,
      statusShare: revenueShare,
      clientSpending,
      topClients,
      topProducts,
      topCategories,
      monthRevenue: formatDA(revenueMonth),
      monthCount: countMonth,
      totalUnits,
      weekChart,
      averageOrder: countTotal ? formatDA(revenueTotal / countTotal) : 0,
      averageMonthOrder: countMonth ? formatDA(revenueMonth / countMonth) : 0,
      insights,
      productCount: products.length,
      clientCount: clients.length,
      userCount: users.length,
    });
  } catch (error) {
    next(error);
  }
};

const discounted = (line) => {
  const base = Number(line.price) || 0;
  const disc = Number(line.discount) || 0;
  return disc > 0 ? Math.round(base - (base * disc) / 100) : base;
};

const revenueYear = (validOrders) => {
  const now = new Date();
  return validOrders
    .filter((o) => isSameYear(new Date(o.createdAt), now))
    .reduce((s, o) => s + orderTotal(o), 0);
};
