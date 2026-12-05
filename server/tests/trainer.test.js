const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const Category = require("../src/models/Category");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const saveProfile = (token, body) => request(app).put("/api/trainers/me/profile").set(auth(token)).send(body);

describe("Trainer dashboard: profile and weekly hours", () => {
  test("saves the profile and sorts the weekly hours", async () => {
    const { token } = await createUser("trainer");
    const res = await saveProfile(token, {
      bio: "Strength coach",
      specialties: ["athletic"],
      availability: [
        { day: 3, start: "09:00", end: "12:00" },
        { day: 1, start: "13:00", end: "17:00" },
        { day: 1, start: "06:00", end: "10:00" },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.profile.availability.map((b) => `${b.day} ${b.start}`)).toEqual(["1 06:00", "1 13:00", "3 09:00"]);
    expect(res.body.profile.approved).toBe(false); // trainers can't approve themselves
  });

  test("rejects a time block that ends before it starts (400)", async () => {
    const { token } = await createUser("trainer");
    const res = await saveProfile(token, { availability: [{ day: 1, start: "17:00", end: "09:00" }] });
    expect(res.status).toBe(400);
  });

  test("rejects overlapping time blocks on the same day (400)", async () => {
    const { token } = await createUser("trainer");
    const res = await saveProfile(token, {
      availability: [
        { day: 2, start: "09:00", end: "12:00" },
        { day: 2, start: "11:00", end: "14:00" },
      ],
    });
    expect(res.status).toBe(400);
  });

  test("clients can't use trainer pages (403)", async () => {
    const { token } = await createUser("client");
    const res = await saveProfile(token, { bio: "Not a trainer" });
    expect(res.status).toBe(403);
  });
});

describe("Trainer dashboard: services", () => {
  test("a trainer can add, edit and hide their own service, but not someone else's", async () => {
    const category = await Category.create({ name: "Strength" });
    const owner = await createUser("trainer");
    const other = await createUser("trainer");
    await saveProfile(owner.token, { bio: "Owner" });
    await saveProfile(other.token, { bio: "Other" });

    const created = await request(app).post("/api/services").set(auth(owner.token)).send({
      title: "1:1 session",
      description: "Personal training",
      category: category._id,
      durationMin: 60,
      price: 50,
    });
    expect(created.status).toBe(201);
    const id = created.body.service._id;

    const edited = await request(app).put(`/api/services/${id}`).set(auth(owner.token)).send({ price: 55 });
    expect(edited.body.service.price).toBe(55);

    const hidden = await request(app).delete(`/api/services/${id}`).set(auth(owner.token));
    expect(hidden.status).toBe(200);

    const notYours = await request(app).put(`/api/services/${id}`).set(auth(other.token)).send({ price: 1 });
    expect(notYours.status).toBe(403);
  });
});