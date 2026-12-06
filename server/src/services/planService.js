const Plan = require("../models/Plan");
const AppError = require("../utils/AppError");
const aiService = require("./aiService");
const logService = require("./logService");
const bodyService = require("./bodyService");
const { lbsToKg } = require("../utils/units");
const { waterTargetMl } = require("../utils/hydration");
const { SLEEP_GOAL_HOURS } = require("../utils/constants");

// Stops repeated clicks on Regenerate or Check in (each call costs money)
const COOLDOWN_SEC = 60;

const pad = (n) => String(n).padStart(2, "0");

// The Monday of the current week as "YYYY-MM-DD"
function currentWeekStart() {
  const now = new Date();
  const daysSinceMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday);
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

function isCoolingDown(date) {
  return Boolean(date) && Date.now() - new Date(date).getTime() < COOLDOWN_SEC * 1000;
}

// Which check-in adjustments a new plan should be built with
async function findAdjustmentsToApply(userId, existing) {
  if (existing?.checkIn?.adjustments?.length) return [...existing.checkIn.adjustments]; // checked in this week
  if (existing?.appliedAdjustments?.length) return [...existing.appliedAdjustments]; // regenerating: keep them
  const previous = await Plan.findOne({ user: userId, "checkIn.adjustments.0": { $exists: true } }).sort({
    weekStart: -1,
  });
  return previous ? [...previous.checkIn.adjustments] : [];
}

async function generatePlan(user) {
  if (!user.onboardingComplete || !user.profile) {
    throw new AppError("Finish onboarding before generating a plan", 400);
  }

  const weekStart = currentWeekStart();
  const existing = await Plan.findOne({ user: user._id, weekStart });
  if (existing && isCoolingDown(existing.updatedAt)) {
    throw new AppError("You just made a plan. Please wait a minute before making a new one.", 429);
  }

  const adjustments = await findAdjustmentsToApply(user._id, existing);
  const bodyProfile = await bodyService.getMyBody(user._id); // injuries, mobility and so on, or null
  const planData = await aiService.generateWeeklyPlan(user.profile, adjustments, bodyProfile);

  // Create this week's plan or replace it; a new plan starts with no check-in
  return Plan.findOneAndUpdate(
    { user: user._id, weekStart },
    {
      $set: { ...planData, aiModel: aiService.MODEL, appliedAdjustments: adjustments },
      $unset: { checkIn: 1 },
    },
    { returnDocument: "after", upsert: true, runValidators: true }
  );
}

// The newest plan, or null if the user has none yet
function getLatestPlan(userId) {
  return Plan.findOne({ user: userId }).sort({ weekStart: -1 });
}

// The server counts the numbers; the AI only writes the summary and adjustments
function buildStats(plan, logs, profile) {
  const workoutLogs = logs.filter((l) => l.type === "workout");
  const mealLogs = logs.filter((l) => l.type === "meal");
  const waterLogs = logs.filter((l) => l.type === "water");
  const waterDays = new Set(waterLogs.map((l) => l.date)).size;
  const totalWater = waterLogs.reduce((sum, l) => sum + (l.amountMl || 0), 0);
  const trainingDays = plan.days.filter((d) => !d.isRest);
  const mealDays = new Set(mealLogs.map((l) => l.date)).size;
  const sleepLogs = logs.filter((l) => l.type === "sleep");
  const totalSleep = sleepLogs.reduce((sum, l) => sum + (l.sleepHours || 0), 0);

  // Daily average of one number, using only meals where it was filled in
  // (blank boxes mean "don't know", so they don't drag the average down)
  const average = (field) => {
    const known = mealLogs.filter((l) => typeof l[field] === "number");
    const days = new Set(known.map((l) => l.date)).size;
    return days ? Math.round(known.reduce((sum, l) => sum + l[field], 0) / days) : 0;
  };

  return {
    workoutsPlanned: trainingDays.length,
    workoutsDone: new Set(workoutLogs.map((l) => l.date)).size,
    exercisesPlanned: trainingDays.reduce((sum, d) => sum + d.exercises.length, 0),
    exercisesDone: workoutLogs.length,
    mealDaysLogged: mealDays,
    avgCalories: average("calories"),
    avgProteinG: average("proteinG"),
    avgCarbsG: average("carbsG"),
    avgFatG: average("fatG"),
    waterDaysLogged: waterDays,
    avgWaterMl: waterDays ? Math.round(totalWater / waterDays) : 0,
    waterTargetMl: waterTargetMl(profile?.weightKg),
    sleepNightsLogged: sleepLogs.length,
    totalSleepHours: Math.round(totalSleep * 10) / 10,
    avgSleepHours: sleepLogs.length ? Math.round((totalSleep / sleepLogs.length) * 10) / 10 : 0,
    sleepGoalHours: SLEEP_GOAL_HOURS * 7,
  };
}

// Optional weight and body fat from the check-in form. Blank fields are skipped.
function parseBodyStats(body = {}) {
  const stats = {};
  const has = (value) => value !== undefined && value !== null && value !== "";

  if (has(body.weightLbs) || has(body.weightKg)) {
    const weightKg = has(body.weightLbs) ? lbsToKg(Number(body.weightLbs)) : Math.round(Number(body.weightKg) * 10) / 10;
    if (!(weightKg >= 30 && weightKg <= 300)) {
      throw new AppError("Weight must be between 66 and 660 lbs (30 to 300 kg)", 400);
    }
    stats.weightKg = weightKg;
  }

  if (has(body.bodyFatPct)) {
    const bodyFatPct = Math.round(Number(body.bodyFatPct) * 10) / 10;
    if (!(bodyFatPct >= 3 && bodyFatPct <= 70)) {
      throw new AppError("Body fat must be between 3% and 70%", 400);
    }
    stats.bodyFatPct = bodyFatPct;
  }
  return stats;
}

// The most recent earlier check-in that recorded this stat, to show the change
async function previousStat(userId, weekStart, field) {
  const previous = await Plan.findOne({
    user: userId,
    weekStart: { $lt: weekStart },
    [`checkIn.${field}`]: { $exists: true },
  }).sort({ weekStart: -1 });
  return previous ? previous.checkIn[field] : undefined;
}

async function runCheckIn(user, body = {}) {
  const plan = await getLatestPlan(user._id);
  if (!plan) throw new AppError("Build a plan before checking in", 400);
  if (isCoolingDown(plan.checkIn?.createdAt)) {
    throw new AppError("You just checked in. Please wait a minute before trying again.", 429);
  }

  const bodyStats = parseBodyStats(body); // checked before calling the AI
  const logs = await logService.listWeekLogs(user._id, plan.weekStart);
  const stats = { ...buildStats(plan, logs, user.profile), ...bodyStats };

  // Earlier numbers, only so the AI can see the trend (not saved again)
  const trend = {
    previousWeightKg: bodyStats.weightKg ? await previousStat(user._id, plan.weekStart, "weightKg") : undefined,
    previousBodyFatPct: bodyStats.bodyFatPct ? await previousStat(user._id, plan.weekStart, "bodyFatPct") : undefined,
  };
  const bodyProfile = await bodyService.getMyBody(user._id);
  const result = await aiService.generateCheckIn(user.profile, plan, { ...stats, ...trend }, logs, bodyProfile);

  plan.checkIn = { ...stats, ...result, createdAt: new Date() };
  await plan.save();

  // A new weight also updates the profile, so the next plan uses it
  if (bodyStats.weightKg) {
    user.profile.weightKg = bodyStats.weightKg;
    await user.save();
  }
  return { plan, user };
}

module.exports = { generatePlan, getLatestPlan, runCheckIn };