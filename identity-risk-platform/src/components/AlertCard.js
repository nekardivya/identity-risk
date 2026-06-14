import React from 'react';

const severityConfig = {
  CRITICAL: { bg: '#dc3545', label: 'CRITICAL', badge: 'bg-danger' },
  HIGH: { bg: '#fd7e14', label: 'HIGH', badge: 'bg-warning text-dark' },
  MEDIUM: { bg: '#0dcaf0', label: 'MEDIUM', badge: 'bg-info text-dark' },
  LOW: { bg: '#6c757d', label: 'LOW', badge: 'bg-secondary' }
};

const AlertCard = ({ event }) => {
  const cfg = severityConfig[event.severity] || severityConfig.LOW;

  return (
    <div
      className="card border-0 shadow-sm"
      style={{
        borderLeft: `6px solid ${cfg.bg}`,
        borderTop: '3px solid #000',
        borderRight: '3px solid #000',
        borderBottom: '3px solid #000',
        borderRadius: '8px',
        boxShadow: '5px 5px 0 rgba(0,0,0,0.15)'
      }}
    >
      <div className="card-body p-3">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <div>
            <span className={`badge ${cfg.badge} fs-6 me-2`}>{cfg.label}</span>
            <span className="badge bg-dark fs-6">
              Score: {event.risk_score}
            </span>
          </div>
          <small className="text-muted">
            {event.timestamp ? new Date(event.timestamp).toLocaleString() : ''}
          </small>
        </div>

        <div className="mb-2">
          <strong>User:</strong> {event.username || event.user_id || 'N/A'}
          {event.department && <span className="ms-3 text-muted">({event.department})</span>}
        </div>

        <div className="mb-2">
          <strong>Action:</strong> {event.action} &mdash; <strong>Resource:</strong> {event.resource}
          {event.resource_sensitivity === 'high' && (
            <span className="ms-2 badge bg-danger bg-opacity-10 text-danger border border-danger">
              High Sensitivity
            </span>
          )}
        </div>

        {event.time_classification && event.time_classification !== 'business_hours' && (
          <div className="mb-2">
            <span className="badge bg-dark bg-opacity-10 text-dark border border-dark">
              ⏰ {event.time_classification}
            </span>
          </div>
        )}

        {event.findings && event.findings.length > 0 && (
          <div className="mt-2">
            <strong className="d-block mb-1">Risk Findings:</strong>
            <ul className="mb-0 ps-3" style={{ fontSize: '0.9rem' }}>
              {event.findings.map((f, idx) => (
                <li key={idx}>
                  <code>{f}</code>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertCard;
