

import { useState, useEffect } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import "./App.css";

// Backend connection
const API =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:5000/api";

const SOCKET_URL = API.replace(/\/api$/, "");

function App() {
  const [showAuth, setShowAuth] = useState(false);
  const [isLogin, setIsLogin] = useState(true);

  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user") || "null")
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [balls, setBalls] = useState([]);
  const [matchError, setMatchError] = useState("");

  const [prediction, setPrediction] = useState("");
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictions, setPredictions] = useState([]);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatMessage, setChatMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [askQuestion, setAskQuestion] = useState("");
  const [askAnswer, setAskAnswer] = useState("");
  const [askError, setAskError] = useState("");
  const [askLoading, setAskLoading] = useState(false);

  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardError, setLeaderboardError] = useState("");

  // Live match connection
  useEffect(() => {
    let socket;
    let cancelled = false;

    const connectLiveMatch = async () => {
      let lastSeq = 0;

      try {
        const response = await axios.get(
          `${API}/matches/demo/balls`
        );

        if (cancelled) return;

        const initialBalls = response.data.balls || [];
        setBalls(initialBalls);

        if (initialBalls.length > 0) {
          lastSeq = initialBalls[initialBalls.length - 1].seq;
        }

        setMatchError("");
      } catch (error) {
        if (cancelled) return;
        setMatchError("Unable to load live match data.");
      }

      if (cancelled) return;

      socket = io(SOCKET_URL, {
        path: "/ws",
        transports: ["websocket"],
        query: {
          matchId: "demo",
          since: String(lastSeq)
        }
      });

      const addBalls = (newBalls) => {
        setBalls((previous) => {
          const ballMap = new Map();

          previous.forEach((ball) =>
            ballMap.set(ball.seq, ball)
          );

          newBalls.forEach((ball) =>
            ballMap.set(ball.seq, ball)
          );

          return Array.from(ballMap.values()).sort(
            (a, b) => a.seq - b.seq
          );
        });

        setMatchError("");
      };

      socket.on("replay", (data) =>
        addBalls(data.balls || [])
      );

      socket.on("ball", (ball) =>
        addBalls([ball])
      );

      socket.on("connect", () => {
        console.log("WebSocket connected successfully!");
      });

      socket.on("connect_error", (error) => {
        console.error(
          "WebSocket connection error:",
          error.message
        );
      });
    };

    connectLiveMatch();

    return () => {
      cancelled = true;

      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  // Match statistics
  const indiaBalls = balls.filter(
    (ball) => ball.innings === 1
  );

  const australiaBalls = balls.filter(
    (ball) => ball.innings === 2
  );

  const getInningsStats = (inningsBalls) => {
    const runs = inningsBalls.reduce(
      (total, ball) => total + (ball.runs || 0),
      0
    );

    const wickets = inningsBalls.filter(
      (ball) => ball.wicket
    ).length;

    const legalBalls = inningsBalls.filter(
      (ball) => ball.legal !== false
    ).length;

    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

    const runRate = legalBalls
      ? (runs / (legalBalls / 6)).toFixed(2)
      : "0.00";

    return {
      runs,
      wickets,
      legalBalls,
      overs,
      runRate
    };
  };

  const india = getInningsStats(indiaBalls);
  const australia = getInningsStats(australiaBalls);

  const latestBall = balls[balls.length - 1];
  const currentInnings = latestBall?.innings || 1;

  const currentTeamBalls =
    currentInnings === 1
      ? indiaBalls
      : australiaBalls;

  const currentOverNumber = latestBall?.over;

  const currentOverBalls = currentTeamBalls.filter(
    (ball) => ball.over === currentOverNumber
  );

  const recentCommentary = [...balls]
    .reverse()
    .slice(0, 10);

  // Login and signup
  const handleAuth = async (e) => {
    e.preventDefault();

    setMessage("");
    setLoading(true);

    try {
      const endpoint = isLogin
        ? "/auth/login"
        : "/auth/signup";

      const response = await axios.post(API + endpoint, {
        ...(isLogin ? {} : { name }),
        email,
        password
      });

      localStorage.setItem(
        "token",
        response.data.token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      setUser(response.data.user);

      setMessage(
        isLogin
          ? "Login successful!"
          : "Account created successfully!"
      );

      setName("");
      setEmail("");
      setPassword("");
      setShowAuth(false);

    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Something went wrong. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
    setPredictions([]);
    setPrediction("");
    setPredictionMessage("");
    setMessage("Logged out successfully.");
  };

  // Fetch predictions
  useEffect(() => {
    const fetchPredictions = async () => {
      const token = localStorage.getItem("token");

      if (!token || !user) {
        setPredictions([]);
        return;
      }

      try {
        const response = await axios.get(
          `${API}/predictions`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        setPredictions(
          response.data.predictions || []
        );

        setPredictionMessage("");

      } catch (error) {
        setPredictionMessage(
          error.response?.data?.message ||
          "Unable to load saved predictions."
        );
      }
    };

    fetchPredictions();
  }, [user]);

  // Leaderboard
  const fetchLeaderboard = async () => {
    try {
      const response = await axios.get(
        `${API}/predictions/leaderboard`
      );

      setLeaderboard(
        response.data.leaderboard || []
      );

      setLeaderboardError("");

    } catch (error) {
      setLeaderboardError(
        error.response?.data?.message ||
        "Unable to load leaderboard."
      );
    }
  };

  useEffect(() => {
    fetchLeaderboard();

    const interval = setInterval(
      fetchLeaderboard,
      10000
    );

    return () => clearInterval(interval);
  }, []);

  // Fan chat
  const fetchChatMessages = async () => {
    try {
      const response = await axios.get(
        `${API}/chat/demo`
      );

      setChatMessages(
        response.data.messages || []
      );

    } catch (error) {
      console.error(
        "Unable to load chat messages:",
        error.message
      );
    }
  };

  useEffect(() => {
    fetchChatMessages();

    const interval = setInterval(
      fetchChatMessages,
      5000
    );

    return () => clearInterval(interval);
  }, []);

  const sendChatMessage = async (e) => {
    e.preventDefault();

    if (!user) {
      setChatMessage(
        "Please login to send a message."
      );
      return;
    }

    if (!chatInput.trim()) {
      setChatMessage(
        "Please enter a message."
      );
      return;
    }

    try {
      setChatLoading(true);
      setChatMessage("");

      const token = localStorage.getItem("token");

      await axios.post(
        `${API}/chat/demo`,
        {
          message: chatInput.trim()
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setChatInput("");
      setChatMessage(
        "Message sent successfully!"
      );

      await fetchChatMessages();

    } catch (error) {
      setChatMessage(
        error.response?.data?.message ||
        "Unable to send message. Try again."
      );
    } finally {
      setChatLoading(false);
    }
  };

  // Ask the Match
  const askTheMatch = async (e) => {
    e.preventDefault();

    if (!askQuestion.trim()) {
      setAskError("Please enter a question.");
      return;
    }

    try {
      setAskLoading(true);
      setAskError("");
      setAskAnswer("");

      const response = await axios.post(
        `${API}/ask`,
        {
          question: askQuestion.trim()
        }
      );

      setAskAnswer(
        response.data.answer || "No answer received."
      );

    } catch (error) {
      setAskError(
        error.response?.data?.message ||
        "Unable to get an AI answer. Please try again."
      );
    } finally {
      setAskLoading(false);
    }
  };

  return (
    <div className="app">
      <nav className="navbar">
        <h1>
          🏏 Krik<span>buzz</span> Live
        </h1>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#score">Live Scores</a>
          <a href="#commentary">Commentary</a>
          <a href="#predictions">Predictions</a>
          <a href="#ask">Ask AI</a>
          <a href="#leaderboard">Leaderboard</a>
          <a href="#chat">Fan Chat</a>

          {user ? (
            <>
              <span className="welcome-user">
                Hi, {user.name}
              </span>

              <button onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setIsLogin(true);
                setMessage("");
                setShowAuth(true);
              }}
            >
              Login
            </button>
          )}
        </div>
      </nav>

      {message && (
        <p className="auth-message">{message}</p>
      )}

      {showAuth && (
        <div className="auth-overlay">
          <div className="auth-box">
            <button
              className="close-auth"
              onClick={() => setShowAuth(false)}
            >
              ✕
            </button>

            <h2>
              {isLogin
                ? "Welcome Back!"
                : "Create Account"}
            </h2>

            <p>
              {isLogin
                ? "Login to Krikbuzz Live"
                : "Join the Krikbuzz cricket community"}
            </p>

            <form onSubmit={handleAuth}>
              {!isLogin && (
                <input
                  type="text"
                  placeholder="Your Name"
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value)
                  }
                  required
                />
              )}

              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                required
              />

              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                required
              />

              <button
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                  ? "Login"
                  : "Sign Up"}
              </button>
            </form>

            <p className="auth-switch">
              {isLogin
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setMessage("");
                }}
              >
                {isLogin ? "Sign Up" : "Login"}
              </button>
            </p>
          </div>
        </div>
      )}

      <main>
        <section className="hero" id="home">
          <p className="live-label">
            ● MATCH CENTRE
          </p>

          <h2>Every Ball. Every Moment.</h2>

          <p>
            Experience cricket like never before.
          </p>
        </section>

        <section className="score-card" id="score">
          <div className="match-heading">
            <span>
              INTERNATIONAL • DEMO MATCH
            </span>

            <span className="live-tag completed-tag">
              COMPLETED
            </span>
          </div>

          <h2>India vs Australia</h2>

          <div className="match-result">
            🏆 India won by 10 runs!

            <p>
              India: 253/4 | Australia: 243/6
            </p>
          </div>

          {matchError ? (
            <p>{matchError}</p>
          ) : (
            <>
              <div className="teams">
                <div>
                  <div className="flag">🇮🇳</div>
                  <h3>INDIA</h3>

                  <strong>
                    {india.runs}/{india.wickets}
                  </strong>

                  <p>{india.overs} Overs</p>
                </div>

                <div className="vs">VS</div>

                <div>
                  <div className="flag">🇦🇺</div>
                  <h3>AUSTRALIA</h3>

                  <strong>
                    {australia.runs}/{australia.wickets}
                  </strong>

                  <p>{australia.overs} Overs</p>
                </div>
              </div>

              <div className="match-info">
                <p>
                  Match Status: <b>Completed</b>
                </p>

                <p>
                  Winner: <b>India</b>
                </p>

                <p>
                  Winning Margin: <b>10 runs</b>
                </p>

                <p>
                  India Run Rate: <b>{india.runRate}</b>
                </p>

                <p>
                  Australia Run Rate: <b>{australia.runRate}</b>
                </p>
              </div>

              <div className="over-section">
                <h3>Recent Balls</h3>

                <div className="balls">
                  {currentOverBalls.map((ball) => (
                    <span key={ball._id || ball.seq}>
                      {ball.wicket ? "W" : ball.runs}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>

        <section className="commentary" id="commentary">
          <h2>
            🏏 Ball-by-Ball Commentary
          </h2>

          {recentCommentary.length === 0 ? (
            <p>
              Waiting for match deliveries...
            </p>
          ) : (
            recentCommentary.map((ball) => (
              <div
                className="comment"
                key={ball._id || ball.seq}
              >
                <b>
                  {ball.innings === 1
                    ? "India"
                    : "Australia"}{" "}
                  • {ball.over}.{ball.ball} Overs
                </b>

                <p>{ball.commentary}</p>
              </div>
            ))
          )}
        </section>

        {/* Predictions - Match Completed */}
        <section
          className="prediction-section"
          id="predictions"
        >
          <h2>🎯 Match Predictions</h2>

          <div className="match-result">
            🏆 Match Completed!

            <p>India won by 10 runs.</p>
          </div>

          <h3>Predictions Closed</h3>

          <p>
            This match has ended. New predictions are no longer accepted.
          </p>

          <h3>
            Submitted Predictions: {predictions.length}
          </h3>

          {predictions.length === 0 ? (
            <p>No predictions submitted yet.</p>
          ) : (
            predictions.map((item) => (
              <p key={item._id}>
                {item.userName} predicted{" "}
                {item.predictedRuns} runs
              </p>
            ))
          )}
        </section>

        {/* Ask the Match */}
        <section className="ask-section" id="ask">
          <h2>🤖 Ask the Match</h2>

          <p>
            Ask AI anything about the India vs Australia match!
          </p>

          <form onSubmit={askTheMatch}>
            <textarea
              placeholder="Example: How is India performing in this match?"
              value={askQuestion}
              maxLength={500}
              onChange={(e) =>
                setAskQuestion(e.target.value)
              }
              rows={3}
            />

            <button
              type="submit"
              disabled={askLoading}
            >
              {askLoading ? "Thinking..." : "Ask AI"}
            </button>
          </form>

          {askError && (
            <p className="ask-error">{askError}</p>
          )}

          {askAnswer && (
            <div className="ask-answer">
              <h3>AI Answer</h3>
              <p>{askAnswer}</p>
            </div>
          )}
        </section>

        {/* Leaderboard */}
        <section
          className="leaderboard-section"
          id="leaderboard"
        >
          <h2>🏆 Prediction Leaderboard</h2>

          <p>
            Top cricket fans ranked by predictions submitted.
          </p>

          {leaderboardError ? (
            <p>{leaderboardError}</p>
          ) : leaderboard.length === 0 ? (
            <p>
              No predictions on the leaderboard yet.
            </p>
          ) : (
            <div className="leaderboard-list">
              {leaderboard.map((item, index) => (
                <div
                  className="leaderboard-item"
                  key={item._id}
                >
                  <span className="leaderboard-rank">
                    {index + 1}
                  </span>

                  <strong>{item.userName}</strong>

                  <span>
                    {item.totalPredictions} predictions
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={fetchLeaderboard}
          >
            Refresh Leaderboard
          </button>
        </section>

        {/* Fan Chat */}
        <section className="chat-section" id="chat">
          <h2>💬 Fan Chat</h2>

          <p>
            Discuss every match moment with cricket fans!
          </p>

          <div className="chat-messages">
            {chatMessages.length === 0 ? (
              <p>
                No messages yet. Start the conversation!
              </p>
            ) : (
              chatMessages.map((item) => (
                <div
                  className="chat-message"
                  key={item._id}
                >
                  <strong>{item.userName}</strong>

                  <p>{item.message}</p>

                  <small>
                    {item.createdAt
                      ? new Date(
                          item.createdAt
                        ).toLocaleString()
                      : ""}
                  </small>
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendChatMessage}>
            <input
              type="text"
              placeholder="Write your message..."
              value={chatInput}
              maxLength={300}
              onChange={(e) =>
                setChatInput(e.target.value)
              }
            />

            <button
              type="submit"
              disabled={chatLoading}
            >
              {chatLoading ? "Sending..." : "Send"}
            </button>
          </form>

          <p>
            {chatInput.length}/300 characters
          </p>

          {chatMessage && (
            <p className="chat-status">
              {chatMessage}
            </p>
          )}
        </section>

        {/* Features */}
        <section className="features">
          <div>
            🤖
            <h3>Ask the Match</h3>
            <p>
              Ask AI about match statistics.
            </p>
          </div>

          <div>
            🎯
            <h3>Predictions</h3>
            <p>
              View submitted match predictions.
            </p>
          </div>

          <div>
            🏆
            <h3>Leaderboard</h3>
            <p>
              Compete with cricket fans.
            </p>
          </div>

          <div>
            💬
            <h3>Fan Chat</h3>
            <p>
              Discuss every match moment.
            </p>
          </div>
        </section>
      </main>

      <footer>
        © 2026 Krikbuzz Live | Made for Cricket Fans 🏏
      </footer>
    </div>
  );
}

export default App;
