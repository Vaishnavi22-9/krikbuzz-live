```javascript
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const authRoutes = require("./routes/auth");

const {
  router: ballRoutes,
  startSimulator,
  setIO
} = require("./routes/balls");

const predictionRoutes = require("./routes/predictions");
const chatRoutes = require("./routes/chat");
const askRoutes = require("./routes/ask");

const Ball = require("./models/Ball");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  path: "/ws",
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", ballRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ask", askRoutes);

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// WebSocket Connection
io.on("connection", async (socket) => {
  try {
    const matchId = socket.handshake.query.matchId || "demo";
    const since = Number(socket.handshake.query.since) || 0;

    console.log("WebSocket connected:", matchId, "since:", since);

    socket.join("match:" + matchId);

    const missedBalls = await Ball.find({
      matchId: matchId,
      seq: { $gt: since }
    }).sort({ seq: 1 });

    socket.emit("replay", {
      balls: missedBalls
    });

  } catch (error) {
    console.error("WebSocket error:", error.message);
  }

  socket.on("disconnect", () => {
    console.log("WebSocket disconnected");
  });
});

// Start Server
async function startServer() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully!");

    setIO(io);

    console.log("Starting ball simulator...");

    await startSimulator();

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, "0.0.0.0", () => {
      console.log("Krikbuzz Live running on port " + PORT);
      console.log("WebSocket path: /ws");
      console.log("Signup route: POST /api/auth/signup");
      console.log("Login route: POST /api/auth/login");
      console.log("Balls: GET /api/matches/demo/balls");
      console.log("Predictions: POST /api/predictions");
      console.log("Chat: GET/POST /api/chat/:matchId");
      console.log("Ask the Match: POST /api/ask");
    });

  } catch (error) {
    console.error("Startup failed:", error);
    process.exit(1);
  }
}

startServer();
```