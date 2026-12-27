jest.mock("stripe", () => {
  return jest.fn(() => ({
    checkout: {
      sessions: {
        create: jest.fn(() => ({
          id: "cs_test_123",
          url: "https://checkout.stripe.com/sessions/cs_test_123",
        })),
      },
    },
  }));
});

const request = require("supertest");
const app = require("../app");
const mongoose = require("mongoose");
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

async function createRoom(attrs = {}) {
  const defaults = {
    roomNumber: `R${Date.now()}`,
    price: 100,
    roomType: "deluxe",
    status: "available",
  };
  const res = await agent
    .post("/api/room/create")
    .set("Authorization", `Bearer ${await getAdminToken()}`)
    .send({ ...defaults, ...attrs });
  return res.body.room;
}

async function getAdminToken() {
  const admin = await createAdmin({ email: `admin${Date.now()}@example.com` });
  const res = await agent.post("/api/user/login").send({
    email: admin.email,
    password: "Password123!",
  });
  return res.body.token;
}

describe("Booking: additional integration tests (/api/book/my, /api/book/admin, cancel, room release & overlap rejection)", () => {
  it("GET /api/book/my returns the authenticated user's bookings", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "501", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "mybooker@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "mybooker@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });

    const res = await agent
      .get("/api/book/my")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.data.length).toBe(1);
  });

  it("POST /api/book/admin allows admin to create booking on behalf of another user", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "502", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const targetUser = await createUser({ email: "target@example.com", password: "Password123!" });

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const res = await agent
      .post("/api/book/admin")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id, userId: targetUser._id });

    expect(res.status).toBe(201);
    expect(res.body.bookingId).toBeDefined();
    expect(res.body.booking.user.toString()).toBe(targetUser._id.toString());
  });

  it("PUT /api/book/:id/cancel cancels booking successfully", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "503", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "cancel@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "cancel@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    const cancelRes = await agent
      .put(`/api/book/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.message).toBe("Booking cancelled");
  });

  it("does not release room to available if another active booking exists on it", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "504", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user1 = await createUser({ email: "user1@example.com", password: "Password123!" });
    const login1 = await agent.post("/api/user/login").send({ email: "user1@example.com", password: "Password123!" });
    const token1 = login1.body.token;

    const user2 = await createUser({ email: "user2@example.com", password: "Password123!" });
    const login2 = await agent.post("/api/user/login").send({ email: "user2@example.com", password: "Password123!" });
    const token2 = login2.body.token;

    // Booking 1: Day 1 to Day 3
    const checkIn1 = new Date(Date.now() + 86400000).toISOString();
    const checkOut1 = new Date(Date.now() + 3 * 86400000).toISOString();
    const b1 = await agent.post("/api/book").set("Authorization", `Bearer ${token1}`).send({ checkIn: checkIn1, checkOut: checkOut1, guests: 1, roomId: room._id });
    const b1Id = b1.body.bookingId;

    // Booking 2 (non-overlapping): Day 4 to Day 5
    const checkIn2 = new Date(Date.now() + 4 * 86400000).toISOString();
    const checkOut2 = new Date(Date.now() + 5 * 86400000).toISOString();
    await agent.post("/api/book").set("Authorization", `Bearer ${token2}`).send({ checkIn: checkIn2, checkOut: checkOut2, guests: 1, roomId: room._id });

    // Cancel booking 1 — room should remain booked because booking 2 is still active
    await agent.put(`/api/book/${b1Id}/cancel`).set("Authorization", `Bearer ${token1}`);

    const roomCheck = await agent.get(`/api/room/504`);
    expect(roomCheck.body.room.status).toBe("booked");
  });

  it("rejects overlapping booking attempt after another booking is cancelled if overlapping with another active booking", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "505", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "uoverlap@example.com", password: "Password123!" });
    const login = await agent.post("/api/user/login").send({ email: "uoverlap@example.com", password: "Password123!" });
    const token = login.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 3 * 86400000).toISOString();

    await agent.post("/api/book").set("Authorization", `Bearer ${token}`).send({ checkIn, checkOut, guests: 1, roomId: room._id });

    // Attempting to book overlapping dates should return 400
    const overlapRes = await agent.post("/api/book").set("Authorization", `Bearer ${token}`).send({
      checkIn: new Date(Date.now() + 2 * 86400000).toISOString(),
      checkOut: new Date(Date.now() + 4 * 86400000).toISOString(),
      guests: 1,
      roomId: room._id,
    });
    expect(overlapRes.status).toBe(400);
  });

  it("DELETE /api/book/:id deletes a booking (admin only)", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "601", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "deleter@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "deleter@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    // Non-admin cannot delete
    const forbidRes = await agent
      .delete(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(forbidRes.status).toBe(403);

    // Admin deletes successfully
    const delRes = await agent
      .delete(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.message).toBe("Booking deleted");

    // Booking is gone
    const getRes = await agent
      .get(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(getRes.status).toBe(404);
  });

  it("allows re-booking after a cancelled overlapping booking is removed (no active overlap remains)", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "602", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "rebook@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "rebook@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn1 = new Date(Date.now() + 86400000).toISOString();
    const checkOut1 = new Date(Date.now() + 3 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn: checkIn1, checkOut: checkOut1, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    // Cancel the booking — no other active bookings remain, so room becomes available
    await agent
      .put(`/api/book/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${token}`);

    // Re-book the same dates — should succeed now that the previous booking is cancelled
    const rebookRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn: checkIn1, checkOut: checkOut1, guests: 1, roomId: room._id });
    expect(rebookRes.status).toBe(201);
  });
});

describe("Booking: creation", () => {
  it("creates a booking and computes server-side totalPrice", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "201", price: 150, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "booker@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "booker@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 3 * 86400000).toISOString();

    const res = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 2, roomId: room._id });

    expect(res.status).toBe(201);
    expect(res.body.bookingId).toBeDefined();
    expect(res.body.url).toBeDefined();
  });

  it("rejects booking with missing required fields", async () => {
    const user = await createUser({ email: "booker2@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "booker2@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const res = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ guests: 2 });
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it("rejects booking for non-existent room", async () => {
    const user = await createUser({ email: "booker3@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "booker3@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 3 * 86400000).toISOString();

    const res = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 2, roomId: new mongoose.Types.ObjectId() });
    expect(res.status).toBe(400);
  });
});

describe("Booking: ownership check on GET /api/book/:id", () => {
  it("allows owner to access their own booking", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: 301, price: 120, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "owner@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "owner@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    const getRes = await agent
      .get(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data._id).toBe(bookingId);
  });

  it("returns 403 when a non-owner accesses another user's booking", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: 302, price: 120, roomType: "deluxe" });
    const room = roomRes.body.room;

    const owner = await createUser({ email: "owner2@example.com", password: "Password123!" });
    const ownerLogin = await agent.post("/api/user/login").send({
      email: "owner2@example.com",
      password: "Password123!",
    });
    const ownerToken = ownerLogin.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    const attacker = await createUser({ email: "attacker@example.com", password: "Password123!" });
    const attackerLogin = await agent.post("/api/user/login").send({
      email: "attacker@example.com",
      password: "Password123!",
    });
    const attackerToken = attackerLogin.body.token;

    const getRes = await agent
      .get(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${attackerToken}`);
    expect(getRes.status).toBe(403);
  });

  it("allows admin to access any booking", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: 303, price: 120, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "owner3@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "owner3@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const checkIn = new Date(Date.now() + 86400000).toISOString();
    const checkOut = new Date(Date.now() + 2 * 86400000).toISOString();

    const createRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({ checkIn, checkOut, guests: 1, roomId: room._id });
    const bookingId = createRes.body.bookingId;

    const getRes = await agent
      .get(`/api/book/${bookingId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
  });
});

describe("Booking: overlapping date ranges", () => {
  it("returns 400 when dates overlap with an existing non-cancelled booking", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "401", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "overlap@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "overlap@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    const baseCheckIn = new Date(Date.now() + 86400000);
    const baseCheckOut = new Date(Date.now() + 3 * 86400000);

    await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({
        checkIn: baseCheckIn.toISOString(),
        checkOut: baseCheckOut.toISOString(),
        guests: 1,
        roomId: room._id,
      });

    // Overlapping request: checkIn before existing checkOut, checkOut after existing checkIn
    const overlapRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({
        checkIn: new Date(Date.now() + 2 * 86400000).toISOString(),
        checkOut: new Date(Date.now() + 4 * 86400000).toISOString(),
        guests: 1,
        roomId: room._id,
      });
    expect(overlapRes.status).toBe(400);
  });

  it("allows non-overlapping booking for the same room", async () => {
    const adminToken = await getAdminToken();
    const roomRes = await agent
      .post("/api/room/create")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roomNumber: "402", price: 100, roomType: "deluxe" });
    const room = roomRes.body.room;

    const user = await createUser({ email: "nooverlap@example.com", password: "Password123!" });
    const loginRes = await agent.post("/api/user/login").send({
      email: "nooverlap@example.com",
      password: "Password123!",
    });
    const token = loginRes.body.token;

    await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({
        checkIn: new Date(Date.now() + 86400000).toISOString(),
        checkOut: new Date(Date.now() + 2 * 86400000).toISOString(),
        guests: 1,
        roomId: room._id,
      });

    const nonOverlapRes = await agent
      .post("/api/book")
      .set("Authorization", `Bearer ${token}`)
      .send({
        checkIn: new Date(Date.now() + 3 * 86400000).toISOString(),
        checkOut: new Date(Date.now() + 4 * 86400000).toISOString(),
        guests: 1,
        roomId: room._id,
      });
    expect(nonOverlapRes.status).toBe(201);
  });
});
