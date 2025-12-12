const mongoose = require('mongoose');

const mcqSubmissionSchema = new mongoose.Schema({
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
  answers: [{
    mcqId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MCQ'
    },
    selectedIndex: Number
  }],
  score: {
    type: Number,
    default: 0
  },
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

module.exports = mongoose.model('MCQSubmission', mcqSubmissionSchema);
