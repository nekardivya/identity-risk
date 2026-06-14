const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const usersRoutes = require('./routes/users');
const eventsRoutes = require('./routes/events');
const alertsRoutes = require('./routes/alerts');
const { scheduleNightlyRiskJob } = require('./services/nightlyRiskJob');

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB connection (no deprecated options)
mongoose.connect('mongodb://localhost:27017/identity_sprawl')
  .then(() => {
    console.log('MongoDB connected');
    scheduleNightlyRiskJob();
  })
  .catch(err => console.error(err));

// Routes
app.use('/api/users', usersRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/alerts', alertsRoutes);

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
