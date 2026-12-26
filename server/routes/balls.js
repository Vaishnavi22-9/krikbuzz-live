
const express = require("express");
const Ball = require("../models/Ball");

const router = express.Router();

let seq = 0;
let simulatorStarted = false;
let simulatorBusy = false;
let ioInstance = null;
let simulatorTimer = null;

let innings = 1;
let inningsLegalBalls = 0;
let inningsWickets = 0;
let matchFinished = false;

const MAX_OVERS = 20;
const MAX_WICKETS = 10;
const BALLS_PER_INNINGS = MAX_OVERS * 6;

function setIO(io) {
  ioInstance = io;
}

router.get("/:id/balls", async (req, res) => {
  try {
    const since = Number(req.query.since) || 0;

    const balls = await Ball.find({
      matchId: req.params.id,
      seq: { $gt: since }
    }).sort({ seq: 1 });

    res.json({ balls });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Restore simulator state from MongoDB
async function restoreMatchState() {
  const latestBall = await Ball.findOne({
    matchId: "demo"
  }).sort({ seq: -1 });

  if (!latestBall) {
    seq = 0;
    innings = 1;
    inningsLegalBalls = 0;
    inningsWickets = 0;
    matchFinished = false;
    return;
  }

  seq = latestBall.seq;

  innings = latestBall.innings;

  const currentBalls = await Ball.find({
    matchId: "demo",
    innings
  }).sort({ seq: 1 });

  inningsLegalBalls = currentBalls.filter(
    ball => ball.legal !== false
  ).length;

  inningsWickets = currentBalls.filter(
    ball => ball.wicket
  ).length;

  if (
    inningsLegalBalls >= BALLS_PER_INNINGS ||
    inningsWickets >= MAX_WICKETS
  ) {
    if (innings === 1) {
      innings = 2;
      inningsLegalBalls = 0;
      inningsWickets = 0;
    } else {
      matchFinished = true;
    }
  }

  console.log("Restored sequence:", seq);
  console.log("Restored innings:", innings);
  console.log("Restored legal balls:", inningsLegalBalls);
  console.log("Restored wickets:", inningsWickets);
}

async function generateBall() {
  if (matchFinished || simulatorBusy) return;

  simulatorBusy = true;

  try {
    const nextSeq = seq + 1;

    const possibleRuns = [0, 0, 0, 1, 1, 2, 2, 3, 4, 4, 6];

    const runs = possibleRuns[
      Math.floor(Math.random() * possibleRuns.length)
    ];

    const wicket =
      inningsWickets < MAX_WICKETS &&
      Math.random() < 0.045;

    const currentOver = Math.floor(inningsLegalBalls / 6);
    const currentBall = (inningsLegalBalls % 6) + 1;

    const newBall = await Ball.create({
      matchId: "demo",
      seq: nextSeq,
      innings,
      over: currentOver,
      ball: currentBall,
      runs: wicket ? 0 : runs,
      wicket,
      legal: true,
      commentary: wicket
        ? "OUT! A wicket falls!"
        : `${runs} runs scored!`
    });

    seq = nextSeq;
    inningsLegalBalls++;

    if (wicket) {
      inningsWickets++;
    }

    console.log(
      "Innings:",
      innings,
      "Over:",
      `${currentOver}.${currentBall}`,
      "Runs:",
      newBall.runs,
      "Wickets:",
      inningsWickets
    );

    if (ioInstance) {
      ioInstance.to("match:demo").emit("ball", newBall);
    }

    if (
      inningsLegalBalls >= BALLS_PER_INNINGS ||
      inningsWickets >= MAX_WICKETS
    ) {
      console.log("Innings", innings, "completed.");

      if (innings === 1) {
        innings = 2;
        inningsLegalBalls = 0;
        inningsWickets = 0;

        console.log("Australia's innings starting...");
      } else {
        matchFinished = true;

        clearInterval(simulatorTimer);

        console.log("T20 match simulation completed!");
      }
    }
  } catch (error) {
    console.error("Ball simulator error:", error.message);
  } finally {
    simulatorBusy = false;
  }
}

async function startSimulator() {
  if (simulatorStarted) return;

  simulatorStarted = true;

  try {
    await restoreMatchState();

    if (matchFinished) {
      console.log("T20 match already completed.");
      return;
    }

    console.log("Starting ball simulator...");
    console.log("India batting first (unless resuming an existing innings).");

    simulatorTimer = setInterval(generateBall, 3000);
  } catch (error) {
    simulatorStarted = false;
    console.error("Unable to start simulator:", error.message);
  }
}

module.exports = {
  router,
  startSimulator,
  setIO
};