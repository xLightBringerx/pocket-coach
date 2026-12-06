const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const BodyProfile = require("../src/models/BodyProfile");
const { describeBody } = require("../src/services/aiService");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const kneeInjury = {
  area: "knee",
  side: "right",
  status: "recovering",
  painLevel: 4,
  avoids: ["deep-squat", "kneeling"],
  cleared: "not-sure",
  restrictions: "No running for 6 weeks",
};

describe("Body and movement profile", () => {
  let client;

  beforeEach(async () => {
    client = await createUser("client");
  });

  const send = (method, body, token = client.token) =>
    request(app)[method]("/api/users/me/body").set("Authorization", `Bearer ${token}`).send(body);

  test("saves it encrypted and reads it back, but never sends it with the user", async () => {
    const saved = await send("put", { consent: true, injuries: [kneeInjury], preferences: ["low-impact"] });
    expect(saved.status).toBe(200);
    expect(saved.body.bodyProfile.injuries[0].area).toBe("knee");
    expect(saved.body.bodyProfile.injuries[0].id).toBeTruthy();
    expect(saved.headers["cache-control"]).toBe("no-store");

    const read = await send("get");
    expect(read.body.bodyProfile.injuries[0].restrictions).toBe("No running for 6 weeks");
    expect(read.body.bodyProfile.consentAt).toBeTruthy();

    // The database only holds scrambled text
    const raw = await BodyProfile.findOne({ user: client.user.id }).lean();
    expect(raw.data).not.toMatch(/knee|running/i);

    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${client.token}`);
    expect(JSON.stringify(me.body)).not.toMatch(/knee|injur/i);
  });

  test("needs consent, and rejects answers that aren't allowed (400)", async () => {
    expect((await send("put", { injuries: [kneeInjury] })).status).toBe(400);
    expect((await send("put", { consent: true, injuries: [{ ...kneeInjury, area: "tail" }] })).status).toBe(400);
    expect((await send("put", { consent: true, injuries: [{ ...kneeInjury, painLevel: 11 }] })).status).toBe(400);
    expect((await send("put", { consent: true, mobility: ["flying"] })).status).toBe(400);
  });

  test('"None" saves empty lists, and Delete removes everything', async () => {
    const none = await send("put", { consent: true });
    expect(none.status).toBe(200);
    expect(none.body.bodyProfile.injuries).toEqual([]);

    expect((await send("delete")).status).toBe(200);
    expect((await send("get")).body.bodyProfile).toBeNull();
    expect(await BodyProfile.countDocuments()).toBe(0);
  });

  test("is for clients only (trainers 403, logged out 401)", async () => {
    const trainer = await createUser("trainer");
    expect((await send("get", undefined, trainer.token)).status).toBe(403);
    expect((await request(app).get("/api/users/me/body")).status).toBe(401);
  });
});

describe("describeBody (what the AI coach is told)", () => {
  test("lists current injuries in detail and healed ones by name only", () => {
    const text = describeBody({
      injuries: [kneeInjury, { area: "ankle-foot", side: "left", status: "healed", notes: "old sprain" }],
      mobility: ["balance"],
      situations: [],
      preferences: ["low-impact"],
    });
    expect(text).toContain("right knee, recovering");
    expect(text).toContain("pain now 4/10");
    expect(text).toContain('"No running for 6 weeks"');
    expect(text).toContain("Past injuries, now healed: left ankle or foot");
    expect(text).not.toContain("old sprain");
    expect(text).toContain("low impact only");
  });

  test("says nothing when there's nothing to say", () => {
    expect(describeBody(null)).toBe("");
    expect(describeBody({ injuries: [], mobility: [], situations: [], preferences: [] })).toBe("");
  });
});