const Event = require('../models/Event');
const User = require('../models/User');
const { generateAlerts } = require('./riskEngine');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const nightlyState = {
  lastRunAt: null,
  nextRunAt: null,
  status: 'not_started',
  error: null,
  criticalAndHighRisks: []
};

function nextNightRun(now = new Date(), hour = 0, minute = 0) {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);

  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }

  return next;
}

async function runNightlyRiskJob() {
  nightlyState.status = 'running';
  nightlyState.error = null;

  try {
    const [users, events] = await Promise.all([
      User.find().lean(),
      Event.find().lean()
    ]);

    const allRisks = generateAlerts(users, events);
    nightlyState.criticalAndHighRisks = allRisks.filter((risk) => (
      risk.severity === 'CRITICAL' || risk.severity === 'HIGH'
    ));
    nightlyState.lastRunAt = new Date();
    nightlyState.status = 'completed';

    return nightlyState.criticalAndHighRisks;
  } catch (err) {
    nightlyState.status = 'failed';
    nightlyState.error = err.message;
    throw err;
  }
}

function scheduleNightlyRiskJob(options = {}) {
  const hour = Number(options.hour ?? process.env.NIGHTLY_RISK_HOUR ?? 0);
  const minute = Number(options.minute ?? process.env.NIGHTLY_RISK_MINUTE ?? 0);

  function scheduleNextRun() {
    nightlyState.nextRunAt = nextNightRun(new Date(), hour, minute);
    const delay = nightlyState.nextRunAt.getTime() - Date.now();

    setTimeout(async () => {
      try {
        await runNightlyRiskJob();
      } catch (err) {
        console.error('Nightly risk job failed:', err.message);
      } finally {
        setTimeout(scheduleNextRun, ONE_DAY_MS);
      }
    }, delay);
  }

  runNightlyRiskJob().catch((err) => {
    console.error('Initial risk job failed:', err.message);
  });
  scheduleNextRun();
}

function getNightlyRiskState() {
  return nightlyState;
}

module.exports = {
  getNightlyRiskState,
  runNightlyRiskJob,
  scheduleNightlyRiskJob
};
