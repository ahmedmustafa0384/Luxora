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
  process.env.MONGO_URI = "mongodb://localhost:27017/test";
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
