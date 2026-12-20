const mongoose = require('mongoose');

// An invoice is a frozen snapshot, so later master-data edits never change an issued invoice.
const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    orderNumber: { type: String, required: true },
    invoiceDate: { type: Date, default: Date.now },
    seller: { name: String, gstin: String, address: String, phone: String, email: String, state: String, stateCode: String },
    buyer: { name: String, phone: String, gstin: String, state: String, billingAddress: String },
    taxType: String,
    items: [mongoose.Schema.Types.Mixed],
    totals: mongoose.Schema.Types.Mixed,
    amountInWords: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

invoiceSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Invoice', invoiceSchema);
