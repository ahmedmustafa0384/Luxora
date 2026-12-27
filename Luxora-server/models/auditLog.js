const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
  entity: { type: String, required: true, enum: ["booking", "user", "room"] },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
  action: { type: String, required: true },
  fromStatus: { type: String },
  toStatus: { type: String },
  reason: { type: String },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  idempotencyKey: { type: String, unique: true, sparse: true },
  metadata: { type: mongoose.Schema.Types.Mixed },
}, { timestamps: true });

module.exports = mongoose.model("AuditLog", auditLogSchema);