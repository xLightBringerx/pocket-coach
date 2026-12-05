const request = require("supertest");

// Replace only the AI call with a fake answer, so tests are free and fast
jest.mock("../src/services/aiService", () => ({
  ...jest.requireActual("../src/services/aiService"),
  generateCheckIn: jest.fn().mockResolvedValue({ summary: "Solid week.", adjustments: ["Keep it up"] }),
}));

const app = require("../src/app");
const db = require("./db");
const Plan = require("../src/models/Plan");
const { validatePlan } = require("../src/services/aiService");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const workoutDay = { focus: "Full body", isRest: false, exercises: [{ exerciseId: "goblet-squat", sets: 3, reps: "10", restSec: 60 }] };
const nutrition = { calories: 2400, proteinG: 150, carbsG: 250, fatG: 70, tips: [], sampleMeals: [] };

describe("validatePlan and training days", () => {
  test("turns workouts on unavailable days into rest days", () => {
    const raw = { summary: "x", days: DAYS.map(() => workoutDay), nutrition };
    const plan = validatePlan(raw, ["Monday", "Thursday"]);
    const trainingDays = plan.days.filter((d) => !d.isRest).map((d) => d.day);
    expect(trainingDays).toEqual(["Monday", "Thursday"]);
    expect(plan.days[1].exercises).toHaveLength(0);
  });

  test("leaves the plan alone when no training days are given", () => {
    const raw = { summary: "x", days: DAYS.map(() => workoutDay), nutrition };
    expect(validatePlan(raw).days.every((d) => !d.isRest)).toBe(true);
  });
});

describe("Check-in with optional body stats", () => {
  let client;

  beforeEach(async () => {
    client = await createUser("client");
    await request(app)
      .put("/api/users/me/profile")
      .set("Authorization", `Bearer ${client.token}`)
      .send({ units: "imperial", age: 30, heightFt: 5, heightIn: 10, weightLbs: 180, experience: "beginner", goal: "lifestyle", trainingDays: ["Monday"] });
    await Plan.create({
      user: client.user.id,
      weekStart: "2030-01-07",
      days: DAYS.map((day) => ({ day, focus: "Rest", isRest: true, exercises: [] })),
      nutrition,
    });
  });

  const checkIn = (body) =>
    request(app).post("/api/plans/check-in").set("Authorization", `Bearer ${client.token}`).send(body);

  test("works without any body stats", async () => {
    const res = await checkIn({});
    expect(res.status).toBe(200);
    expect(res.body.plan.checkIn.summary).toBe("Solid week.");
    expect(res.body.plan.checkIn.weightKg).toBeUndefined();
  });

  test("saves weight in kg and updates the profile", async () => {
    const res = await checkIn({ weightLbs: 176, bodyFatPct: 18.5 });
    expect(res.status).toBe(200);
    expect(res.body.plan.checkIn.weightKg).toBe(79.8);
    expect(res.body.plan.checkIn.bodyFatPct).toBe(18.5);
    expect(res.body.user.profile.weightKg).toBe(79.8);
  });

    test("totals the week's sleep against the 56-hour goal", async () => {
    const logSleep = (date, hours) =>
      request(app).post("/api/logs/sleep").set("Authorization", `Bearer ${client.token}`).send({ date, hours });
    await logSleep("2030-01-07", 7);
    await logSleep("2030-01-08", 6.5);

    const res = await checkIn({});
    expect(res.status).toBe(200);
    expect(res.body.plan.checkIn.sleepNightsLogged).toBe(2);
    expect(res.body.plan.checkIn.totalSleepHours).toBe(13.5);
    expect(res.body.plan.checkIn.avgSleepHours).toBe(6.8);
    expect(res.body.plan.checkIn.sleepGoalHours).toBe(56);
  });


  test("rejects an impossible body fat number (400)", async () => {
    const res = await checkIn({ bodyFatPct: 95 });
    expect(res.status).toBe(400);
  });
});