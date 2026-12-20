const mongoose = require('mongoose');
const { ORDER_STATUS, TAX_TYPES } = require('../config/constants');

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: String,
    name: String,
    unit: String,
    quantity: { type: Number, required: true, min: 0.001 },
    rate: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true },
    taxableValue: { type: Number, required: true },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    customerSnapshot: {
      name: String,
      phone: String,
      gstin: String,
      state: String,
      billingAddress: String,
    },
    items: { type: [itemSchema], validate: [(v) => v.length > 0, 'An order needs at least one item'] },
    taxType: { type: String, enum: Object.values(TAX_TYPES), required: true },
    totals: {
      subtotal: { type: Number, required: true },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      igst: { type: Number, default: 0 },
      totalTax: { type: Number, required: true },
      grandTotal: { type: Number, required: true },
    },
    status: { type: String, enum: Object.values(ORDER_STATUS), default: ORDER_STATUS.DRAFT },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: Date,
    cancelReason: String,
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    invoiceNumber: String,
  },
  { timestamps: true }
);

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customer: 1 });
orderSchema.index({ confirmedAt: 1 });

module.exports = mongoose.model('Order', orderSchema);
