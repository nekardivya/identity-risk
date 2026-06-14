const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  username: String,
  action: String,
  resource: String,
  resource_sensitivity: String,
  status: String,
  source_ip: String,
  time_classification: String,
  user_id: String,
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Event', eventSchema);
