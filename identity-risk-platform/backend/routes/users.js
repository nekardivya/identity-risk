const express = require('express');
const router = express.Router();
const { getUsers, getUserById } = require('../controllers/userCollection');

router.get('/', getUsers);
router.get('/:id', getUserById);

module.exports = router;
