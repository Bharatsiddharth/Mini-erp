const mongoose = require('mongoose');
const Order = require('../models/Order');
const Invoice = require('../models/Invoice');
const ApiError = require('../utils/ApiError');
const counterService = require('./counterService');
const auditService = require('./auditService');
const { seller } = require('../config/env');
const { ORDER_STATUS } = require('../config/constants');
const { amountInWords } = require('../utils/numberToWords');
const { parsePagination, pageMeta, escapeRegex } = require('../utils/response');

async function generateForOrder(orderId, user) {
  const candidate = await Order.findById(orderId).select('status');
  if (!candidate) throw new ApiError(404, 'Order not found');
  if (candidate.status === ORDER_STATUS.INVOICED) throw new ApiError(409, 'An invoice already exists for this order');
  if (candidate.status !== ORDER_STATUS.CONFIRMED) {
    throw new ApiError(409, `Invoices can only be generated from Confirmed orders. This order is ${candidate.status}.`);
  }
  const invoiceNumber = await counterService.nextNumber('INV');
  const session = await mongoose.startSession();
  let createdInvoice;
  try {
    await session.withTransaction(async () => {
      const existing = await Order.findById(orderId).session(session);
      if (!existing) throw new ApiError(404, 'Order not found');
      if (existing.status === ORDER_STATUS.INVOICED) throw new ApiError(409, 'An invoice already exists for this order');
      if (existing.status !== ORDER_STATUS.CONFIRMED) {
        throw new ApiError(409, `Invoices can only be generated from Confirmed orders. This order is ${existing.status}.`);
      }

      const order = await Order.findOneAndUpdate(
        { _id: orderId, status: ORDER_STATUS.CONFIRMED },
        { $set: { status: ORDER_STATUS.INVOICED } },
        { new: true, session }
      );
      if (!order) throw new ApiError(409, 'This order was changed by someone else, please refresh');

      const plain = order.toObject();
      const [invoice] = await Invoice.create([{
        invoiceNumber,
        order: order._id,
        orderNumber: order.orderNumber,
        seller,
        buyer: plain.customerSnapshot,
        taxType: order.taxType,
        items: plain.items,
        totals: plain.totals,
        amountInWords: amountInWords(plain.totals.grandTotal),
        createdBy: user._id,
      }], { session });

      const update = await Order.updateOne(
        { _id: order._id, status: ORDER_STATUS.INVOICED },
        { $set: { invoice: invoice._id, invoiceNumber } },
        { session }
      );
      if (update.matchedCount !== 1) throw new ApiError(409, 'This order was changed by someone else, please refresh');
      await auditService.log(order, 'INVOICED', user._id, invoiceNumber, session);
      createdInvoice = invoice;
    });
    return createdInvoice;
  } finally {
    await session.endSession();
  }
}

async function getById(id) {
  const invoice = await Invoice.findById(id).lean();
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  return invoice;
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ invoiceNumber: rx }, { orderNumber: rx }, { 'buyer.name': rx }];
  }
  const [items, total] = await Promise.all([
    Invoice.find(filter).select('-items').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Invoice.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}

module.exports = { generateForOrder, getById, list };
