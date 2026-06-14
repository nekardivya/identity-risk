const CRITICAL_RESOURCES = new Set([
  'HRIS',
  'ERP',
  'IAM',
  'SIEM',
  'Data_Lake',
  'Customer_PII',
  'Payroll',
  'GL_System',
  'Prod_DB',
  'ADMIN-CONSOLE'
]);

function asArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];
  return String(value)
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeBool(value) {
  if (typeof value === 'boolean') return value;
  return String(value).toLowerCase() === 'true';
}

function clampScore(score) {
  return Math.max(0, Math.min(100, score));
}

function riskLevel(score) {
  if (score >= 85) return 'CRITICAL';
  if (score >= 65) return 'HIGH';
  if (score >= 35) return 'MEDIUM';
  return 'LOW';
}

function addFinding(findings, finding, details, severity, recommendation, score) {
  findings.push({ finding, details, severity, recommendation, score });
}

function userRisk(user, userEvents) {
  const findings = [];
  const systems = asArray(user.systems_access);
  const roles = asArray(user.privileged_roles);
  const isAdmin = user.privilege_level === 'admin' || roles.length > 0;
  const isActive = normalizeBool(user.is_active);
  const daysInactive = Number(user.days_inactive || 0);

  if (!isActive && isAdmin) {
    addFinding(
      findings,
      'ORPHANED_PRIVILEGED_ACCOUNT',
      `${user.username} is inactive but still has privileged access through ${roles.join(', ') || user.privilege_level}.`,
      'CRITICAL',
      'Confirm employment status and revoke privileged access immediately if the account is no longer valid.',
      45
    );
  }

  if (isAdmin && daysInactive >= 30) {
    addFinding(
      findings,
      'STALE_PRIVILEGED_ACCOUNT',
      `Admin-level account has been inactive for ${daysInactive} days while retaining access to ${systems.length} system(s).`,
      daysInactive >= 90 ? 'CRITICAL' : 'HIGH',
      'Review whether the privileged role is still needed and disable or downgrade the account if there is no current business owner.',
      daysInactive >= 90 ? 35 : 28
    );
  }

  if (!isActive && daysInactive >= 30) {
    addFinding(
      findings,
      'INACTIVE_ACCOUNT_RETENTION',
      `Account is marked inactive and has not logged in for ${daysInactive} days.`,
      'HIGH',
      'Remove application access after validating retention requirements with HR and the system owner.',
      25
    );
  }

  if (systems.length >= 5 || systems.some((system) => CRITICAL_RESOURCES.has(system))) {
    addFinding(
      findings,
      'BROAD_PRIVILEGE_SCOPE',
      `Account has access to ${systems.length} system(s), including ${systems.filter((system) => CRITICAL_RESOURCES.has(system)).join(', ') || 'multiple business systems'}.`,
      isAdmin ? 'HIGH' : 'MEDIUM',
      'Run a least-privilege review and remove systems that are not required for the current role.',
      isAdmin ? 22 : 14
    );
  }

  const recentAdminEvents = userEvents.filter((event) => event.action === 'admin_operation');
  if (user.privilege_level === 'user' && recentAdminEvents.length > 0) {
    addFinding(
      findings,
      'PRIVILEGE_ABUSE_PATTERN',
      `Standard user performed ${recentAdminEvents.length} admin operation(s), which does not match their assigned privilege level.`,
      'CRITICAL',
      'Investigate the source session and verify whether the account was temporarily elevated or compromised.',
      40
    );
  }

  const score = clampScore(findings.reduce((sum, finding) => sum + finding.score, 0));
  return { findings, score };
}

function eventRisk(event, user) {
  const findings = [];
  const systems = asArray(user.systems_access);
  const resource = event.resource || 'unknown resource';
  const isOffHours = ['night', 'unusual_hours', 'weekend', 'week end'].includes(String(event.time_classification || '').toLowerCase());

  if (resource && !systems.includes(resource)) {
    addFinding(
      findings,
      'UNAPPROVED_SYSTEM_ACCESS',
      `${event.username || user.username} accessed ${resource}, which is not listed in the account system access profile.`,
      'HIGH',
      'Validate the access grant with the application owner and remove the entitlement if it is not approved.',
      26
    );
  }

  if (event.resource_sensitivity === 'high') {
    addFinding(
      findings,
      'HIGH_SENSITIVITY_ACCESS',
      `Access event touched high-sensitivity resource ${resource}.`,
      'MEDIUM',
      'Review the business purpose for the access and confirm the data owner approved it.',
      16
    );
  }

  if (isOffHours && event.action === 'admin_operation') {
    addFinding(
      findings,
      'AFTER_HOURS_ADMIN_ACTIVITY',
      `Admin operation occurred during ${event.time_classification}, outside the normal activity baseline.`,
      'HIGH',
      'Check change tickets or on-call records; escalate if no approved maintenance window exists.',
      30
    );
  } else if (isOffHours && event.resource_sensitivity === 'high') {
    addFinding(
      findings,
      'OFF_HOURS_SENSITIVE_ACCESS',
      `Sensitive resource ${resource} was accessed during ${event.time_classification}.`,
      'HIGH',
      'Confirm whether the activity was scheduled batch processing or an approved emergency task.',
      24
    );
  }

  const score = clampScore(findings.reduce((sum, finding) => sum + finding.score, 0));
  return { findings, score };
}

function buildAlert(user, events) {
  const userSignals = userRisk(user, events);
  const eventSignals = events
    .flatMap((event) => eventRisk(event, user).findings)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const findings = [...userSignals.findings, ...eventSignals];
  const riskScore = clampScore(findings.reduce((sum, finding) => sum + finding.score, 0));
  const severity = riskLevel(riskScore);

  if (riskScore < 30) return null;

  const cleanFindings = findings.map(({ score, ...finding }) => finding);
  const recommendations = [...new Set(cleanFindings.map((finding) => finding.recommendation))].slice(0, 5);

  return {
    user_id: user.user_id,
    username: user.username,
    department: user.department,
    job_title: user.job_title,
    risk_score: riskScore,
    severity,
    risk_level: severity,
    reasons: cleanFindings.map((finding) => finding.details),
    findings: cleanFindings,
    recommendations,
    confidence: Math.min(0.95, 0.62 + cleanFindings.length * 0.06),
    next_escalation: severity === 'CRITICAL' ? 'Security manager review required' : 'Identity owner review required'
  };
}

function generateAlerts(users, events) {
  const eventsByUser = events.reduce((index, event) => {
    if (!index[event.user_id]) index[event.user_id] = [];
    index[event.user_id].push(event);
    return index;
  }, {});

  return users
    .map((user) => buildAlert(user, eventsByUser[user.user_id] || []))
    .filter(Boolean)
    .sort((a, b) => b.risk_score - a.risk_score);
}

module.exports = { generateAlerts };
