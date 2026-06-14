import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:5000/api' });

export const fetchAlerts = () => API.get('/alerts');
export const fetchUsers = () => API.get('/users');
export const fetchEvents = () => API.get('/events');
export const fetchScoredEvents = () => API.get('/events/scored');
