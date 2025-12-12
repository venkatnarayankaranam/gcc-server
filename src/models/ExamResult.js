const mongoose = require('mongoose');

const examResultSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true
  },
  mcqScore: {
    type: Number,
    default: 0
  },
  codingScore: {
    type: Number,
    default: 0
  },
  totalScore: {
    type: Number,
    default: 0
  },
  mcqSubmissionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MCQSubmission'
  },
  codingSubmissions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Submission'
  }],
  tabSwitch: {
    type: Boolean,
    default: false
  },
  terminatedBySystem: {
    type: Boolean,
    default: false
  },
  terminationReason: {
    type: String,
    default: null
  },
  submittedEarly: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['in_progress', 'submitted', 'auto_submitted'],
    default: 'in_progress'
  },
  submittedAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ExamResult', examResultSchema);
