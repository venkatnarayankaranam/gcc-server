const express = require('express');
const router = express.Router();
const { adminAuth } = require('../middleware/auth');
const {
  createExam,
  addMCQ,
  addCodingProblem,
  getAllExams,
  getResults,
  getSubmissions,
  deleteExam,
  deleteMCQ,
  deleteProblem,
  getExamDetails
} = require('../controllers/adminController');

router.use(adminAuth);

router.post('/exams', createExam);
router.get('/exams', getAllExams);
router.get('/exams/:id', getExamDetails);
router.delete('/exams/:id', deleteExam);

router.post('/mcqs', addMCQ);
router.delete('/mcqs/:id', deleteMCQ);

router.post('/problems', addCodingProblem);
router.delete('/problems/:id', deleteProblem);

router.get('/results', getResults);
router.get('/submissions', getSubmissions);

module.exports = router;
