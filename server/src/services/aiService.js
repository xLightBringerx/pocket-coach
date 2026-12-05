const Anthropic = require("@anthropic-ai/sdk");
const AppError = require("../utils/AppError");
const { EXERCISES, EXERCISE_BY_ID, demoUrl } = require("../data/exercises");
const { cmToFeetInches, kgToLbs } = require("../utils/units");

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const EXERCISE_IDS = EXERCISES.map((exercise) => exercise.id);

// ---------- Shared helpers ----------

// Created on first use, so a missing key can't crash the server at startup
let client;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new AppError("The AI coach isn't set up (missing ANTHROPIC_API_KEY)", 500);
  }
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from .env
  return client;
}

// Sends one request to Claude and returns what it filled into our tool ("form")
async function callTool({ system, tool, content, maxTokens }) {
  let response;
  try {
    response = await getClient().messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      tools: [tool],
      tool_choice: { type: "auto" }, // this model chooses tools itself; the prompt tells it to use ours
      messages: [{ role: "user", content }],
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error("Anthropic API error:", error.status, error.message);
    throw new AppError("The AI coach is unavailable right now. Please try again in a minute.", 502);
  }

  const toolUse = response.content.find((block) => block.type === "tool_use" && block.name === tool.name);
  if (!toolUse) {
    throw new AppError("The AI coach gave an unexpected answer. Please try again.", 502);
  }
  return toolUse.input;
}

// How the client wants their training days handled
function describeDays(profile) {
  if (profile.coachPicksDays) {
    const howMany = profile.daysPerWeek
      ? `${profile.daysPerWeek} days a week`
      : "choose how many days a week suits their goal and experience";
    return `Training days: the client wants you to pick them (${howMany}). Ignore any specific days named in earlier check-in adjustments.`;
  }
  return [
    `Training days per week: ${profile.daysPerWeek}`,
    profile.trainingDays?.length ? `Available training days: ${profile.trainingDays.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function describeClient(profile) {
  const { feet, inches } = cmToFeetInches(profile.heightCm);
  return [
    `Age: ${profile.age}`,
    `Height: ${profile.heightCm} cm (${feet} ft ${inches} in)`,
    `Weight: ${profile.weightKg} kg (${kgToLbs(profile.weightKg)} lbs)`,
    `Training experience: ${profile.experience}`,
    `Goal: ${profile.goal}`,
    describeDays(profile),
    `Diet preference: ${profile.dietPref}`,
  ].join("\n");
}

// Keep a number inside a safe range
function clamp(value, min, max) {
  const number = Math.round(Number(value));
  if (Number.isNaN(number)) return min;
  return Math.min(max, Math.max(min, number));
}

// ---------- Weekly plan ----------

const PLAN_PROMPT = `You are HardLight, an experienced personal trainer and nutrition coach writing a one-week plan inside a fitness app.
Rules:
- Give general fitness and nutrition guidance only. No medical advice or diagnoses, and no supplements beyond protein powder.
- Match the plan to the client's goal, experience and training days per week. Use exactly that many training days; the other days are rest or light recovery.
- If the client wants you to pick their training days, spread them out with rest days between hard sessions. If no number is given, choose one that suits them (usually 3 for people who have never trained or beginners) and say in the summary which days you picked.
- People who have never trained, and beginners, get simple movements, moderate volume and clear form notes.
- Only use exercises from the provided library, by exerciseId.
- Respect the diet preference in the sample meals.
- Calories must be realistic for the client's size and goal, and never below 1,200 per day. These are daily goals for all 7 days, rest days included: keep them the same on rest days (recovery needs the food and water), and include a tip about eating and drinking well on rest days.
- If available training days are listed, put workouts only on those days. Every other day is rest or light recovery.
- If adjustments from last week's check-in are given, apply them.
- Keep notes to one short, encouraging sentence.
Save the plan with the save_weekly_plan tool.`;

// The "form" Claude must fill in. Its answer always comes back in this exact shape.
const PLAN_TOOL = {
  name: "save_weekly_plan",
  description: "Save the client's 7-day workout and nutrition plan.",
  input_schema: {
    type: "object",
    properties: {
      summary: { type: "string", description: "2-3 sentences explaining this week's approach" },
      days: {
        type: "array",
        description: "Exactly 7 days, Monday to Sunday",
        items: {
          type: "object",
          properties: {
            day: { type: "string", enum: DAYS },
            focus: { type: "string", description: "e.g. Upper body, Legs, Rest and recovery" },
            isRest: { type: "boolean" },
            exercises: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  exerciseId: { type: "string", enum: EXERCISE_IDS },
                  sets: { type: "integer" },
                  reps: { type: "string", description: "e.g. 8-10 or 30 sec" },
                  restSec: { type: "integer" },
                  notes: { type: "string" },
                },
                required: ["exerciseId", "sets", "reps", "restSec"],
              },
            },
          },
          required: ["day", "focus", "isRest", "exercises"],
        },
      },
      nutrition: {
        type: "object",
        properties: {
          calories: { type: "integer" },
          proteinG: { type: "integer" },
          carbsG: { type: "integer" },
          fatG: { type: "integer" },
          tips: { type: "array", items: { type: "string" } },
          sampleMeals: {
            type: "array",
            items: {
              type: "object",
              properties: { meal: { type: "string" }, description: { type: "string" } },
              required: ["meal", "description"],
            },
          },
        },
        required: ["calories", "proteinG", "carbsG", "fatG", "tips", "sampleMeals"],
      },
    },
    required: ["summary", "days", "nutrition"],
  },
};

// Check one day of the AI plan: only library exercises, safe numbers
function cleanDay(day, dayName) {
  return {
    day: dayName,
    focus: String(day.focus || (day.isRest ? "Rest and recovery" : "Training")),
    isRest: Boolean(day.isRest),
    exercises: (day.exercises || [])
      .filter((ex) => EXERCISE_BY_ID[ex.exerciseId]) // drop anything not in our library
      .map((ex) => {
        const name = EXERCISE_BY_ID[ex.exerciseId].name;
        return {
          exerciseId: ex.exerciseId,
          name,
          sets: clamp(ex.sets, 1, 10),
          reps: String(ex.reps || "10"),
          restSec: clamp(ex.restSec, 15, 300),
          notes: String(ex.notes || ""),
          demoUrl: demoUrl(name),
        };
      }),
  };
}

// Never trust AI output blindly: check and clean it before saving.
// trainingDays (optional) forces every other day to be a rest day.
function validatePlan(raw, trainingDays = []) {
  if (!raw || !Array.isArray(raw.days) || raw.days.length !== 7 || !raw.nutrition) {
    throw new AppError("The AI coach returned an incomplete plan. Please try again.", 502);
  }

  const days = raw.days.map((day, index) => {
    const dayName = DAYS[index]; // always Monday to Sunday, in order
    // A workout on a day the client can't train becomes a rest day
    if (trainingDays.length && !trainingDays.includes(dayName)) {
      return { day: dayName, focus: "Rest and recovery", isRest: true, exercises: [] };
    }
    return cleanDay(day, dayName);
  });

  const n = raw.nutrition;
  return {
    summary: String(raw.summary || ""),
    days,
    nutrition: {
      calories: clamp(n.calories, 1200, 5000),
      proteinG: clamp(n.proteinG, 40, 400),
      carbsG: clamp(n.carbsG, 0, 800),
      fatG: clamp(n.fatG, 20, 300),
      tips: (n.tips || []).slice(0, 5).map(String),
      sampleMeals: (n.sampleMeals || []).slice(0, 6).map((m) => ({
        meal: String(m.meal || ""),
        description: String(m.description || ""),
      })),
    },
  };
}

async function generateWeeklyPlan(profile, adjustments = []) {
  const library = EXERCISES.map((e) => `- ${e.id}: ${e.name} (${e.category}, ${e.level})`).join("\n");
  const adjustmentText = adjustments.length
    ? `\n\nApply these adjustments from last week's check-in:\n${adjustments.map((a) => `- ${a}`).join("\n")}`
    : "";

  const input = await callTool({
    system: PLAN_PROMPT,
    tool: PLAN_TOOL,
    maxTokens: 8000,
    content: `Create this week's plan for this client.\n\nClient:\n${describeClient(profile)}${adjustmentText}\n\nExercise library:\n${library}\n\nRespond only by calling the save_weekly_plan tool.`,
  });
  return validatePlan(input, profile.trainingDays || []);
}

// ---------- Weekly check-in ----------

const CHECKIN_PROMPT = `You are HardLight reviewing a client's week in a fitness app. Compare their plan with what they actually logged.
Rules:
- Be specific and encouraging, and use the numbers you are given.
- Give 3 to 5 practical adjustments for next week (training days, exercise swaps, calorie or macro changes, habits).
- If little was logged, focus on small, realistic steps to build the habit.
- Sleep: the goal is 8 hours a night. If sleep was logged and averages under 7 hours, plan for recovery next week: fewer hard sessions or a little less volume, plus one practical sleep habit. If short sleep seems to be a regular thing, suggest mentioning it to a doctor. Never shame, and if sleep wasn't logged, don't ask for it.
- A "?" in the meal log means the client didn't know that number. That's fine: don't treat it as zero or ask them to fill it in.
- If weight or body fat is shared, mention the trend calmly and only as it relates to the client's goal. Never shame, never suggest crash diets or eating below 1,200 kcal a day. If body stats aren't shared, don't ask for them.
- General fitness guidance only, no medical advice.
Save the result with the save_check_in tool.`;

const CHECKIN_TOOL = {
  name: "save_check_in",
  description: "Save the weekly check-in: a short summary and specific adjustments for next week's plan.",
  input_schema: {
    type: "object",
    properties: {
      summary: { type: "string", description: "2-3 sentences comparing what was planned with what was done" },
      adjustments: {
        type: "array",
        items: { type: "string" },
        description: "3 to 5 specific, practical changes for next week",
      },
    },
    required: ["summary", "adjustments"],
  },
};

// The optional weight and body fat the client entered at check-in
function describeBodyStats(stats) {
  const parts = [];
  if (stats.weightKg) {
    const change = stats.previousWeightKg ? ` (last check-in: ${stats.previousWeightKg} kg)` : "";
    parts.push(`- Weight now: ${stats.weightKg} kg (${kgToLbs(stats.weightKg)} lbs)${change}`);
  }
  if (stats.bodyFatPct) {
    const change = stats.previousBodyFatPct ? ` (last check-in: ${stats.previousBodyFatPct}%)` : "";
    parts.push(`- Body fat now: ${stats.bodyFatPct}%${change}`);
  }
  return parts.length ? parts.join("\n") : "- Body stats: not shared this week";
}

async function generateCheckIn(profile, plan, stats, logs) {
  const workoutLines =
    logs
      .filter((l) => l.type === "workout")
      .map((l) => `- ${l.date}: ${l.exerciseName}`)
      .join("\n") || "- none logged";
  const mealLines =
    logs
      .filter((l) => l.type === "meal")
      .map(
        (l) =>
          `- ${l.date}: ${l.mealName} (${l.calories ?? "?"} kcal, ${l.proteinG ?? "?"} g protein, ${l.carbsG ?? "?"} g carbs, ${l.fatG ?? "?"} g fat)`
      )
      .join("\n") || "- none logged";

  const input = await callTool({
    system: CHECKIN_PROMPT,
    tool: CHECKIN_TOOL,
    maxTokens: 2000,
    content: [
      `Client:\n${describeClient(profile)}`,
      `This week's plan (week of ${plan.weekStart}):`,
      `- Training days planned: ${stats.workoutsPlanned}`,
      `- Exercises planned: ${stats.exercisesPlanned}`,
      `- Daily targets: ${plan.nutrition.calories} kcal, ${plan.nutrition.proteinG} g protein, ${plan.nutrition.carbsG} g carbs, ${plan.nutrition.fatG} g fat`,
      `What was logged:`,
      `- Days trained: ${stats.workoutsDone}`,
      `- Exercises completed: ${stats.exercisesDone}`,
      `- Days with meals logged: ${stats.mealDaysLogged}`,
      `- Average on logged days: ${stats.avgCalories} kcal, ${stats.avgProteinG} g protein, ${stats.avgCarbsG} g carbs, ${stats.avgFatG} g fat`,
      `- Water: ${stats.waterDaysLogged ? `${stats.avgWaterMl} ml a day on average over ${stats.waterDaysLogged} logged days` : "not logged"} (daily target ${stats.waterTargetMl} ml)`,
      `- Sleep: ${stats.sleepNightsLogged ? `${stats.totalSleepHours} hours over ${stats.sleepNightsLogged} logged nights (average ${stats.avgSleepHours} a night)` : "not logged"} (goal 8 hours a night, ${stats.sleepGoalHours} a week)`,
      describeBodyStats(stats),
      `Workout log:\n${workoutLines}`,
      `Meal log:\n${mealLines}`,
      `Respond only by calling the save_check_in tool.`,
    ].join("\n\n"),
  });

  // Check the AI output before saving it
  const adjustments = (Array.isArray(input.adjustments) ? input.adjustments : [])
    .map((a) => String(a).trim())
    .filter(Boolean)
    .slice(0, 5);
  if (!input.summary || adjustments.length === 0) {
    throw new AppError("The AI coach returned an incomplete check-in. Please try again.", 502);
  }
  return { summary: String(input.summary), adjustments };
}

module.exports = { generateWeeklyPlan, generateCheckIn, validatePlan, MODEL };