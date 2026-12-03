const request = require("supertest");
const app = require("../src/app");
const db = require("./db");
const { createUser } = require("./helpers");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const saveTheme = (token, theme) =>
  request(app).put("/api/users/me/theme").set("Authorization", `Bearer ${token}`).send({ theme });

describe("Color themes", () => {
  test("saves a theme on the account, for clients and trainers", async () => {
    const client = await createUser("client");
    expect(client.user.theme).toBe("default");
    const res = await saveTheme(client.token, "light");
    expect(res.status).toBe(200);
    expect(res.body.user.theme).toBe("light");

    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${client.token}`);
    expect(me.body.user.theme).toBe("light");

    const trainer = await createUser("trainer");
    expect((await saveTheme(trainer.token, "high-contrast")).status).toBe(200);
  });

  test("rejects a theme that isn't on the list (400)", async () => {
    const { token } = await createUser("client");
    const res = await saveTheme(token, "neon-pink");
    expect(res.status).toBe(400);
  });

  test("needs you to be logged in (401)", async () => {
    const res = await request(app).put("/api/users/me/theme").send({ theme: "light" });
    expect(res.status).toBe(401);
  });
});