const request = require("supertest");
const app = require("../app");
const { connect, closeDatabase, clearDatabase } = require("./setup");
const { createUser, createAdmin } = require("./helpers");

let agent;

beforeAll(async () => {
  process.env.MONGODB_URI = "mongodb://localhost:27017/test";
  process.env.JWT_SECRET = "testsecret";
  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  process.env.CLIENT_URL = "http://localhost:3000";
  await connect();
  agent = request(app);
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("Auth: registration", () => {
  it("registers a new user successfully", async () => {
    const res = await agent.post("/api/user/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe("User registered successfully");
  });

  it("rejects missing fields", async () => {
    const res = await agent.post("/api/user/register").send({
      name: "Alice",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("All fields are required");
  });

  it("rejects duplicate email", async () => {
    await createUser({ email: "dup@example.com" });
    const res = await agent.post("/api/user/register").send({
      name: "Alice",
      email: "dup@example.com",
      password: "Password123!",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("User already exists");
  });
});

describe("Auth: login", () => {
  it("logs in a registered user and returns a token", async () => {
    await createUser({ email: "login@example.com", password: "Password123!" });
    const res = await agent.post("/api/user/login").send({
      email: "login@example.com",
      password: "Password123!",
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it("rejects wrong password", async () => {
    await createUser({ email: "wrong@example.com", password: "Password123!" });
    const res = await agent.post("/api/user/login").send({
      email: "wrong@example.com",
      password: "WrongPassword!",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid email or password");
  });

  it("rejects missing credentials", async () => {
    const res = await agent.post("/api/user/login").send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("All fields are required");
  });
});

describe("Auth: Bearer token validation", () => {
  it("rejects requests with missing Authorization header", async () => {
    const res = await agent.get("/api/user/me");
    expect(res.status).toBe(401);
  });

  it("rejects requests with malformed Authorization header", async () => {
    const res = await agent.get("/api/user/me").set("Authorization", "Token abc123");
    expect(res.status).toBe(401);
  });

  it("rejects requests with invalid Bearer token", async () => {
    const res = await agent.get("/api/user/me").set("Authorization", "Bearer invalid.token.here");
    expect(res.status).toBe(401);
  });

  it("accepts valid Bearer token on protected route", async () => {
    const user = await createUser({ email: "bearer@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "bearer@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;
    const res = await agent.get("/api/user/me").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe("bearer@example.com");
  });
});
