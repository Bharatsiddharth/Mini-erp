const mongoose = require('mongoose');
const { STATE_NAMES, GSTIN_REGEX } = require('../config/constants');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, match: [/^\d{10}$/, 'Phone must be 10 digits'] },
    email: { type: String, trim: true, lowercase: true },
    billingAddress: { type: String, required: true, trim: true, maxlength: 300 },
    state: { type: String, required: true, enum: STATE_NAMES },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      validate: { validator: (v) => !v || GSTIN_REGEX.test(v), message: 'Invalid GSTIN format' },
    },
  },
  { timestamps: true }
);

customerSchema.index({ name: 1 });
customerSchema.index({ phone: 1 });
// One customer per GSTIN, but customers without a GSTIN (unregistered buyers) are allowed.
customerSchema.index({ gstin: 1 }, { unique: true, partialFilterExpression: { gstin: { $type: 'string' } } });

module.exports = mongoose.model('Customer', customerSchema);
