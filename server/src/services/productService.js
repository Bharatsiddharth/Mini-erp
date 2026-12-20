const Product = require('../models/Product');
const Order = require('../models/Order');
const StockLedger = require('../models/StockLedger');
const stockService = require('./stockService');
const ApiError = require('../utils/ApiError');
const { WHOLE_NUMBER_UNITS, LEDGER_TYPES } = require('../config/constants');
const { parsePagination, pageMeta, escapeRegex } = require('../utils/response');

function assertWholeNumbers(unit, fields) {
  if (!WHOLE_NUMBER_UNITS.includes(unit)) return;
  const bad = Object.entries(fields).filter(([, v]) => v !== undefined && !Number.isInteger(v));
  if (bad.length) {
    throw new ApiError(400, 'Validation failed', bad.map(([field]) => ({ field, message: `Must be a whole number for ${unit}` })));
  }
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { sku: rx }];
  }
  if (query.lowStock) filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}

async function getById(id) {
  const product = await Product.findById(id).lean();
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
}

// Opening stock becomes both the starting stock and the first ledger row.
async function create(data, user) {
  assertWholeNumbers(data.unit, { openingStock: data.openingStock, reorderLevel: data.reorderLevel });
  const product = await Product.create({ ...data, stock: data.openingStock });
  try {
    await stockService.recordOpening(product, user._id);
  } catch (err) {
    await Product.deleteOne({ _id: product._id });
    throw err;
  }
  return product;
}

async function update(id, data) {
  assertWholeNumbers(data.unit, { reorderLevel: data.reorderLevel });
  const product = await Product.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
}

async function remove(id) {
  if (await Order.exists({ 'items.product': id })) {
    throw new ApiError(409, 'This product is used in orders and cannot be deleted');
  }
  if (await StockLedger.exists({ product: id, type: { $ne: LEDGER_TYPES.OPENING } })) {
    throw new ApiError(409, 'This product has stock movements and cannot be deleted');
  }
  const product = await Product.findByIdAndDelete(id);
  if (!product) throw new ApiError(404, 'Product not found');
  await StockLedger.deleteMany({ product: id });
}

module.exports = { list, getById, create, update, remove };
