import React, { useEffect, useState } from 'react';
import { fetchScoredEvents } from '../services/api';
import AlertCard from './AlertCard';

const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const AlertsPage = () => {
  const [events, setEvents] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await fetchScoredEvents();
        setEvents(data.events);
        setMetadata(data.metadata);
      } catch (err) {
        setError('Unable to load risk events. Confirm the backend is running on port 5000.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredEvents = filter === 'ALL'
    ? events
    : events.filter(e => e.severity === filter);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-dark" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2 text-muted">Loading risk events...</p>
      </div>
    );
  }

  if (error) {
    return <div className="alert alert-danger">{error}</div>;
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-1">Risk Events Monitor</h2>
          <p className="text-muted mb-0">
            Events scored and sorted by severity &mdash; highest risk first
          </p>
        </div>
        <select
          className="form-select w-auto"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {metadata && (
        <div className="row g-2 mb-4">
          <div className="col">
            <div className="border rounded p-3 text-center bg-light">
              <strong className="d-block fs-4">{metadata.total_events}</strong>
              <small className="text-muted">Total Events</small>
            </div>
          </div>
          <div className="col">
            <div className="border rounded p-3 text-center bg-danger bg-opacity-10 border-danger">
              <strong className="d-block fs-4 text-danger">{metadata.critical}</strong>
              <small className="text-danger">Critical</small>
            </div>
          </div>
          <div className="col">
            <div className="border rounded p-3 text-center bg-warning bg-opacity-10 border-warning">
              <strong className="d-block fs-4 text-warning">{metadata.high}</strong>
              <small className="text-warning">High</small>
            </div>
          </div>
          <div className="col">
            <div className="border rounded p-3 text-center bg-info bg-opacity-10 border-info">
              <strong className="d-block fs-4 text-info">{metadata.medium}</strong>
              <small className="text-info">Medium</small>
            </div>
          </div>
          <div className="col">
            <div className="border rounded p-3 text-center bg-secondary bg-opacity-10 border-secondary">
              <strong className="d-block fs-4 text-secondary">{metadata.low}</strong>
              <small className="text-secondary">Low</small>
            </div>
          </div>
        </div>
      )}

      {filteredEvents.length === 0 ? (
        <div className="alert alert-info">No events match the selected severity.</div>
      ) : (
        <div className="row">
          {filteredEvents.map((event, idx) => (
            <div className="col-12 mb-3" key={event._id || idx}>
              <AlertCard event={event} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AlertsPage;
