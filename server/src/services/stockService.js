const Product = require('../models/Product');
const StockLedger = require('../models/StockLedger');
const ApiError = require('../utils/ApiError');
const { LEDGER_TYPES } = require('../config/constants');
const { parsePagination, pageMeta } = require('../utils/response');

const round3 = (n) => Math.round(n * 1000) / 1000;

const shortageMessage = (shortages) =>
  `Insufficient stock for: ${shortages
    .map((s) => `${s.name} (${s.sku}) - requested ${s.requested}, available ${s.available}`)
    .join('; ')}`;

// Friendly pre-check so the user sees every short item at once.
// The real guarantee is the conditional update in deductForOrder.
async function findShortages(items, session) {
  let query = Product.find({ _id: { $in: items.map((i) => i.product) } }).select('stock');
  if (session) query = query.session(session);
  const products = await query.lean();
  const stockById = new Map(products.map((p) => [String(p._id), p.stock]));
  return items
    .filter((i) => (stockById.get(String(i.product)) ?? 0) < i.quantity)
    .map((i) => ({
      productId: i.product,
      sku: i.sku,
      name: i.name,
      requested: i.quantity,
      available: stockById.get(String(i.product)) ?? 0,
    }));
}

async function recordOpening(product, userId) {
  return StockLedger.create({
    product: product._id,
    type: LEDGER_TYPES.OPENING,
    qtyIn: product.openingStock,
    qtyOut: 0,
    balanceAfter: product.openingStock,
    reference: 'OPENING',
    user: userId,
  });
}

/**
 * The caller runs this inside the same transaction as the order status change.
 */
async function deductForOrder(order, userId, session) {
  const balances = new Map();
  for (const item of order.items) {
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
      { new: true, session }
    );
    if (!updated) {
      const current = await Product.findById(item.product).select('stock').session(session).lean();
      const shortages = [
        { productId: item.product, sku: item.sku, name: item.name, requested: item.quantity, available: current ? current.stock : 0 },
      ];
      throw new ApiError(409, shortageMessage(shortages), shortages);
    }
    balances.set(String(item.product), updated.stock);
  }

  await StockLedger.insertMany(
    order.items.map((item) => ({
      product: item.product,
      type: LEDGER_TYPES.SALE,
      qtyIn: 0,
      qtyOut: item.quantity,
      balanceAfter: round3(balances.get(String(item.product))),
      reference: order.orderNumber,
      order: order._id,
      user: userId,
    })),
    { session }
  );
}

// Put stock back when a confirmed order is cancelled, with a REVERSAL ledger row per line.
async function restoreForOrder(order, userId, session) {
  const entries = [];
  for (const item of order.items) {
    const updated = await Product.findOneAndUpdate(
      { _id: item.product },
      { $inc: { stock: item.quantity } },
      { new: true, session }
    );
    if (!updated) throw new ApiError(409, `Cannot restore stock: product ${item.sku} no longer exists`);
    entries.push({
      product: item.product,
      type: LEDGER_TYPES.REVERSAL,
      qtyIn: item.quantity,
      qtyOut: 0,
      balanceAfter: round3(updated.stock),
      reference: order.orderNumber,
      order: order._id,
      user: userId,
    });
  }
  await StockLedger.insertMany(entries, { session });
}

// Ledger for one product with a running balance (oldest to newest), returned newest first.
async function getLedger(productId, query) {
  const product = await Product.findById(productId).lean();
  if (!product) throw new ApiError(404, 'Product not found');

  const { page, limit, skip } = parsePagination(query);
  const rows = await StockLedger.find({ product: productId }).sort({ createdAt: 1, _id: 1 }).populate('user', 'name').lean();

  let balance = 0;
  const withBalance = rows.map((row) => {
    balance = round3(balance + row.qtyIn - row.qtyOut);
    return { ...row, runningBalance: balance };
  });
  withBalance.reverse();

  return {
    product,
    entries: withBalance.slice(skip, skip + limit),
    meta: pageMeta(page, limit, withBalance.length),
  };
}

module.exports = { findShortages, shortageMessage, recordOpening, deductForOrder, restoreForOrder, getLedger };
