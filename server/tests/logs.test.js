const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const MONDAY = "2030-01-07";

describe("Workout and meal logs", () => {
  let client;

  beforeEach(async () => {
    client = await createUser("client");
  });

  const post = (path, body, token = client.token) =>
    request(app).post(`/api/logs/${path}`).set("Authorization", `Bearer ${token}`).send(body);

  test("logs a workout, and ticking it twice doesn't make a duplicate", async () => {
    const first = await post("workout", { date: MONDAY, exerciseId: "goblet-squat" });
    const second = await post("workout", { date: MONDAY, exerciseId: "goblet-squat" });
    expect(first.status).toBe(201);
    expect(second.body.log._id).toBe(first.body.log._id);
  });

  test("rejects an unknown exercise (400)", async () => {
    const res = await post("workout", { date: MONDAY, exerciseId: "moon-jump" });
    expect(res.status).toBe(400);
  });

    test("logs sleep for a night, saving again replaces it, and rejects impossible hours", async () => {
    const first = await post("sleep", { date: MONDAY, hours: 7 });
    expect(first.status).toBe(200);
    expect(first.body.log.sleepHours).toBe(7);

    const again = await post("sleep", { date: MONDAY, hours: 6.5 });
    expect(again.body.log._id).toBe(first.body.log._id); // same night, updated
    expect(again.body.log.sleepHours).toBe(6.5);

    const tooMuch = await post("sleep", { date: MONDAY, hours: 30 });
    expect(tooMuch.status).toBe(400);
  });

  test("logs a meal with carbs and fat", async () => {
    const res = await post("meal", { date: MONDAY, mealName: "Chicken and rice", calories: 650, proteinG: 45, carbsG: 70, fatG: 15 });
    expect(res.status).toBe(201);
    expect(res.body.log.carbsG).toBe(70);
    expect(res.body.log.fatG).toBe(15);
  });

  test("lists only this week's logs", async () => {
    await post("workout", { date: MONDAY, exerciseId: "goblet-squat" });
    await post("meal", { date: MONDAY, mealName: "Oats", calories: 400 });
    await post("meal", { date: "2030-01-14", mealName: "Next week", calories: 400 });
    const res = await request(app)
      .get(`/api/logs?weekStart=${MONDAY}`)
      .set("Authorization", `Bearer ${client.token}`);
    expect(res.status).toBe(200);
    expect(res.body.logs).toHaveLength(2);
  });

  test("a client can't delete someone else's log (404)", async () => {
    const meal = await post("meal", { date: MONDAY, mealName: "Mine", calories: 300 });
    const other = await createUser("client");
    const res = await request(app)
      .delete(`/api/logs/${meal.body.log._id}`)
      .set("Authorization", `Bearer ${other.token}`);
    expect(res.status).toBe(404);
  });

    test("logs any amount of water, down to 1 oz, and rejects silly amounts", async () => {
    const oneOunce = await post("water", { date: MONDAY, amountMl: 30 });
    expect(oneOunce.status).toBe(201);
    expect(oneOunce.body.log.amountMl).toBe(30);
    const tooMuch = await post("water", { date: MONDAY, amountMl: 9000 });
    expect(tooMuch.status).toBe(400);
    const nothing = await post("water", { date: MONDAY, amountMl: 0 });
    expect(nothing.status).toBe(400);
  });

  test("a meal with only a name saves its numbers as unknown, not 0", async () => {
    const res = await post("meal", { date: MONDAY, mealName: "Mystery snack", calories: "" });
    expect(res.status).toBe(201);
    expect(res.body.log.calories).toBeUndefined();
  });

  test("trainers can't use the log (403)", async () => {
    const trainer = await createUser("trainer");
    const res = await post("meal", { date: MONDAY, mealName: "Nope" }, trainer.token);
    expect(res.status).toBe(403);
  });
});