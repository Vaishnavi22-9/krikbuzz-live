const express = require("express");
const jwt = require("jsonwebtoken");
const Chat = require("../models/Chat");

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

// Get chat messages
router.get("/:matchId", async (req, res) => {
  try {
    const messages = await Chat.find({
      matchId: req.params.matchId
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ messages: messages.reverse() });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Send chat message
router.post("/:matchId", verifyToken, async (req, res) => {
  try {
    const message = String(req.body.message || "").trim();

    if (!message || message.length > 300) {
      return res.status(400).json({
        message: "Message must contain 1–300 characters"
      });
    }

    // Basic moderation
    const blockedWords = ["spamword1", "spamword2"];

    if (blockedWords.some(word => message.toLowerCase().includes(word))) {
      return res.status(400).json({
        message: "Your message was blocked by moderation"
      });
    }

    const chat = await Chat.create({
      matchId: req.params.matchId,
      userId: req.user.id,
      userName: req.body.userName || "Cricket Fan",
      message
    });

    res.status(201).json({
      message: "Message sent successfully",
      chat
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;