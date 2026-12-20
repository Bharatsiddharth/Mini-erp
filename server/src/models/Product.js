const mongoose = require('mongoose');
const { UNITS, GST_RATES } = require('../config/constants');

const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    unit: { type: String, enum: UNITS, required: true },
    price: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, enum: GST_RATES, required: true },
    openingStock: { type: Number, required: true, min: 0, default: 0 },
    // Only stockService changes this field (atomic $inc with a stock >= qty guard).
    stock: { type: Number, required: true, min: 0, default: 0 },
    reorderLevel: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ name: 1 });
productSchema.index({ stock: 1 });

module.exports = mongoose.model('Product', productSchema);
