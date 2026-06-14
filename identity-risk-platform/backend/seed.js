const mongoose = require('mongoose');
const csv = require('csv-parser');
const fs = require('fs');
const User = require('./models/User');
const Event = require('./models/Event');

mongoose.connect('mongodb://localhost:27017/identity_sprawl')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error(err));

function splitPipe(value) {
  if (!value) return [];
  return String(value)
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseDate(value) {
  return value ? new Date(value) : null;
}

function transformUser(row) {
  return {
    ...row,
    systems_access: splitPipe(row.systems_access),
    privileged_roles: splitPipe(row.privileged_roles),
    days_inactive: Number(row.days_inactive || 0),
    is_active: String(row.is_active).toLowerCase() === 'true',
    last_login: parseDate(row.last_login),
    hire_date: parseDate(row.hire_date),
    role_change_date: parseDate(row.role_change_date)
  };
}

function transformEvent(row) {
  return {
    ...row,
    timestamp: parseDate(row.timestamp)
  };
}

async function importCSV(file, Model, transform = (row) => row) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(file)
      .pipe(csv())
      .on('data', (data) => results.push(transform(data)))
      .on('end', async () => {
        try {
          await Model.deleteMany({});   // clear old data
          await Model.insertMany(results);
          console.log(`${file} imported successfully`);
          resolve();
        } catch (err) {
          reject(err);
        }
      });
  });
}

(async () => {
  try {
    await importCSV('D:/Divya/project/New folder/Problem_01_Identity_Access/sample_data/identity_users.csv', User, transformUser);
    await importCSV('D:/Divya/project/New folder/Problem_01_Identity_Access/sample_data/identity_events.csv', Event, transformEvent);
    console.log('All CSVs imported successfully');
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.connection.close();   // close only once at the end
  }
})();

