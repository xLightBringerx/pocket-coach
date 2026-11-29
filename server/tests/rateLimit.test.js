const request = require("supertest");
const app = require("../src/app");
const db = require("./db");

beforeAll(db.connect);
afterAll(db.close);

test("blocks password guessing after 10 failed logins (429)", async () => {
  const attempt = () =>
    request(app).post("/api/auth/login").send({ email: "nobody@test.com", password: "wrongpass1" });

  for (let i = 0; i < 10; i++) {
    const res = await attempt();
    expect(res.status).toBe(401);
  }
  const blocked = await attempt();
  expect(blocked.status).toBe(429);
});