

const express = require("express");
const { GoogleGenAI } = require("@google/genai");
const Ball = require("../models/Ball");

const router = express.Router();

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function generateAnswer(ai, prompt) {
  const models = [
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash"
  ];

  let lastError;

  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`Trying ${model}, attempt ${attempt}`);

        const response = await ai.models.generateContent({
          model,
          contents: prompt
        });

        if (response.text) {
          console.log(`Answer generated using ${model}`);
          return response.text;
        }

        throw new Error("Gemini returned an empty answer.");

      } catch (error) {
        lastError = error;

        const message = String(error.message || "");
        const status = error.status || error.code;

        const temporary =
          [429, 500, 502, 503, 504].includes(Number(status)) ||
          /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(message);

        console.error(`${model} failed:`, message);

        if (!temporary) {
          throw error;
        }

        if (attempt < 2) {
          await sleep(2000);
        }
      }
    }
  }

  throw lastError || new Error("All Gemini models failed.");
}

router.post("/", async (req, res) => {
  try {
    const question = req.body.question;

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        message: "Please enter a question."
      });
    }

    if (question.length > 500) {
      return res.status(400).json({
        message: "Question must be under 500 characters."
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is missing from server .env");
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const balls = await Ball.find({
      matchId: "demo"
    }).sort({ seq: 1 });

    function getStats(innings) {
      const deliveries = balls.filter(
        ball => ball.innings === innings
      );

      const runs = deliveries.reduce(
        (total, ball) => total + (ball.runs || 0),
        0
      );

      const wickets = deliveries.filter(
        ball => ball.wicket
      ).length;

      const legalBalls = deliveries.filter(
        ball => ball.legal !== false
      ).length;

      return {
        runs,
        wickets,
        overs:
          Math.floor(legalBalls / 6) +
          "." +
          (legalBalls % 6)
      };
    }

    const india = getStats(1);
    const australia = getStats(2);

    const australiaHasBatted = balls.some(
      ball => ball.innings === 2
    );

    const matchInfo =
      "India: " + india.runs + "/" + india.wickets +
      " in " + india.overs + " overs.\n" +
      "Australia: " +
      (australiaHasBatted
        ? australia.runs + "/" + australia.wickets +
          " in " + australia.overs + " overs."
        : "Yet to bat.");

    const prompt =
      "You are Krikbuzz Live's cricket assistant. " +
      "Answer clearly using the supplied match statistics. " +
      "Never invent match statistics. If information is missing, say so.\n\n" +
      "Match: India vs Australia\n" +
      matchInfo +
      "\n\nQuestion: " + question;

    console.log("Ask the Match question:", question);

    const answer = await generateAnswer(ai, prompt);

    return res.json({ answer });

  } catch (error) {
    console.error("Ask the Match Gemini error:", {
      message: error.message,
      status: error.status,
      code: error.code
    });

    return res.status(500).json({
      message: "Unable to get an AI answer right now. Please try again."
    });
  }
});

module.exports = router;
