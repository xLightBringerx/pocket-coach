const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const Category = require("../src/models/Category");
const Booking = require("../src/models/Booking");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

// "YYYY-MM-DD", some days from today (negative = in the past)
const daysFromToday = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

describe("Clearing past and cancelled bookings", () => {
  test("hides finished bookings from your own list only, and never upcoming ones", async () => {
    // A trainer with one service, and a client
    const category = await Category.create({ name: "Strength" });
    const trainer = await createUser("trainer");
    await request(app).put("/api/trainers/me/profile").set(auth(trainer.token)).send({ bio: "Coach" });
    const { body } = await request(app).post("/api/services").set(auth(trainer.token)).send({
      title: "1:1 session",
      description: "Personal training",
      category: category._id,
      durationMin: 60,
      price: 50,
    });
    const client = await createUser("client");

    const book = (date, status) =>
      Booking.create({
        client: client.user.id,
        trainer: body.service.trainer,
        service: body.service._id,
        date,
        startTime: "09:00",
        endTime: "10:00",
        durationMin: 60,
        price: 50,
        status,
      });
    await book(daysFromToday(-10), "completed");
    await book(daysFromToday(5), "cancelled");
    const upcoming = await book(daysFromToday(5), "confirmed");
    const today = await book(daysFromToday(0), "confirmed"); // today still counts as upcoming

    const cleared = await request(app).patch("/api/bookings/clear-past").set(auth(client.token));
    expect(cleared.status).toBe(200);
    expect(cleared.body.cleared).toBe(2);

    const mine = await request(app).get("/api/bookings/mine").set(auth(client.token));
    expect(mine.body.bookings.map((b) => b._id).sort()).toEqual([String(upcoming._id), String(today._id)].sort());

    // The trainer still sees all four
    const theirs = await request(app).get("/api/bookings/mine").set(auth(trainer.token));
    expect(theirs.body.bookings).toHaveLength(4);
  });

  test("needs you to be logged in (401)", async () => {
    expect((await request(app).patch("/api/bookings/clear-past")).status).toBe(401);
  });
});