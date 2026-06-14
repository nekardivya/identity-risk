const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  user_id: { type: String, index: true },
  username: String,
  email: String,
  department: String,
  job_title: String,
  privilege_level: String,
  systems_access: [String],
  privileged_roles: [String],
  days_inactive: Number,
  is_active: Boolean,
  last_login: Date,
  hire_date: Date,
  role_change_date: Date
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
