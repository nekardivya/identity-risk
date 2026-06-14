const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  user_id: String,
  username: String,
  department: String,
  job_title: String,
  risk_score: Number,
  severity: String,
  risk_level: String,
  reasons: [String],
  findings: [{
    finding: String,
    details: String,
    severity: String,
    recommendation: String
  }],
  recommendations: [String],
  confidence: Number,
  next_escalation: String,
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Alert', alertSchema);
