const mongoose = require("mongoose");
const { DATE_PATTERN } = require("../utils/time");

const logSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: [DATE_PATTERN, "Date must look like 2026-11-30"] },
    type: { type: String, enum: ["workout", "meal", "water", "sleep"], required: true },

    // Workout entries: which exercise from the plan was done
    exerciseId: { type: String },
    exerciseName: { type: String },

    // Meal entries
    mealName: { type: String, trim: true, maxlength: 100 },
    calories: { type: Number, min: 0, max: 5000 },
    proteinG: { type: Number, min: 0, max: 400 },
    carbsG: { type: Number, min: 0, max: 800 },
    fatG: { type: Number, min: 0, max: 300 },

    // Water entries
    amountMl: { type: Number, min: 1, max: 2000 },

    // Sleep entries: hours slept the night before this date (one per date)
    sleepHours: { type: Number, min: 0.5, max: 16 },
  },
  { timestamps: true }
);

logSchema.index({ user: 1, date: 1 });

module.exports = mongoose.model("Log", logSchema);