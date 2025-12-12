const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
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
  problemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CodingProblem',
    required: true
  },
  language: {
    type: String,
    enum: ['c', 'cpp', 'python', 'java', 'javascript'],
    required: true
  },
  code: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'wrong_answer', 'compile_error', 'runtime_error', 'timeout'],
    default: 'pending'
  },
  score: {
    type: Number,
    default: 0
  },
  results: [{
    id: String,
    stdout: String,
    stderr: String,
    exitCode: Number,
    status: String,
    timeMs: Number,
    memoryKb: Number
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
  submittedAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Submission', submissionSchema);
