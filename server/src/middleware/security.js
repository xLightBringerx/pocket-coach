const rateLimit = require("express-rate-limit");

// True if the data contains a key starting with "$" (a MongoDB operator) at any depth
function hasMongoOperator(value) {
  if (Array.isArray(value)) return value.some(hasMongoOperator);
  if (value && typeof value === "object") {
    return Object.keys(value).some((key) => key.startsWith("$") || hasMongoOperator(value[key]));
  }
  return false;
}

// Rejects requests that try to sneak MongoDB operators like { "$gt": "" } into a query
function blockMongoOperators(req, res, next) {
  if (hasMongoOperator(req.body) || hasMongoOperator(req.query) || hasMongoOperator(req.params)) {
    return res.status(400).json({ message: "Invalid request data" });
  }
  next();
}

// Slows down password guessing: only failed attempts count
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: Number(process.env.AUTH_RATE_LIMIT) || 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please wait 15 minutes and try again." },
});

// A much looser limit for the whole API, to stop floods of requests
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down and try again shortly." },
});

module.exports = { blockMongoOperators, authLimiter, apiLimiter };