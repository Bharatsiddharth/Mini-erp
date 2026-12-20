const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: String,
    action: { type: String, enum: ['CREATED', 'UPDATED', 'CONFIRMED', 'CANCELLED', 'INVOICED'], required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ order: 1, createdAt: 1 });
auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
