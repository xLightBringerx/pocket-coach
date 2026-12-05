const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const Category = require("../src/models/Category");
const { createUser } = require("./helpers");
const Service = require("../src/models/Service");
const Booking = require("../src/models/Booking");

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

describe("Trainer dashboard: deleting services", () => {
  // A trainer with a profile and one service, ready to delete
  async function trainerWithService() {
    const category = await Category.create({ name: "Strength" });
    const trainer = await createUser("trainer");
    await saveProfile(trainer.token, { bio: "Coach" });
    const created = await request(app).post("/api/services").set(auth(trainer.token)).send({
      title: "1:1 session",
      description: "Personal training",
      category: category._id,
      durationMin: 60,
      price: 50,
    });
    return { trainer, service: created.body.service };
  }

  const remove = (token, id) => request(app).delete(`/api/services/${id}/permanent`).set(auth(token));

  test("a service nobody booked is deleted for good", async () => {
    const { trainer, service } = await trainerWithService();
    const res = await remove(trainer.token, service._id);
    expect(res.status).toBe(200);
    expect(await Service.findById(service._id)).toBeNull();
  });

  test("a service with an open booking can't be deleted (409); with only past bookings it's archived", async () => {
    const { trainer, service } = await trainerWithService();
    const client = await createUser("client");
    const booking = await Booking.create({
      client: client.user.id,
      trainer: service.trainer,
      service: service._id,
      date: "2026-11-30",
      startTime: "09:00",
      endTime: "10:00",
      durationMin: 60,
      price: 50,
      status: "confirmed",
    });

    expect((await remove(trainer.token, service._id)).status).toBe(409);

    booking.status = "completed";
    await booking.save();
    expect((await remove(trainer.token, service._id)).status).toBe(200);

    const kept = await Service.findById(service._id);
    expect(kept.isDeleted).toBe(true); // kept for the client's booking history
    const mine = await request(app).get("/api/services/mine").set(auth(trainer.token));
    expect(mine.body.services).toHaveLength(0); // but gone from the trainer's list
  });
});