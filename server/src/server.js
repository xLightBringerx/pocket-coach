require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 4000;

// A short JWT secret is easier to crack. 32+ random characters is the goal.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.warn("Warning: JWT_SECRET is missing or shorter than 32 characters. Use a long random value.");
}

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});