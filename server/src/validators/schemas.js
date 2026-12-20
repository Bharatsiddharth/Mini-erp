const Joi = require('joi');
const { STATE_NAMES, UNITS, GST_RATES, ORDER_STATUS, GSTIN_REGEX } = require('../config/constants');

const objectId = Joi.string().hex().length(24);
const optionalText = (max) => Joi.string().trim().max(max).allow('', null);

const pagination = { page: Joi.number().integer().min(1), limit: Joi.number().integer().min(1).max(100) };

exports.idParam = Joi.object({ id: objectId.required() });

exports.login = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
});

exports.customer = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  phone: Joi.string().trim().pattern(/^\d{10}$/).required().messages({ 'string.pattern.base': 'Phone must be exactly 10 digits' }),
  email: Joi.string().trim().email().allow('', null),
  billingAddress: Joi.string().trim().min(5).max(300).required(),
  state: Joi.string().valid(...STATE_NAMES).required(),
  gstin: Joi.string()
    .trim()
    .uppercase()
    .allow('', null)
    .length(15)
    .pattern(GSTIN_REGEX)
    .messages({
      'string.length': 'GSTIN must be exactly 15 characters',
      'string.pattern.base': 'GSTIN format is invalid (example: 23AABCU9603R1ZX)',
    }),
});

exports.customerQuery = Joi.object({ ...pagination, q: Joi.string().trim().allow(''), state: Joi.string().valid(...STATE_NAMES) });

const productBase = {
  sku: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_-]{2,30}$/).required()
    .messages({ 'string.pattern.base': 'SKU may contain letters, numbers, - and _ only (2-30 characters)' }),
  name: Joi.string().trim().min(2).max(150).required(),
  unit: Joi.string().valid(...UNITS).required(),
  price: Joi.number().min(0).precision(2).required(),
  gstRate: Joi.number().valid(...GST_RATES).required(),
  reorderLevel: Joi.number().min(0).precision(3).required(),
};
const stockForbidden = Joi.any().forbidden().messages({ 'any.unknown': 'Stock cannot be edited directly. It changes only through orders.' });

exports.productCreate = Joi.object({
  ...productBase,
  openingStock: Joi.number().min(0).precision(3).required(),
  stock: stockForbidden,
});
exports.productUpdate = Joi.object({ ...productBase, openingStock: stockForbidden, stock: stockForbidden });
exports.productQuery = Joi.object({
  ...pagination,
  q: Joi.string().trim().allow(''),
  lowStock: Joi.boolean(),
});
exports.ledgerQuery = Joi.object(pagination);

exports.order = Joi.object({
  customerId: objectId.required().messages({ 'any.required': 'Select a customer' }),
  items: Joi.array()
    .min(1)
    .items(
      Joi.object({
        productId: objectId.required(),
        quantity: Joi.number().greater(0).max(1000000).precision(3).required(),
        rate: Joi.number().min(0).precision(2).required(),
      })
    )
    .required()
    .messages({ 'array.min': 'Add at least one item' }),
  notes: optionalText(500),
});

exports.orderQuery = Joi.object({
  ...pagination,
  q: Joi.string().trim().allow(''),
  status: Joi.string().valid(...Object.values(ORDER_STATUS)),
  customer: objectId,
  from: Joi.date().iso(),
  to: Joi.date().iso(),
});

exports.cancel = Joi.object({ reason: optionalText(200) });
exports.invoiceQuery = Joi.object({ ...pagination, q: Joi.string().trim().allow('') });
exports.auditQuery = Joi.object({ ...pagination, action: Joi.string().valid('CREATED', 'UPDATED', 'CONFIRMED', 'CANCELLED', 'INVOICED') });
