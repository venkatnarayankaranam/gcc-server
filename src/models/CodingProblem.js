const mongoose = require('mongoose');

const codingProblemSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  statement: {
    type: String,
    required: true
  },
  samples: [{
    input: String,
    output: String
  }],
  hiddenTestcases: [{
    id: String,
    input: String,
    expected: String
  }],
  timeLimitMs: {
    type: Number,
    default: 2000
  },
  memoryLimitMb: {
    type: Number,
    default: 256
  },
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('CodingProblem', codingProblemSchema);
