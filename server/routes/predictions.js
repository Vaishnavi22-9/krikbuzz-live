
const express = require("express");
const jwt = require("jsonwebtoken");
const Prediction = require("../models/Prediction");

const router = express.Router();

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Please login first" });
  }

  try {
    req.user = jwt.verify(
      authHeader.split(" ")[1],
      process.env.JWT_SECRET
    );
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// Submit prediction
router.post("/", verifyToken, async (req, res) => {
  try {
    const { predictedRuns } = req.body;
    const allowed = ["0-3", "4-6", "7-9", "10-12", "13+"];

    if (!allowed.includes(predictedRuns)) {
      return res.status(400).json({ message: "Invalid prediction" });
    }

    const prediction = await Prediction.create({
      userId: req.user.id,
      userName: req.body.userName || "Cricket Fan",
      matchId: "demo",
      predictedRuns
    });

    return res.status(201).json({
      message: "Prediction saved successfully!",
      prediction
    });
  } catch (error) {
    console.error("Prediction save error:", error);
    return res.status(500).json({ message: error.message });
  }
});

// Get logged-in user's predictions
router.get("/", verifyToken, async (req, res) => {
  try {
    const predictions = await Prediction.find({
      userId: req.user.id,
      matchId: "demo"
    }).sort({ createdAt: -1 });

    res.json({ predictions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get leaderboard
router.get("/leaderboard", async (req, res) => {
  try {
    const leaderboard = await Prediction.aggregate([
      { $match: { matchId: "demo" } },
      {
        $group: {
          _id: "$userId",
          userName: { $last: "$userName" },
          totalPredictions: { $sum: 1 }
        }
      },
      { $sort: { totalPredictions: -1, userName: 1 } },
      { $limit: 10 }
    ]);

    res.json({ leaderboard });
  } catch (error) {
    console.error("Leaderboard error:", error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
