
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "User"
    },
    userName: {
      type: String,
      default: "Cricket Fan"
    },
    matchId: {
      type: String,
      required: true
    },
    predictedRuns: {
      type: String,
      required: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Prediction", predictionSchema);
