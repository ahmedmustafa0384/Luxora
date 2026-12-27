const request = require("supertest");
const app = require("../app");
const { connect, closeDatabase, clearDatabase } = require("./setup");
const { createUser, createAdmin } = require("./helpers");
const Booking = require("../models/booking");
const Room = require("../models/room");

let agent;
beforeAll(async () => {
  process.env.MONGODB_URI = "mongodb://localhost:27017/test";
  process.env.JWT_SECRET = "testsecret";
  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  process.env.CLIENT_URL = "http://localhost:3000";
  await connect();
  agent = request(app);
});
afterEach(async () => { await clearDatabase(); });
afterAll(async () => { await closeDatabase(); });

async function login(email, password, role) {
  const u = await (role === "admin" ? createAdmin({ email, password }) : createUser({ email, password, role }));
  const res = await agent.post("/api/user/login").send({ email, password });
  return { user: u, token: res.body.token };
}

async function makeBooking(userId) {
  const room = await new Room({ roomNumber: "101", price: 100, roomType: "single", maxOccupancy: 2, status: "available" }).save();
  const b = await new Booking({
    user: userId, room: room._id, maxOccupancy: 1,
    checkIn: new Date("2027-01-01"), checkOut: new Date("2027-01-03"),
    totalAmount: 200, nights: 2, status: "pending_payment", paymentStatus: "unpaid",
  }).save();
  return b;
}

describe("Payment recording", () => {
  it("401 without token", async () => {
    const res = await agent.post("/api/book/000000000000000000000001/payment").send({ action: "pay", reason: "test", idempotencyKey: "k1" });
    expect(res.status).toBe(401);
  });

  it("403 for non-admin", async () => {
    const { token } = await login("u@example.com", "Password123!", "guest");
    const res = await agent.post("/api/book/000000000000000000000001/payment").set("Authorization", `Bearer ${token}`).send({ action: "pay", reason: "test", idempotencyKey: "k2" });
    expect(res.status).toBe(403);
  });

  it("400 missing reason", async () => {
    const { token } = await login("a@example.com", "Password123!", "admin");
    const res = await agent.post("/api/book/000000000000000000000001/payment").set("Authorization", `Bearer ${token}`).send({ action: "pay", idempotencyKey: "k3" });
    expect(res.status).toBe(400);
  });

  it("success pay then 409 on duplicate pay", async () => {
    const { user, token } = await login("a2@example.com", "Password123!", "admin");
    const b = await makeBooking(user._id);
    const res1 = await agent.post(`/api/book/${b._id}/payment`).set("Authorization", `Bearer ${token}`).send({ action: "pay", reason: "cash", idempotencyKey: "pay-1" });
    expect(res1.status).toBe(200);
    expect(res1.body.booking.paymentStatus).toBe("paid");

    const res2 = await agent.post(`/api/book/${b._id}/payment`).set("Authorization", `Bearer ${token}`).send({ action: "pay", reason: "cash", idempotencyKey: "pay-2" });
    expect(res2.status).toBe(409);
  });

  it("idempotency returns same result", async () => {
    const { user, token } = await login("a3@example.com", "Password123!", "admin");
    const b = await makeBooking(user._id);
    const r1 = await agent.post(`/api/book/${b._id}/payment`).set("Authorization", `Bearer ${token}`).send({ action: "pay", reason: "cash", idempotencyKey: "idem-1" });
    const r2 = await agent.post(`/api/book/${b._id}/payment`).set("Authorization", `Bearer ${token}`).send({ action: "pay", reason: "cash", idempotencyKey: "idem-1" });
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r2.body.message).toBe("Already processed");
  });
});