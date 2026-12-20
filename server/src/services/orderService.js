const mongoose = require('mongoose');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const taxService = require('./taxService');
const stockService = require('./stockService');
const counterService = require('./counterService');
const auditService = require('./auditService');
const { ORDER_STATUS, ROLES, WHOLE_NUMBER_UNITS } = require('../config/constants');
const { parsePagination, pageMeta, escapeRegex } = require('../utils/response');

const { DRAFT, CONFIRMED, INVOICED, CANCELLED } = ORDER_STATUS;

// Validates references, snapshots product/customer data and runs the tax calculation.
async function buildPayload({ customerId, items, notes }) {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new ApiError(400, 'Validation failed', [{ field: 'customerId', message: 'Customer not found' }]);

  const ids = items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) {
    throw new ApiError(400, 'Validation failed', [{ field: 'items', message: 'Each product can appear only once in an order' }]);
  }

  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = items.map((item, index) => {
    const product = byId.get(item.productId);
    if (!product) {
      throw new ApiError(400, 'Validation failed', [{ field: `items.${index}.productId`, message: 'Product not found' }]);
    }
    if (WHOLE_NUMBER_UNITS.includes(product.unit) && !Number.isInteger(item.quantity)) {
      throw new ApiError(400, 'Validation failed', [
        { field: `items.${index}.quantity`, message: `${product.name} is sold in ${product.unit}, quantity must be a whole number` },
      ]);
    }
    return {
      product: product._id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      quantity: item.quantity,
      rate: item.rate,
      gstRate: product.gstRate,
    };
  });

  const calc = taxService.calculateOrder({ items: lines, customerState: customer.state });
  return {
    customer: customer._id,
    customerSnapshot: {
      name: customer.name,
      phone: customer.phone,
      gstin: customer.gstin,
      state: customer.state,
      billingAddress: customer.billingAddress,
    },
    taxType: calc.taxType,
    items: calc.items,
    totals: calc.totals,
    notes: notes || '',
  };
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildFilter(query);
  const [items, total] = await Promise.all([
    Order.find(filter).select('-items').sort({ createdAt: -1 }).skip(skip).limit(limit).populate('createdBy', 'name').lean(),
    Order.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}

function buildFilter(query) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.customer) filter.customer = query.customer;
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ orderNumber: rx }, { 'customerSnapshot.name': rx }];
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) {
      const end = new Date(query.to);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }
  return filter;
}

async function listForExport(query) {
  return Order.find(buildFilter(query)).select('-items').sort({ createdAt: -1 }).limit(5000).lean();
}

async function getById(id) {
  const order = await Order.findById(id)
    .populate('createdBy', 'name')
    .populate('confirmedBy', 'name')
    .populate('cancelledBy', 'name')
    .lean();
  if (!order) throw new ApiError(404, 'Order not found');
  return order;
}

async function create(data, user) {
  const payload = await buildPayload(data);
  const orderNumber = await counterService.nextNumber('SO');
  const session = await mongoose.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      [created] = await Order.create([{ ...payload, orderNumber, status: DRAFT, createdBy: user._id }], { session });
      await auditService.log(created, 'CREATED', user._id, undefined, session);
    });
    return created;
  } finally {
    await session.endSession();
  }
}

async function update(id, data, user) {
  const payload = await buildPayload(data);
  const session = await mongoose.startSession();
  let updated;
  try {
    await session.withTransaction(async () => {
      const existing = await Order.findById(id).select('status').session(session);
      if (!existing) throw new ApiError(404, 'Order not found');
      if (existing.status !== DRAFT) {
        throw new ApiError(409, `Only Draft orders can be edited. This order is ${existing.status}.`);
      }
      updated = await Order.findOneAndUpdate(
        { _id: id, status: DRAFT },
        { $set: payload },
        { new: true, runValidators: true, session }
      );
      if (!updated) throw new ApiError(409, 'This order was changed by someone else and can no longer be edited');
      await auditService.log(updated, 'UPDATED', user._id, undefined, session);
    });
    return updated;
  } finally {
    await session.endSession();
  }
}

async function confirm(id, user) {
  const session = await mongoose.startSession();
  let confirmed;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(id).session(session);
      if (!order) throw new ApiError(404, 'Order not found');
      if (order.status !== DRAFT) throw new ApiError(409, `Only Draft orders can be confirmed. This order is ${order.status}.`);

      const shortages = await stockService.findShortages(order.items, session);
      if (shortages.length) throw new ApiError(409, stockService.shortageMessage(shortages), shortages);

      const claimed = await Order.findOneAndUpdate(
        { _id: id, status: DRAFT },
        { $set: { status: CONFIRMED, confirmedAt: new Date(), confirmedBy: user._id } },
        { new: true, session }
      );
      if (!claimed) throw new ApiError(409, 'This order was already confirmed or changed by someone else');

      await stockService.deductForOrder(claimed, user._id, session);
      await auditService.log(claimed, 'CONFIRMED', user._id, undefined, session);
      confirmed = claimed;
    });
    return confirmed;
  } finally {
    await session.endSession();
  }
}

async function cancel(id, user, reason) {
  const session = await mongoose.startSession();
  let cancelled;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(id).session(session);
      if (!order) throw new ApiError(404, 'Order not found');
      if (order.status === INVOICED) throw new ApiError(409, 'Invoiced orders cannot be cancelled');
      if (order.status === CANCELLED) throw new ApiError(409, 'This order is already cancelled');
      if (order.status === CONFIRMED && user.role !== ROLES.ADMIN) {
        throw new ApiError(403, 'Only an Admin can cancel a confirmed order');
      }

      const wasConfirmed = order.status === CONFIRMED;
      const claimed = await Order.findOneAndUpdate(
        { _id: id, status: order.status },
        { $set: { status: CANCELLED, cancelledAt: new Date(), cancelledBy: user._id, cancelReason: reason } },
        { new: true, session }
      );
      if (!claimed) throw new ApiError(409, 'This order was changed by someone else, please refresh');

      if (wasConfirmed) await stockService.restoreForOrder(claimed, user._id, session);
      await auditService.log(claimed, 'CANCELLED', user._id, reason, session);
      cancelled = claimed;
    });
    return cancelled;
  } finally {
    await session.endSession();
  }
}

module.exports = { list, listForExport, getById, create, update, confirm, cancel };
