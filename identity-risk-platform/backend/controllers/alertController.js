const Alert = require('../models/Alert');
const Event = require('../models/Event');
const User = require('../models/User');
const { generateAlerts } = require('../services/riskEngine');

exports.getAlerts = async (req, res) => {
  try {
    const [users, events, storedAlerts] = await Promise.all([
      User.find().lean(),
      Event.find().lean(),
      Alert.find().sort({ risk_score: -1 }).lean()
    ]);

    const alerts = users.length && events.length
      ? generateAlerts(users, events)
      : storedAlerts;

    res.json({
      metadata: {
        total_users: users.length,
        total_events: events.length,
        risks_detected: alerts.length,
        critical: alerts.filter((alert) => alert.severity === 'CRITICAL').length,
        high: alerts.filter((alert) => alert.severity === 'HIGH').length,
        generated_at: new Date()
      },
      alerts
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
