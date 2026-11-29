const request = require("supertest");
const app = require("../src/app");
const db = require("./db");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

test("sends security headers and hides that it's Express", async () => {
  const res = await request(app).get("/api/health");
  expect(res.headers["x-content-type-options"]).toBe("nosniff");
  expect(res.headers["x-powered-by"]).toBeUndefined();
});

test("blocks MongoDB operators in a login (400)", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: { $gt: "" }, password: { $gt: "" } });
  expect(res.status).toBe(400);
});

test("rejects a login where the email isn't text (400)", async () => {
  const res = await request(app).post("/api/auth/login").send({ email: 12345, password: "password123" });
  expect(res.status).toBe(400);
});