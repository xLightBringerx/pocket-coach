const request = require("supertest");
const app = require("../src/app");

let count = 0;

// Registers a new account and returns its token and user
async function createUser(role = "client") {
  count += 1;
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: `Test ${role} ${count}`, email: `${role}${count}@test.com`, password: "password123", role });
  return { token: res.body.token, user: res.body.user };
}

module.exports = { createUser };