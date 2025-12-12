const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
  getExams,
  getExamById,
  submitMCQs,
  submitCode,
  getSubmission,
  forceSubmit,
  finalSubmit,
  getMyResults,
  getExamResult
} = require('../controllers/examController');

router.use(auth);

router.get('/', getExams);
router.get('/results', getMyResults);
router.get('/:id', getExamById);
router.get('/:id/result', getExamResult);
router.post('/:id/submit-mcqs', submitMCQs);
router.post('/:id/submit-code', submitCode);
router.post('/:id/force-submit', forceSubmit);
router.post('/:id/final-submit', finalSubmit);

module.exports = router;
