const { executeCode } = require('../utils/codeRunner');
const { Exam, MCQ, CodingProblem, Submission, MCQSubmission, ExamResult } = require('../models');

const getExams = async (req, res) => {
  try {
    const now = new Date();
    const exams = await Exam.find()
      .select('title startAt endAt duration sections')
      .sort({ startAt: -1 });

    const examsWithStatus = exams.map(exam => {
      let status = 'upcoming';
      if (now >= exam.startAt && now <= exam.endAt) {
        status = 'active';
      } else if (now > exam.endAt) {
        status = 'ended';
      }
      return { ...exam.toObject(), status };
    });

    res.json({ exams: examsWithStatus });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getExamById = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
      .populate({
        path: 'mcqs',
        select: 'question options marks'
      })
      .populate({
        path: 'codingProblems',
        select: 'title statement samples timeLimitMs memoryLimitMb'
      });

    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    const existingResult = await ExamResult.findOne({
      userId: req.user._id,
      examId: exam._id
    });

    if (existingResult && existingResult.status !== 'in_progress') {
      return res.status(400).json({ 
        message: 'You have already submitted this exam',
        result: existingResult
      });
    }

    if (!existingResult) {
      await ExamResult.create({
        userId: req.user._id,
        examId: exam._id,
        status: 'in_progress'
      });
    }

    res.json({ exam });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const submitMCQs = async (req, res) => {
  try {
    const { answers } = req.body;
    const examId = req.params.id;

    const exam = await Exam.findById(examId).populate('mcqs');
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    let score = 0;
    for (const answer of answers) {
      const mcq = exam.mcqs.find(m => m._id.toString() === answer.mcqId);
      if (mcq && mcq.correctIndex === answer.selectedIndex) {
        score += 1;
      }
    }

    let mcqSubmission = await MCQSubmission.findOne({
      userId: req.user._id,
      examId
    });

    if (mcqSubmission) {
      mcqSubmission.answers = answers;
      mcqSubmission.score = score;
      mcqSubmission.submittedAt = new Date();
      await mcqSubmission.save();
    } else {
      mcqSubmission = await MCQSubmission.create({
        userId: req.user._id,
        examId,
        answers,
        score,
        submittedAt: new Date()
      });
    }

    await updateExamResult(req.user._id, examId);

    res.json({ 
      message: 'MCQs submitted successfully',
      score,
      total: exam.mcqs.length
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const submitCode = async (req, res) => {
  try {
    const { problemId, language, code } = req.body;
    const examId = req.params.id;

    const problem = await CodingProblem.findById(problemId);
    if (!problem) {
      return res.status(404).json({ message: 'Problem not found' });
    }

    const { verdict, results } = await executeCode(
      language,
      code,
      problem.hiddenTestcases || [],
      problem.timeLimitMs || 5000,
      problem.memoryLimitMb || 256
    );
    const score = verdict === 'accepted' ? 1 : 0;

    let submission = await Submission.findOne({
      userId: req.user._id,
      examId,
      problemId
    });

    if (submission) {
      submission.language = language;
      submission.code = code;
      submission.status = verdict;
      submission.score = score;
      submission.results = results;
      submission.submittedAt = new Date();
      await submission.save();
    } else {
      submission = await Submission.create({
        userId: req.user._id,
        examId,
        problemId,
        language,
        code,
        status: verdict,
        score,
        results,
        submittedAt: new Date()
      });
    }

    await updateExamResult(req.user._id, examId);

    res.json({
      message: 'Code submitted successfully',
      verdict,
      score,
      results
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getSubmission = async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('problemId', 'title statement')
      .populate('examId', 'title');

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    if (submission.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ submission });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const forceSubmit = async (req, res) => {
  try {
    const examId = req.params.id;
    const { tabSwitch, mcqAnswers, codingSubmissions } = req.body;

    const exam = await Exam.findById(examId).populate('mcqs');
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' });
    }

    let mcqScore = 0;
    if (mcqAnswers && mcqAnswers.length > 0) {
      for (const answer of mcqAnswers) {
        const mcq = exam.mcqs.find(m => m._id.toString() === answer.mcqId);
        if (mcq && mcq.correctIndex === answer.selectedIndex) {
          mcqScore += 1;
        }
      }

      await MCQSubmission.findOneAndUpdate(
        { userId: req.user._id, examId },
        {
          userId: req.user._id,
          examId,
          answers: mcqAnswers,
          score: mcqScore,
          tabSwitch: true,
          terminatedBySystem: true,
          terminationReason: 'Tab Switch Detected',
          submittedEarly: true,
          submittedAt: new Date()
        },
        { upsert: true, new: true }
      );
    }

    let codingScore = 0;
    const codingSubmissionIds = [];
    if (codingSubmissions && codingSubmissions.length > 0) {
      for (const sub of codingSubmissions) {
        const existingSubmission = await Submission.findOne({
          userId: req.user._id,
          examId,
          problemId: sub.problemId
        });

        if (existingSubmission && existingSubmission.score > 0) {
          codingScore += existingSubmission.score;
          codingSubmissionIds.push(existingSubmission._id);

          existingSubmission.tabSwitch = true;
          existingSubmission.terminatedBySystem = true;
          existingSubmission.terminationReason = 'Tab Switch Detected';
          existingSubmission.submittedEarly = true;
          await existingSubmission.save();
        }
      }
    }

    const totalScore = mcqScore + codingScore;

    const examResult = await ExamResult.findOneAndUpdate(
      { userId: req.user._id, examId },
      {
        userId: req.user._id,
        examId,
        mcqScore,
        codingScore,
        totalScore,
        tabSwitch: true,
        terminatedBySystem: true,
        terminationReason: 'Tab Switch Detected',
        submittedEarly: true,
        status: 'auto_submitted',
        submittedAt: new Date()
      },
      { upsert: true, new: true }
    );

    res.json({
      message: 'Exam force submitted due to tab switch',
      result: examResult
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const finalSubmit = async (req, res) => {
  try {
    const examId = req.params.id;

    const examResult = await ExamResult.findOne({
      userId: req.user._id,
      examId
    });

    if (!examResult) {
      return res.status(404).json({ message: 'Exam result not found' });
    }

    if (examResult.status !== 'in_progress') {
      return res.status(400).json({ message: 'Exam already submitted' });
    }

    examResult.status = 'submitted';
    examResult.submittedAt = new Date();
    await examResult.save();

    res.json({
      message: 'Exam submitted successfully',
      result: examResult
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getMyResults = async (req, res) => {
  try {
    const results = await ExamResult.find({ userId: req.user._id })
      .populate('examId', 'title')
      .sort({ submittedAt: -1 });

    res.json({ results });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getExamResult = async (req, res) => {
  try {
    const result = await ExamResult.findOne({
      userId: req.user._id,
      examId: req.params.id
    })
      .populate('examId', 'title')
      .populate('mcqSubmissionId')
      .populate('codingSubmissions');

    if (!result) {
      return res.status(404).json({ message: 'Result not found' });
    }

    res.json({ result });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

async function updateExamResult(userId, examId) {
  const mcqSubmission = await MCQSubmission.findOne({ userId, examId });
  const codingSubmissions = await Submission.find({ userId, examId });

  const mcqScore = mcqSubmission?.score || 0;
  const codingScore = codingSubmissions.reduce((sum, s) => sum + s.score, 0);
  const totalScore = mcqScore + codingScore;

  await ExamResult.findOneAndUpdate(
    { userId, examId },
    {
      mcqScore,
      codingScore,
      totalScore,
      mcqSubmissionId: mcqSubmission?._id,
      codingSubmissions: codingSubmissions.map(s => s._id)
    },
    { upsert: true }
  );
}

module.exports = {
  getExams,
  getExamById,
  submitMCQs,
  submitCode,
  getSubmission,
  forceSubmit,
  finalSubmit,
  getMyResults,
  getExamResult
};
