/**
 * Seed data generator for Luxora hotel booking platform.
 * Generates users.json, rooms.json, bookings.json in MongoDB Extended JSON format.
 * Run: node scripts/seed-data.js
 * Then import via MongoDB Compass: Add Data -> Import JSON (or JSON Array).
 */

const fs = require("fs");
const path = require("path");

const COUNT = 25; // records per file (within 20-30 range)

// Deterministic ObjectId generator (24 hex chars)
function oid(index) {
  return String(index).padStart(24, "0");
}

function oidJson(id) {
  return { $oid: id };
}
function dateJson(iso) {
  return { $date: iso };
}

// ---------- Name pools for realistic variety ----------
const firstNames = [
  "Ahmed", "Sara", "Omar", "Layla", "Khalid", "Fatima", "Youssef", "Nour",
  "Mona", "Tarek", "Hana", "Samir", "Rania", "Adel", "Salma", "Hassan",
  "Amira", "Karim", "Leila", "Mahmoud", "Jana", "Rami", "Dina", "Sami", "Mariam"
];
const lastNames = [
  "Mustafa", "Hassan", "Ali", "Salem", "Nour", "Zahra", "Ibrahim", "Mansour",
  "Fayed", "Rashid", "Khalil", "Ghanem", "Haddad", "Zaki", "Farouk", "Nassar",
  "Said", "Wahba", "Eissa", "Bakr", "Shaker", "Qasim", "Tawfik", "Hafez", "Jaber"
];

const domains = ["example.com", "luxora.com", "mail.com", "test.org", "demo.net"];

function randomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Deterministic pseudo-random seed
let seed = 12345;
function seededRandom() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function seededChoice(arr) {
  return arr[Math.floor(seededRandom() * arr.length)];
}

// ---------- Generate Users ----------
const roles = ["guest", "receptionist", "manager", "admin"];
const users = [];
const usedEmails = new Set();

for (let i = 1; i <= COUNT; i++) {
  const first = seededChoice(firstNames);
  const last = seededChoice(lastNames);
  const emailBase = `${first.toLowerCase()}.${last.toLowerCase()}${i}`;
  const email = `${emailBase}@${seededChoice(domains)}`;
  const role = i === 1 ? "admin" : seededChoice(roles);

  users.push({
    _id: oidJson(oid(i)),
    name: `${first} ${last}`,
    email,
    password: "$2a$10$hashedpasswordplaceholder",
    role,
    createdAt: dateJson(`2025-${String(randomInt(1, 12)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
    updatedAt: dateJson(`2025-${String(randomInt(1, 12)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
  });
}

// ---------- Generate Rooms ----------
const roomTypes = ["single", "double", "suite", "deluxe"];
const roomStatuses = ["available", "booked", "maintenance"];
const allAmenities = ["wifi", "breakfast", "airConditioning", "tv", "minibar", "balcony"];

const rooms = [];
const usedRoomNumbers = new Set();

for (let i = 1; i <= COUNT; i++) {
  let roomNumber;
  do {
    roomNumber = String(randomInt(101, 999));
  } while (usedRoomNumbers.has(roomNumber));
  usedRoomNumbers.add(roomNumber);

  const type = seededChoice(roomTypes);
  const maxOccupancy = type === "single" ? 1 : type === "double" ? 2 : type === "suite" ? 4 : 2;
  const price = type === "single" ? randomInt(100, 200) : type === "double" ? randomInt(180, 300) : type === "suite" ? randomInt(350, 550) : randomInt(250, 400);
  const status = seededChoice(roomStatuses);
  const amenityCount = randomInt(2, 4);
  const amenities = [];
  const shuffled = [...allAmenities].sort(() => seededRandom() - 0.5);
  for (let a = 0; a < amenityCount; a++) amenities.push(shuffled[a]);

  rooms.push({
    _id: oidJson(oid(100 + i)),
    roomNumber,
    price,
    amenities,
    roomType: type,
    maxOccupancy,
    status,
    rating: Math.round((randomInt(30, 50) / 10) * 10) / 10,
    reviews: [],
    createdAt: dateJson(`2025-${String(randomInt(1, 6)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
    updatedAt: dateJson(`2025-${String(randomInt(1, 6)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
  });
}

// ---------- Generate Bookings ----------
// Ensure no overlapping active bookings on the same room.
// Each booking is checked against existing non-cancelled bookings on the same room
// using the overlap rule: existing.checkIn < newCheckOut && existing.checkOut > newCheckIn.
const bookingStatuses = ["pending_payment", "booked", "checked-in", "checked-out", "cancelled", "failed", "expired"];
const paymentStatuses = ["unpaid", "paid", "refunded"];

const bookings = [];
// Track active (non-cancelled) bookings per room for overlap detection
const roomActiveBookings = {}; // roomId -> [{checkIn, checkOut}]

// Helper: add days to ISO date
function addDays(iso, days) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

// Helper: check if two date ranges overlap
function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

// Base date in the future
const baseDate = new Date("2027-01-15T12:00:00.000Z");

for (let i = 1; i <= COUNT; i++) {
  const user = users[randomInt(0, users.length - 1)];
  const room = rooms[randomInt(0, rooms.length - 1)];

  let nights = randomInt(1, 5);
  let checkInOffset = randomInt(1, 60);
  let checkIn = addDays(baseDate.toISOString(), checkInOffset);
  let checkOut = addDays(checkIn, nights);

  // Try up to 20 times to find non-overlapping dates for this room
  let attempts = 0;
  const existing = roomActiveBookings[room._id.$oid] || [];
  while (attempts < 20) {
    const overlap = existing.some((b) => rangesOverlap(checkIn, checkOut, b.checkIn, b.checkOut));
    if (!overlap) break;
    checkInOffset += nights + 1;
    checkIn = addDays(baseDate.toISOString(), checkInOffset);
    checkOut = addDays(checkIn, nights);
    attempts++;
  }

  // Determine status first so we only track non-cancelled bookings for overlap
  const status = i <= 3 ? "booked" : i <= 5 ? "pending_payment" : i <= 7 ? "checked-in" : i <= 9 ? "checked-out" : i <= 11 ? "cancelled" : i <= 13 ? "expired" : i <= 15 ? "failed" : seededChoice(bookingStatuses);
  const isActive = status !== "cancelled";

  // Only track non-cancelled bookings for overlap prevention
  if (isActive) {
    if (!roomActiveBookings[room._id.$oid]) roomActiveBookings[room._id.$oid] = [];
    roomActiveBookings[room._id.$oid].push({ checkIn: new Date(checkIn), checkOut: new Date(checkOut) });
  }

  bookings.push(makeBooking(i, user, room, checkIn, checkOut, nights, status));
}

function makeBooking(index, user, room, checkIn, checkOut, nights, status) {
  const paymentStatus = status === "cancelled" ? "refunded" : status === "expired" || status === "failed" ? "unpaid" : status === "pending_payment" ? "unpaid" : seededChoice(["paid", "unpaid"]);
  const totalAmount = room.price * nights;

  return {
    _id: oidJson(oid(200 + index)),
    user: oidJson(user._id.$oid),
    room: oidJson(room._id.$oid),
    maxOccupancy: randomInt(1, room.maxOccupancy),
    checkIn: dateJson(checkIn),
    checkOut: dateJson(checkOut),
    status,
    paymentStatus,
    totalAmount,
    nights,
    stripeSessionId: status === "pending_payment" || status === "booked" ? `cs_test_${index}_${oid(index).slice(-6)}` : null,
    paymentIntentId: paymentStatus === "paid" ? `pi_test_${index}_${oid(index).slice(-6)}` : null,
    createdAt: dateJson(`2025-${String(randomInt(1, 6)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
    updatedAt: dateJson(`2025-${String(randomInt(1, 6)).padStart(2, "0")}-${String(randomInt(1, 28)).padStart(2, "0")}T${String(randomInt(8, 18)).padStart(2, "0")}:${String(randomInt(0, 59)).padStart(2, "0")}:00.000Z`),
  };
}

// ---------- Write files ----------
const outDir = path.join(__dirname, "output");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

function writeExtendedJson(filename, data) {
  const json = JSON.stringify(data, null, 2);
  fs.writeFileSync(path.join(outDir, filename), json, "utf8");
  console.log(`Wrote ${filename} (${data.length} records)`);
}

writeExtendedJson("users.json", users);
writeExtendedJson("rooms.json", rooms);
writeExtendedJson("bookings.json", bookings);

console.log("\nDone. Import these files via MongoDB Compass: Add Data -> Import JSON.");
console.log("Output directory:", outDir);
