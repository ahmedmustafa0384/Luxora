const fs = require("fs");

const users = JSON.parse(fs.readFileSync("users.json", "utf8"));
const rooms = JSON.parse(fs.readFileSync("rooms.json", "utf8"));
const bookings = JSON.parse(fs.readFileSync("bookings.json", "utf8"));

const userIds = new Set(users.map((u) => u._id.$oid));
const roomIds = new Set(rooms.map((r) => r._id.$oid));
const roomNumbers = new Set(rooms.map((r) => r.roomNumber));
const roomById = {};
rooms.forEach((r) => { roomById[r._id.$oid] = r; });

console.log("Users:", users.length, "Rooms:", rooms.length, "Bookings:", bookings.length);
console.log("Unique roomNumbers:", roomNumbers.size);

let errors = 0;

// Check unique emails
const emails = new Set();
users.forEach((u) => {
  if (emails.has(u.email)) { console.log("Duplicate email:", u.email); errors++; }
  emails.add(u.email);
});

// Check valid roles
const validRoles = ["guest", "receptionist", "manager", "admin"];
users.forEach((u) => {
  if (!validRoles.includes(u.role)) { console.log("Invalid role:", u.role, "in user", u._id.$oid); errors++; }
});

// Check valid room types
const validRoomTypes = ["single", "double", "suite", "deluxe"];
const validRoomStatuses = ["available", "booked", "maintenance"];
rooms.forEach((r) => {
  if (!validRoomTypes.includes(r.roomType)) { console.log("Invalid roomType:", r.roomType, "in room", r._id.$oid); errors++; }
  if (!validRoomStatuses.includes(r.status)) { console.log("Invalid room status:", r.status, "in room", r._id.$oid); errors++; }
  if (r.maxOccupancy < 1) { console.log("Invalid maxOccupancy:", r.maxOccupancy, "in room", r._id.$oid); errors++; }
});

// Check bookings
const validBookingStatuses = ["pending_payment", "booked", "checked-in", "checked-out", "cancelled", "failed", "expired"];
const validPaymentStatuses = ["unpaid", "paid", "refunded"];

// Track active bookings per room for overlap detection
const roomActiveBookings = {}; // roomId -> [{checkIn, checkOut, status}]

bookings.forEach((b) => {
  // Valid references
  if (!userIds.has(b.user.$oid)) { console.log("Invalid user ref in booking", b._id.$oid); errors++; }
  if (!roomIds.has(b.room.$oid)) { console.log("Invalid room ref in booking", b._id.$oid); errors++; }

  const room = roomById[b.room.$oid];
  if (room) {
    // checkOut > checkIn
    if (new Date(b.checkOut.$date) <= new Date(b.checkIn.$date)) {
      console.log("checkOut <= checkIn in booking", b._id.$oid); errors++;
    }
    // totalAmount = price * nights
    if (b.totalAmount !== room.price * b.nights) {
      console.log("totalAmount mismatch in booking", b._id.$oid, "expected", room.price * b.nights, "got", b.totalAmount); errors++;
    }
    // nights >= 1
    if (b.nights < 1) { console.log("nights < 1 in booking", b._id.$oid); errors++; }
    // maxOccupancy within room limit
    if (b.maxOccupancy > room.maxOccupancy) {
      console.log("maxOccupancy exceeds room limit in booking", b._id.$oid); errors++;
    }
  }

  // Valid statuses
  if (!validBookingStatuses.includes(b.status)) { console.log("Invalid booking status:", b.status, "in booking", b._id.$oid); errors++; }
  if (!validPaymentStatuses.includes(b.paymentStatus)) { console.log("Invalid paymentStatus:", b.paymentStatus, "in booking", b._id.$oid); errors++; }

  // Track for overlap detection (non-cancelled only)
  if (b.status !== "cancelled") {
    if (!roomActiveBookings[b.room.$oid]) roomActiveBookings[b.room.$oid] = [];
    roomActiveBookings[b.room.$oid].push({
      id: b._id.$oid,
      checkIn: new Date(b.checkIn.$date),
      checkOut: new Date(b.checkOut.$date),
      status: b.status,
    });
  }
});

// Check for overlapping active bookings on same room
Object.entries(roomActiveBookings).forEach(([roomId, bookings]) => {
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      const a = bookings[i];
      const b = bookings[j];
      const overlaps = a.checkIn < b.checkOut && a.checkOut > b.checkIn;
      if (overlaps) {
        console.log("OVERLAP: room", roomId, "bookings", a.id, "and", b.id, "overlap");
        errors++;
      }
    }
  }
});

console.log("Validation errors:", errors);
console.log("All validations passed:", errors === 0);
