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

async function loginAs(attrs) {
  const user = await createUser(attrs);
  const res = await agent.post("/api/user/login").send({
    email: attrs.email,
    password: attrs.password,
  });
  return { user, token: res.body.token };
}

describe("RBAC: admin routes", () => {
  it("regular user gets 403 on GET /api/user/dashboard", async () => {
    const { token } = await loginAs({
      email: "regular@example.com",
      password: "Password123!",
      role: "guest",
    });
    const res = await agent
      .get("/api/user/dashboard")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("regular user gets 403 on GET /api/user/ (list all users)", async () => {
    const { token } = await loginAs({
      email: "regular2@example.com",
      password: "Password123!",
      role: "guest",
    });
    const res = await agent
      .get("/api/user/")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("admin can access GET /api/user/dashboard", async () => {
    const { token } = await loginAs({
      email: "admin@example.com",
      password: "Password123!",
      role: "admin",
    });
    const res = await agent
      .get("/api/user/dashboard")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it("admin can create a room via POST /api/room/create", async () => {
    const { token } = await loginAs({
      email: "admin3@example.com",
      password: "Password123!",
      role: "admin",
    });
    const res = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ roomNumber: "101", price: 150, roomType: "deluxe" });
    expect(res.status).toBe(201);
    expect(String(res.body.room.roomNumber)).toBe("101");
  });

  it("regular user gets 403 on POST /api/room/create", async () => {
    const { token } = await loginAs({
      email: "regular4@example.com",
      password: "Password123!",
      role: "guest",
    });
    const res = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ roomNumber: "102", price: 150, roomType: "deluxe" });
    expect(res.status).toBe(403);
  });

  it("admin can list all bookings via GET /api/book/", async () => {
    const { token } = await loginAs({
      email: "admin5@example.com",
      password: "Password123!",
      role: "admin",
    });
    const res = await agent
      .get("/api/book/")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBeDefined();
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it("regular user gets 403 on GET /api/book/", async () => {
    const { token } = await loginAs({
      email: "regular6@example.com",
      password: "Password123!",
      role: "guest",
    });
    const res = await agent
      .get("/api/book/")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
