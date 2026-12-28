const mongoose = require("mongoose");
const Product = require("../models/Product");
const PurchaseBatch = require("../models/PurchaseBatch");

const roundDA = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Batches in FIFO order: oldest purchase date first, then creation order.
const fifoBatches = async (productId) =>
  PurchaseBatch.find({ product: productId, remainingQuantity: { $gt: 0 } })
    .sort({ purchaseDate: 1, createdAt: 1, _id: 1 })
    .lean();

// Atomically consumes up to `wanted` units of legacy stock (which has no cost
// history). Returns how many units were actually consumed.
const consumeUntracked = async (productId, wanted) => {
  if (wanted <= 0) return 0;
  const before = await Product.findOneAndUpdate(
    { _id: productId },
    [
      {
        $set: {
          untrackedStock: {
            $max: [
              0,
              {
                $subtract: [
                  { $ifNull: ["$untrackedStock", 0] },
                  wanted,
                ],
              },
            ],
          },
        },
      },
    ],
    { new: false }
  )
    .select("untrackedStock")
    .lean();
  if (!before) return 0;
  const available = Math.max(0, Math.floor(Number(before.untrackedStock) || 0));
  return Math.min(available, wanted);
};

// Atomically consumes up to `wanted` units from one batch, never going below 0.
// Returns the quantity actually consumed so concurrent orders cannot oversell.
const consumeBatch = async (batchId, wanted) => {
  if (wanted <= 0) return 0;
  const before = await PurchaseBatch.findOneAndUpdate(
    { _id: batchId, remainingQuantity: { $gt: 0 } },
    [
      {
        $set: {
          remainingQuantity: {
            $max: [
              0,
              {
                $subtract: [
                  { $ifNull: ["$remainingQuantity", 0] },
                  wanted,
                ],
              },
            ],
          },
        },
      },
    ],
    { new: false }
  )
    .select("remainingQuantity")
    .lean();
  if (!before) return 0;
  const available = Math.max(0, Math.floor(Number(before.remainingQuantity) || 0));
  return Math.min(available, wanted);
};

// Consumes `quantity` units following FIFO, starting with legacy stock that has
// no cost history (older than any recorded batch). Returns the allocations to
// store on the order line so every sale can be traced back to its purchase.
// Uses atomic updates so concurrent orders cannot oversell a batch, and rolls
// back any partial consumption if a database error interrupts the allocation.
const allocateFifo = async (productId, quantity) => {
  let needed = Math.max(0, Math.floor(Number(quantity) || 0));
  const allocations = [];
  let legacyConsumed = 0;

  const restoreConsumed = async () => {
    if (legacyConsumed > 0) {
      try {
        await Product.updateOne(
          { _id: productId },
          { $inc: { untrackedStock: legacyConsumed } }
        );
      } catch {}
    }
    if (allocations.length > 0) {
      try {
        await restoreFifo({
          id: productId,
          legacyConsumed: 0,
          costAllocations: allocations,
        });
      } catch {}
    }
  };

  try {
    if (needed > 0) {
      legacyConsumed = await consumeUntracked(productId, needed);
      needed -= legacyConsumed;
    }

    if (needed > 0) {
      const batches = await fifoBatches(productId);
      for (const batch of batches) {
        if (needed <= 0) break;
        const taken = await consumeBatch(batch._id, needed);
        if (taken <= 0) continue;

        const unitCost = Number(batch.unitCost) || 0;
        allocations.push({
          batchId: batch._id,
          quantity: taken,
          unitCost: roundDA(unitCost),
          cost: roundDA(unitCost * taken),
        });
        needed -= taken;
      }
    }
  } catch (error) {
    await restoreConsumed();
    throw error;
  }

  const cogs = roundDA(allocations.reduce((sum, a) => sum + a.cost, 0));
  return {
    allocations,
    // Units actually deducted from the legacy (untracked) stock — these are
    // restored if the order is cancelled.
    legacyConsumed,
    // All units sold without a recorded purchase cost (legacy stock + any
    // shortage on untracked products), for transparent margin reporting.
    untrackedQuantity: legacyConsumed + needed,
    cogs,
    unfilled: needed,
  };
};

// Puts reserved units back when an order is cancelled or deleted. Batch restore
// is capped atomically at the original lot quantity so concurrent restores can
// never inflate stock beyond what was purchased.
const restoreFifo = async (line) => {
  if (!line || line.stockRestored) return;
  const productId = line.id;
  if (productId && mongoose.Types.ObjectId.isValid(String(productId))) {
    const untracked = Math.max(0, Math.floor(Number(line.legacyConsumed) || 0));
    if (untracked > 0) {
      await Product.updateOne(
        { _id: productId },
        { $inc: { untrackedStock: untracked } }
      );
    }
  }

  for (const allocation of line.costAllocations || []) {
    if (!allocation.batchId) continue;
    const take = Math.max(0, Math.floor(Number(allocation.quantity) || 0));
    if (!take || !mongoose.Types.ObjectId.isValid(String(allocation.batchId))) continue;
    await PurchaseBatch.updateOne(
      { _id: allocation.batchId },
      [
        {
          $set: {
            remainingQuantity: {
              $min: [
                { $ifNull: ["$quantity", 0] },
                {
                  $add: [
                    { $ifNull: ["$remainingQuantity", 0] },
                    take,
                  ],
                },
              ],
            },
          },
        },
      ]
    );
  }
};

const restoreOrderStock = async (order) => {
  for (const line of order.lines || []) {
    await restoreFifo(line);
    if (line && line.stockRestored !== undefined) line.stockRestored = true;
  }
};

// Inventory snapshot by product: tracked batch stock, untracked legacy stock,
// and remaining value at purchase cost.
const getInventorySummary = async () => {
  const [batches, products] = await Promise.all([
    PurchaseBatch.find({}).lean(),
    Product.find({}).select("_id untrackedStock").lean(),
  ]);

  const byProduct = new Map();
  const existingProducts = new Set(products.map((p) => String(p._id)));
  let inventoryValue = 0;
  let trackedUnits = 0;
  let purchaseSpend = 0;
  let validBatchCount = 0;

  for (const b of batches) {
    const key = String(b.product);
    // Ignore orphan lots whose product no longer exists.
    if (!existingProducts.has(key)) continue;
    validBatchCount += 1;
    const entry = byProduct.get(key) || {
      trackedStock: 0,
      untrackedStock: 0,
      batchCount: 0,
      inventoryValue: 0,
      purchaseSpend: 0,
    };
    const qty = Number(b.quantity) || 0;
    const remaining = Math.max(0, Number(b.remainingQuantity) || 0);
    const unitCost = Number(b.unitCost) || 0;
    entry.trackedStock += remaining;
    entry.batchCount += 1;
    entry.inventoryValue += remaining * unitCost;
    entry.purchaseSpend += qty * unitCost;
    byProduct.set(key, entry);
    trackedUnits += remaining;
    inventoryValue += remaining * unitCost;
    purchaseSpend += qty * unitCost;
  }

  let untrackedStockUnits = 0;
  for (const p of products) {
    const key = String(p._id);
    const untracked = Math.max(0, Number(p.untrackedStock) || 0);
    untrackedStockUnits += untracked;
    const entry = byProduct.get(key) || {
      trackedStock: 0,
      untrackedStock: 0,
      batchCount: 0,
      inventoryValue: 0,
      purchaseSpend: 0,
    };
    entry.untrackedStock = untracked;
    byProduct.set(key, entry);
  }

  return {
    byProduct,
    batchCount: validBatchCount,
    trackedUnits: Math.round(trackedUnits),
    untrackedStockUnits: Math.round(untrackedStockUnits),
    inventoryValue: Math.round(inventoryValue),
    purchaseSpend: Math.round(purchaseSpend),
  };
};

module.exports = {
  allocateFifo,
  restoreFifo,
  restoreOrderStock,
  fifoBatches,
  getInventorySummary,
  roundDA,
};
