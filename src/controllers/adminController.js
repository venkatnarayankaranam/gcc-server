const { Exam, MCQ, CodingProblem, ExamResult, Submission, MCQSubmission, User } = require('../models');

const createExam = async (req, res) => {
  try {
    const { title, startAt, endAt, duration, sections } = req.body;

    const exam = new Exam({
      title,
      startAt,
      endAt,
      duration,
      sections,
      createdBy: req.user._id
    });

    await exam.save();
    res.status(201).json({ message: 'Exam created successfully', exam });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const addMCQ = async (req, res) => {
  try {
    const { examId, question, options, correctIndex } = req.body;

    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    const mcq = new MCQ({
      question,
      options,
      correctIndex,
      marks: 1,
      examId
    });

    await mcq.save();

    exam.mcqs.push(mcq._id);
    await exam.save();

    res.status(201).json({ message: 'MCQ added successfully', mcq });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const addCodingProblem = async (req, res) => {
  try {
    const { examId, title, statement, samples, hiddenTestcases, timeLimitMs, memoryLimitMb } = req.body;

    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    const problem = new CodingProblem({
      title,
      statement,
      samples,
      hiddenTestcases: hiddenTestcases.map((tc, idx) => ({ ...tc, id: tc.id || String(idx + 1) })),
      timeLimitMs: timeLimitMs || 2000,
      memoryLimitMb: memoryLimitMb || 256,
      examId
    });

    await problem.save();

    exam.codingProblems.push(problem._id);
    await exam.save();

    res.status(201).json({ message: 'Coding problem added successfully', problem });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getAllExams = async (req, res) => {
  try {
    const exams = await Exam.find()
      .populate('createdBy', 'name email')
      .populate('mcqs')
      .populate('codingProblems')
      .sort({ createdAt: -1 });
    res.json({ exams });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getResults = async (req, res) => {
  try {
    const { examId, tabSwitchOnly } = req.query;
    let query = {};

    if (examId) {
      query.examId = examId;
    }
    if (tabSwitchOnly === 'true') {
      query.tabSwitch = true;
    }

    const results = await ExamResult.find(query)
      .populate('userId', 'name rollNo email college')
      .populate('examId', 'title')
      .populate('mcqSubmissionId')
      .populate('codingSubmissions')
      .sort({ submittedAt: -1 });

    res.json({ results });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getSubmissions = async (req, res) => {
  try {
    const { examId, userId, problemId } = req.query;
    let query = {};

    if (examId) query.examId = examId;
    if (userId) query.userId = userId;
    if (problemId) query.problemId = problemId;

    const submissions = await Submission.find(query)
      .populate('userId', 'name rollNo email')
      .populate('examId', 'title')
      .populate('problemId', 'title')
      .sort({ createdAt: -1 });

    res.json({ submissions });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const deleteExam = async (req, res) => {
  try {
    const { id } = req.params;
    const exam = await Exam.findById(id);
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    await MCQ.deleteMany({ examId: id });
    await CodingProblem.deleteMany({ examId: id });
    await Exam.findByIdAndDelete(id);

    res.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const deleteMCQ = async (req, res) => {
  try {
    const { id } = req.params;
    const mcq = await MCQ.findById(id);
    if (!mcq) {
      return res.status(404).json({ message: 'MCQ not found' });
    }

    await Exam.findByIdAndUpdate(mcq.examId, { $pull: { mcqs: id } });
    await MCQ.findByIdAndDelete(id);

    res.json({ message: 'MCQ deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const deleteProblem = async (req, res) => {
  try {
    const { id } = req.params;
    const problem = await CodingProblem.findById(id);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }

    await Exam.findByIdAndUpdate(problem.examId, { $pull: { codingProblems: id } });
    await CodingProblem.findByIdAndDelete(id);

    res.json({ message: 'Problem deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getExamDetails = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
      .populate('mcqs')
      .populate('codingProblems')
      .populate('createdBy', 'name email');
    
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    res.json({ exam });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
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
};
