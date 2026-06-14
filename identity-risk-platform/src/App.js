import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import AlertsPage from './components/AlertsPage';
import { fetchScoredEvents, fetchUsers } from './services/api';
import './App.css';

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [eventsRes, usersRes] = await Promise.all([
          fetchScoredEvents(),
          fetchUsers()
        ]);
        setStats({
          totalUsers: usersRes.data.length,
          totalEvents: eventsRes.data.metadata.total_events,
          ...eventsRes.data.metadata
        });
      } catch (e) {
        setStats(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="dashboard">
      <h1>Identity Risk Platform</h1>
      <p className="subtitle">Privilege Abuse & Identity Sprawl Detection</p>

      {loading ? (
        <p className="text-muted">Loading dashboard...</p>
      ) : stats ? (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.totalUsers}</div>
            <div className="stat-label">Total Users</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.totalEvents}</div>
            <div className="stat-label">Total Events</div>
          </div>
          <div className="stat-card stat-critical">
            <div className="stat-value">{stats.critical}</div>
            <div className="stat-label">Critical Events</div>
          </div>
          <div className="stat-card stat-high">
            <div className="stat-value">{stats.high}</div>
            <div className="stat-label">High Risk Events</div>
          </div>
          <div className="stat-card stat-medium">
            <div className="stat-value">{stats.medium}</div>
            <div className="stat-label">Medium Risk</div>
          </div>
          <div className="stat-card stat-low">
            <div className="stat-value">{stats.low}</div>
            <div className="stat-label">Low Risk</div>
          </div>
        </div>
      ) : (
        <div className="alert alert-warning">
          Cannot connect to backend. Ensure MongoDB and the backend server are running.
        </div>
      )}

      <div className="mt-4">
        <Link to="/alerts" className="btn btn-dark btn-lg">
          View All Risk Events &rarr;
        </Link>
      </div>
    </div>
  );
}

function App() {
  return (
    <Router>
      <nav className="navbar navbar-expand navbar-dark bg-dark px-4">
        <Link className="navbar-brand fw-bold" to="/">🛡️ Identity Risk Platform</Link>
        <div className="navbar-nav ms-auto">
          <Link className="nav-link" to="/">Dashboard</Link>
          <Link className="nav-link" to="/alerts">Risk Events</Link>
        </div>
      </nav>

      <div className="container py-4">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/alerts" element={<AlertsPage />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
