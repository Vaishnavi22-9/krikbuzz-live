const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      default: "demo"
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    userName: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true,
      maxlength: 300
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Chat", chatSchema);