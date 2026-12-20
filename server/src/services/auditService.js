const AuditLog = require('../models/AuditLog');
const { parsePagination, pageMeta } = require('../utils/response');

async function log(order, action, userId, note, session) {
  const entry = new AuditLog({ order: order._id, orderNumber: order.orderNumber, action, user: userId, note });
  if (session) await entry.save({ session });
  else await entry.save();
  return entry;
}

const forOrder = (orderId) => AuditLog.find({ order: orderId }).sort({ createdAt: 1 }).populate('user', 'name role').lean();

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.action) filter.action = query.action;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name role').lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}

module.exports = { log, forOrder, list };
