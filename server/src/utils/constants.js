// Fitness goals used by profiles, trainer specialties and services
const GOALS = ["bodybuilding", "athletic", "lifestyle", "weight-loss"];

// Plan days run Monday to Sunday
const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Color themes a user can pick on the Account page ("system" follows the device's light/dark setting)
const THEMES = [
  "default",
  "light",
  "dark",
  "high-contrast",
  "ocean",
  "coastal",
  "orchid",
  "crimson-forest",
  "emerald-gold",
  "silver",
  "gold",
  "galaxy",
  "volt",
  "bordeaux",
  "sunset",
  "cotton-candy",
  "neon",
  "miami-nights",
  "mint-blossom",
  "retro",
  "system",
];

// Sleep goal: 8 hours a night (56 a week). General guidance, not medical advice.
const SLEEP_GOAL_HOURS = 8;

module.exports = { GOALS, WEEK_DAYS, THEMES, SLEEP_GOAL_HOURS };