const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const trainerRoutes = require("./routes/trainerRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const userRoutes = require("./routes/userRoutes");
const planRoutes = require("./routes/planRoutes");
const logRoutes = require("./routes/logRoutes");
const { blockMongoOperators, authLimiter, apiLimiter } = require("./middleware/security");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

// Render sits in front of our app, so trust it to pass on each visitor's real address (rate limits need this)
app.set("trust proxy", 1);

app.use(helmet()); // standard security headers

// CLIENT_URL can list several addresses: "http://localhost:5173,https://pocket-coach.vercel.app"
const allowedOrigins = (process.env.CLIENT_URL || "").split(",").map((url) => url.trim());
app.use(cors({ origin: allowedOrigins }));

app.use(express.json({ limit: "500kb" })); // room for profile photos
app.use(blockMongoOperators);

// Simple route to check the server is alive
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Rate limits
app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/trainers", trainerRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/users", userRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/logs", logRoutes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;