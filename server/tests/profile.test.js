const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const baseProfile = {
  units: "imperial",
  age: 28,
  heightFt: 5,
  heightIn: 10,
  weightLbs: 180,
  experience: "beginner",
  goal: "lifestyle",
  dietPref: "none",
};

const saveProfile = (token, body) =>
  request(app).put("/api/users/me/profile").set("Authorization", `Bearer ${token}`).send(body);

describe("Training days in the profile", () => {
  test("saves the chosen days in order and counts them", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, trainingDays: ["Friday", "Monday", "Wednesday"] });
    expect(res.status).toBe(200);
    expect(res.body.user.profile.trainingDays).toEqual(["Monday", "Wednesday", "Friday"]);
    expect(res.body.user.profile.daysPerWeek).toBe(3);
  });

  test("needs at least one day (400)", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, trainingDays: [] });
    expect(res.status).toBe(400);
  });

  test("rejects something that isn't a day (400)", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, trainingDays: ["Monday", "Funday"] });
    expect(res.status).toBe(400);
  });
});

describe("Required body stats", () => {
  test("rejects a profile without weight (400)", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, weightLbs: "", trainingDays: ["Monday"] });
    expect(res.status).toBe(400);
  });
});

describe("Let my coach pick", () => {
  test("saves with no days picked, and the coach decides how many", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, coachPicksDays: true, daysPerWeek: "", trainingDays: [] });
    expect(res.status).toBe(200);
    expect(res.body.user.profile.coachPicksDays).toBe(true);
    expect(res.body.user.profile.trainingDays).toEqual([]);
    expect(res.body.user.profile.daysPerWeek).toBeUndefined();
  });

  test("keeps a number of days if the client gives one", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { ...baseProfile, coachPicksDays: true, daysPerWeek: "4" });
    expect(res.status).toBe(200);
    expect(res.body.user.profile.daysPerWeek).toBe(4);
  });
});