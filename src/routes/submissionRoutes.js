const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { getSubmission } = require('../controllers/examController');

router.use(auth);

router.get('/:id', getSubmission);

module.exports = router;
