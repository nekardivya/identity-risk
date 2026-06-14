const Event = require('../models/Event');
const User = require('../models/User');
const Alert = require('../models/Alert');

// List events (raw)
exports.getEvents = async (req, res) => {
  try {
    const events = await Event.find().sort({ timestamp: -1 }).limit(200);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Scored events sorted by risk severity (Critical → High → Medium → Low)
exports.getScoredEvents = async (req, res) => {
  try {
    const [events, users] = await Promise.all([
      Event.find().lean(),
      User.find().lean()
    ]);

    const userMap = {};
    users.forEach(u => { userMap[u.user_id] = u; });

    const CRITICAL_RESOURCES = new Set([
      'HRIS', 'ERP', 'IAM', 'SIEM', 'Data_Lake',
      'Customer_PII', 'Payroll', 'GL_System', 'Prod_DB', 'ADMIN-CONSOLE'
    ]);

    const scored = events.map(event => {
      const user = userMap[event.user_id] || {};
      const systems = Array.isArray(user.systems_access) ? user.systems_access : [];
      const privilegeLevel = user.privilege_level || 'user';
      const resource = event.resource || 'unknown';
      const isOffHours = ['night', 'unusual_hours', 'weekend', 'week end']
        .includes(String(event.time_classification || '').toLowerCase());
      const isSensitive = event.resource_sensitivity === 'high';

      let score = 0;
      const findings = [];

      // 1. Unapproved system access
      if (!systems.includes(resource)) {
        score += 26;
        findings.push('UNAPPROVED_SYSTEM_ACCESS');
      }

      // 2. High sensitivity access
      if (isSensitive) {
        score += 16;
        findings.push('HIGH_SENSITIVITY_ACCESS');
      }

      // 3. After-hours admin activity
      if (isOffHours && event.action === 'admin_operation') {
        score += 30;
        findings.push('AFTER_HOURS_ADMIN_ACTIVITY');
      } else if (isOffHours && isSensitive) {
        score += 24;
        findings.push('OFF_HOURS_SENSITIVE_ACCESS');
      }

      // 4. Privilege abuse - standard user doing admin ops
      if (privilegeLevel === 'user' && event.action === 'admin_operation') {
        score += 30;
        findings.push('PRIVILEGE_ABUSE');
      }

      // 5. Critical resource access
      if (CRITICAL_RESOURCES.has(resource)) {
        score += 20;
        findings.push('CRITICAL_RESOURCE_ACCESS');
      }

      // 6. Failed access
      if (event.status === 'failure' || event.status === 'denied') {
        score += 15;
        findings.push('FAILED_ACCESS_ATTEMPT');
      }

      score = Math.max(0, Math.min(100, score));

      let severity = 'LOW';
      if (score >= 85) severity = 'CRITICAL';
      else if (score >= 65) severity = 'HIGH';
      else if (score >= 35) severity = 'MEDIUM';

      return {
        ...event,
        risk_score: score,
        severity,
        findings,
        username: user.username || event.username,
        department: user.department || 'N/A',
        job_title: user.job_title || 'N/A',
        privilege_level: privilegeLevel
      };
    });

    // Sort: CRITICAL first, then HIGH, MEDIUM, LOW
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    scored.sort((a, b) => {
      const sevDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return b.risk_score - a.risk_score; // within same severity, higher score first
    });

    res.json({
      metadata: {
        total_events: events.length,
        critical: scored.filter(e => e.severity === 'CRITICAL').length,
        high: scored.filter(e => e.severity === 'HIGH').length,
        medium: scored.filter(e => e.severity === 'MEDIUM').length,
        low: scored.filter(e => e.severity === 'LOW').length
      },
      events: scored
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Enhanced risk scoring function (for real-time event processing)
function calculateRisk(event, userProfile) {
  let score = 0;
  let reasons = [];

  if (!userProfile.systems_access.includes(event.resource)) {
    score += 40;
    reasons.push("Unauthorized access to " + event.resource);
  }

  if (userProfile.privilege_level === "user" && event.action === "admin_operation") {
    score += 30;
    reasons.push("Privilege abuse detected");
  }

  if (event.resource_sensitivity === "high") {
    score += 25;
    reasons.push("High sensitivity resource accessed");
  }

  if (event.time_classification === "night") {
    score += 15;
    reasons.push("Night activity detected");
  }

  if (userProfile.privilege_level === "service-account" && event.action === "login") {
    score += 35;
    reasons.push("Service account misuse");
  }

  let severity = "LOW";
  if (score >= 90 || reasons.length >= 3) severity = "CRITICAL";
  else if (score >= 60) severity = "HIGH";
  else if (score >= 30) severity = "MEDIUM";

  return { score, severity, reasons };
}

// Process event and generate alerts
exports.addEvent = async (req, res) => {
  try {
    const event = new Event(req.body);
    await event.save();

    const userProfile = await User.findById(event.user_id);
    const risk = calculateRisk(event, userProfile);

    if (risk.score > 30) {
      const alert = new Alert({
        user_id: event.user_id,
        risk_score: risk.score,
        severity: risk.severity,
        reasons: risk.reasons,
        recommendations: [
          "Review user permissions",
          "Investigate account activity",
          "Notify security team"
        ],
        timestamp: event.timestamp
      });
      await alert.save();
    }

    res.json({ message: "Event processed", risk });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
