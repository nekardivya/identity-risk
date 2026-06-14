const express = require('express');
const router = express.Router();
const { getEvents, getScoredEvents } = require('../controllers/eventController');

router.get('/', getEvents);
router.get('/scored', getScoredEvents);

module.exports = router;
