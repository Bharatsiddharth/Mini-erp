const mongoose = require('mongoose');
const { LEDGER_TYPES } = require('../config/constants');

const stockLedgerSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: Object.values(LEDGER_TYPES), required: true },
    qtyIn: { type: Number, default: 0, min: 0 },
    qtyOut: { type: Number, default: 0, min: 0 },
    balanceAfter: { type: Number, required: true },
    reference: { type: String, required: true }, // order number, or "OPENING"
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockLedgerSchema.index({ product: 1, createdAt: 1 });
stockLedgerSchema.index({ order: 1 });

module.exports = mongoose.model('StockLedger', stockLedgerSchema);
