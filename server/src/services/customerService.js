const Customer = require('../models/Customer');
const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const { checkGstin } = require('../utils/gst');
const { parsePagination, pageMeta, escapeRegex } = require('../utils/response');

function normalise(data) {
  const out = { ...data };
  out.email = out.email || undefined;
  out.gstin = out.gstin ? out.gstin.toUpperCase() : undefined;
  return out;
}

function assertGstin(data) {
  const message = checkGstin(data.gstin, data.state);
  if (message) throw new ApiError(400, 'Validation failed', [{ field: 'gstin', message }]);
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { phone: rx }];
  }
  if (query.state) filter.state = query.state;
  const [items, total] = await Promise.all([
    Customer.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Customer.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}

async function getById(id) {
  const customer = await Customer.findById(id).lean();
  if (!customer) throw new ApiError(404, 'Customer not found');
  return customer;
}

async function create(data) {
  const payload = normalise(data);
  assertGstin(payload);
  return Customer.create(payload);
}

async function update(id, data) {
  const payload = normalise(data);
  assertGstin(payload);
  const { email, gstin, ...rest } = payload;
  const update = { $set: rest };
  const unset = {};
  if (email) update.$set.email = email; else unset.email = 1;
  if (gstin) update.$set.gstin = gstin; else unset.gstin = 1;
  if (Object.keys(unset).length) update.$unset = unset;

  const customer = await Customer.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  if (!customer) throw new ApiError(404, 'Customer not found');
  return customer;
}

async function remove(id) {
  const used = await Order.exists({ customer: id });
  if (used) throw new ApiError(409, 'This customer has orders and cannot be deleted');
  const customer = await Customer.findByIdAndDelete(id);
  if (!customer) throw new ApiError(404, 'Customer not found');
}

module.exports = { list, getById, create, update, remove };
