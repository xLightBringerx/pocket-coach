const request = require("supertest");
const app = require("../src/app");
const db = require("./db");

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const sam = { name: "Sam Tester", email: "sam@test.com", password: "password123" };

describe("Register", () => {
  test("creates a client and never returns the password", async () => {
    const res = await request(app).post("/api/auth/register").send(sam);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe("sam@test.com");
    expect(res.body.user.role).toBe("client");
    expect(res.body.user.password).toBeUndefined();
  });

  test("rejects a duplicate email (409)", async () => {
    await request(app).post("/api/auth/register").send(sam);
    const res = await request(app).post("/api/auth/register").send(sam);
    expect(res.status).toBe(409);
  });

  test("rejects a short password (400)", async () => {
    const res = await request(app).post("/api/auth/register").send({ ...sam, password: "short" });
    expect(res.status).toBe(400);
  });

  test("won't let anyone sign up as an admin (400)", async () => {
    const res = await request(app).post("/api/auth/register").send({ ...sam, role: "admin" });
    expect(res.status).toBe(400);
  });
});

describe("Login and /me", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(sam);
  });

  test("logs in with the right password", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: sam.email, password: sam.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test("rejects a wrong password (401)", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: sam.email, password: "wrongpass1" });
    expect(res.status).toBe(401);
  });

  test("GET /me needs a token (401)", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  test("GET /me returns the logged-in user", async () => {
    const login = await request(app).post("/api/auth/login").send({ email: sam.email, password: sam.password });
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(sam.email);
  });
});