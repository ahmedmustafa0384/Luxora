const Book = require("../models/booking");
const Room = require("../models/room");
const User = require("../models/user");
const mongoose = require("mongoose");
// Lazy Stripe initialization — returns null if STRIPE_SECRET_KEY is not set,
// so the module loads cleanly in test/standalone without breaking.
const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  return require("stripe")(process.env.STRIPE_SECRET_KEY);
};
const { sendBookingEmail } = require("../services/emailService");

// Helper: Normalize to UTC midnight to avoid timezone shifts
const normalizeDate = (date) => {
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    return d;
};

// Helper: Strict Overlap Check (existing.checkIn < newCheckOut && existing.checkOut > newCheckIn)
// Considers all non-cancelled bookings for the room.
const isRoomAvailable = async (roomId, checkIn, checkOut, excludeBookingId = null, session = null) => {
    const filter = {
        room: roomId,
        status: { $ne: "cancelled" },
        $or: [
            { checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } }
        ]
    };
    if (excludeBookingId) filter._id = { $ne: excludeBookingId };
    const overlap = await Book.findOne(filter).session(session);
    return !overlap;
};

// Helper: Check if any non-cancelled booking for the room is still active
// (checkOut in the future) or overlaps with the given date range, excluding a
// specific booking (e.g. the one being cancelled or deleted).
// Used before releasing a room to "available" on cancel/delete.
const hasActiveBookings = async (roomId, checkIn, checkOut, excludeBookingId = null, session = null) => {
    const now = new Date();
    const filter = {
        room: roomId,
        status: { $ne: "cancelled" },
        $or: [
            { checkOut: { $gt: now } }, // any active booking in the future
            { checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } } // overlapping with cancelled booking
        ]
    };
    if (excludeBookingId) filter._id = { $ne: excludeBookingId };
    const existing = await Book.findOne(filter).session(session);
    return !!existing;
};

// Strict request-body validation for booking create/update
const validateBookingBody = (body, isUpdate = false) => {
    const errors = [];
    const { checkIn, checkOut, guests, roomId, userId, status, maxOccupancy } = body;

    if (!isUpdate) {
        if (!checkIn) errors.push("checkIn is required");
        if (!checkOut) errors.push("checkOut is required");
        if (!guests) errors.push("guests is required");
        if (!roomId) errors.push("roomId is required");
    }

    if (checkIn && checkOut && new Date(checkOut) <= new Date(checkIn)) {
        errors.push("checkOut must be after checkIn");
    }
    if (guests !== undefined && (isNaN(guests) || guests < 1)) {
        errors.push("guests must be a positive number");
    }
    if (maxOccupancy !== undefined && (isNaN(maxOccupancy) || maxOccupancy < 1)) {
        errors.push("maxOccupancy must be a positive number");
    }
    if (roomId !== undefined && !mongoose.Types.ObjectId.isValid(roomId)) {
        errors.push("roomId must be a valid ObjectId");
    }
    if (userId !== undefined && !mongoose.Types.ObjectId.isValid(userId)) {
        errors.push("userId must be a valid ObjectId");
    }
    if (status !== undefined && !["pending_payment", "booked", "checked-in", "checked-out", "cancelled", "failed", "expired"].includes(status)) {
        errors.push("Invalid status");
    }

    return errors;
};

const getRoomAvailability = async (req, res) => {
    try {
        const { roomId } = req.params;
        const bookings = await Book.find({
            room: roomId,
            status: { $in: ["booked", "checked-in", "pending_payment"] },
            checkOut: { $gt: new Date() }
        }).select("checkIn checkOut");
        
        res.status(200).json({ data: bookings });
    } catch (error) {
        res.status(500).json({ message: "Error fetching availability" });
    }
};

const createBooking = async (req, res) => {
    const session = process.env.NODE_ENV === 'test' ? null : await mongoose.startSession();
    try {
        const validationErrors = validateBookingBody(req.body);
        if (validationErrors.length > 0) {
            return res.status(400).json({ message: "Validation error", errors: validationErrors });
        }

        const executeTransaction = async (session) => {
            const requester = req.user;
            let { checkIn, checkOut, guests, roomId, userId } = req.body;

            // Admin-create flow: admins may book on behalf of another user via userId
            let targetUserId = requester._id;
            if (requester.role === "admin" && userId) {
                targetUserId = userId;
                const targetUser = await User.findById(userId).session(session);
                if (!targetUser) throw new Error("Target user not found");
            }

            const startDate = normalizeDate(checkIn);
            const endDate = normalizeDate(checkOut);
            const today = normalizeDate(new Date());

            if (startDate < today) throw new Error("Check-in date cannot be in the past");
            if (endDate <= startDate) throw new Error("Check-out must be after check-in");

            const targetRoom = await Room.findById(roomId).session(session);
            if (!targetRoom) throw new Error("Selected room not found");

            const available = await isRoomAvailable(targetRoom._id, startDate, endDate, null, session);
            if (!available) throw new Error("Room is already booked for these dates");

            const nights = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
            const totalAmount = nights * targetRoom.price;

            // Create booking in pending status
            const newBooking = new Book({
                user: targetUserId,
                room: targetRoom._id,
                checkIn: startDate,
                checkOut: endDate,
                maxOccupancy: guests,
                nights,
                totalAmount,
                status: "pending_payment",
                paymentStatus: "unpaid"
            });

            await newBooking.save({ session });

            // Mark room as booked since it now has an active booking
            await Room.findByIdAndUpdate(targetRoom._id, { status: "booked" }, { session });

            // Stripe Checkout Session (optional — only when STRIPE_SECRET_KEY is set)
            let checkoutSession = null;
            const stripeClient = getStripe();
            if (stripeClient) {
                checkoutSession = await stripeClient.checkout.sessions.create({
                    payment_method_types: ['card'],
                    line_items: [{
                        price_data: {
                            currency: 'usd',
                            product_data: { name: `Room ${targetRoom.roomNumber} - ${targetRoom.roomType}` },
                            unit_amount: targetRoom.price * 100,
                        },
                        quantity: nights,
                    }],
                    mode: 'payment',
                    success_url: `${process.env.CLIENT_URL}/booking-success?session_id={CHECKOUT_SESSION_ID}`,
                    cancel_url: `${process.env.CLIENT_URL}/rooms`,
                    client_reference_id: newBooking._id.toString(),
                    customer_email: requester.email,
                });

                newBooking.stripeSessionId = checkoutSession.id;
                await newBooking.save({ session });
            }
        return { checkoutSession, booking: newBooking, bookingId: newBooking._id.toString() };
        };

        let result;
        if (session) {
            await session.withTransaction(async () => {
                result = await executeTransaction(session);
            });
        } else {
            result = await executeTransaction(null);
        }

        res.status(201).json({ booking: result.booking, url: result.checkoutSession?.url, bookingId: result.bookingId });
    } catch (error) {
        res.status(400).json({ message: error.message || "Booking failed" });
    } finally {
        if (session) session.endSession();
    }
};

// Webhook Handler with strict signature verification & lazy Stripe check
const handleStripeWebhook = async (req, res) => {
    const stripeClient = getStripe();
    if (!stripeClient) {
        return res.status(400).json({ message: "Stripe not configured" });
    }
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        event = stripeClient.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const bookingId = session.client_reference_id;

        const booking = await Book.findById(bookingId).populate("user");
        if (booking && booking.status === "pending_payment") {
            booking.status = "booked";
            booking.paymentStatus = "paid";
            booking.paymentIntentId = session.payment_intent;
            await booking.save();
            
            // Send Confirmation Email
            await sendBookingEmail(booking, booking.user);
        }
    }

    if (event.type === 'checkout.session.expired') {
        const session = event.data.object;
        await Book.findOneAndUpdate(
            { stripeSessionId: session.id, status: "pending_payment" },
            { status: "expired" }
        );
    }

    res.json({ received: true });
};

const getBookings = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;
        const filter = {};
        
        // IDOR Protection: Users see only their bookings unless admin
        if (req.user.role !== "admin") {
            filter.user = req.user._id;
        } else if (req.query.userId) {
            filter.user = req.query.userId;
        }

        if (req.query.status) filter.status = req.query.status;
        if (req.query.q) {
            const q = req.query.q;
            const rooms = await Room.find({ roomNumber: { $regex: q, $options: "i" } }).select("_id");
            filter.$or = [{ room: { $in: rooms.map(r => r._id) } }];
        }

        const [total, docs] = await Promise.all([
            Book.countDocuments(filter),
            Book.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
                .populate("user", "name email")
                .populate("room", "roomNumber roomType price status")
        ]);
        res.status(200).json({ total, data: docs, page, limit });
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};

const getBooking = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid ID" });

        const booking = await Book.findById(id)
            .populate("user", "name email role")
            .populate("room", "roomNumber roomType price status amenities");

        if (!booking) return res.status(404).json({ message: "Booking not found" });

        // IDOR Protection
        if (req.user.role !== "admin" && String(booking.user._id) !== String(req.user._id)) {
            return res.status(403).json({ message: "Access denied" });
        }

        return res.status(200).json({ data: booking });
    } catch (error) {
        return res.status(500).json({ message: "Server error" });
    }
};

const updateBooking = async (req, res) => {
    const session = process.env.NODE_ENV === 'test' ? null : await mongoose.startSession();
    try {
        const validationErrors = validateBookingBody(req.body, true);
        if (validationErrors.length > 0) {
            return res.status(400).json({ message: "Validation error", errors: validationErrors });
        }

        const executeUpdate = async (session) => {
            const { id } = req.params;
            const payload = req.body;

            const booking = await Book.findById(id).session(session);
            if (!booking) throw new Error("Booking not found");

            // IDOR Protection
            if (req.user.role !== "admin" && String(booking.user) !== String(req.user._id)) {
                throw new Error("Unauthorized to update this booking");
            }

            let checkIn = booking.checkIn;
            let checkOut = booking.checkOut;
            let roomId = booking.room;

            if (payload.checkIn || payload.checkOut || payload.roomId) {
                checkIn = payload.checkIn ? normalizeDate(payload.checkIn) : booking.checkIn;
                checkOut = payload.checkOut ? normalizeDate(payload.checkOut) : booking.checkOut;
                roomId = payload.roomId || booking.room;

                if (checkIn >= checkOut) throw new Error("Check-out must be after check-in");

                const available = await isRoomAvailable(roomId, checkIn, checkOut, id, session);
                if (!available) throw new Error("Room is not available for new selected dates");

                booking.checkIn = checkIn;
                booking.checkOut = checkOut;
                booking.room = roomId;
            }

            if (payload.status) booking.status = payload.status;
            if (payload.maxOccupancy) booking.maxOccupancy = payload.maxOccupancy;

            // Recompute nights/totalPrice when dates or room changed
            if (payload.checkIn || payload.checkOut || payload.roomId) {
                const targetRoom = await Room.findById(roomId).session(session);
                if (!targetRoom) throw new Error("Selected room not found");
                booking.nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
                booking.totalAmount = booking.nights * targetRoom.price;
            }

            await booking.save({ session });
        };

        if (session) {
            await session.withTransaction(async () => {
                await executeUpdate(session);
            });
        } else {
            await executeUpdate(null);
        }

        res.status(200).json({ message: "Booking updated" });
    } catch (error) {
        res.status(400).json({ message: error.message });
    } finally {
        if (session) session.endSession();
    }
};

const cancelBooking = async (req, res) => {
    const session = process.env.NODE_ENV === 'test' ? null : await mongoose.startSession();
    try {
        const executeCancel = async (session) => {
            const { id } = req.params;
            const booking = await Book.findById(id).session(session);
            if (!booking) throw new Error("Booking not found");

            // IDOR Protection: Owner or Admin only
            if (req.user.role !== "admin" && String(req.user._id) !== String(booking.user)) {
                throw new Error("Access denied");
            }

            if (booking.status === "cancelled") return;

            booking.status = "cancelled";
            await booking.save({ session });

            // Only release room to available if no other active bookings overlap with its dates
            const room = await Room.findById(booking.room).session(session);
            if (room && room.status === "booked") {
                const active = await hasActiveBookings(booking.room, booking.checkIn, booking.checkOut, booking._id, session);
                if (!active) {
                    room.status = "available";
                    await room.save({ session });
                }
            }
        };

        if (session) {
            await session.withTransaction(async () => {
                await executeCancel(session);
            });
        } else {
            await executeCancel(null);
        }
        res.status(200).json({ message: "Booking cancelled" });
    } catch (error) {
        res.status(400).json({ message: error.message });
    } finally {
        if (session) session.endSession();
    }
};

const deleteBooking = async (req, res) => {
    const session = process.env.NODE_ENV === 'test' ? null : await mongoose.startSession();
    try {
        const executeDelete = async (session) => {
            const { id } = req.params;
            // Hard delete restricted to admins
            if (req.user.role !== "admin") {
                const err = new Error("Admins only");
                err.statusCode = 403;
                throw err;
            }

            const booking = await Book.findById(id).session(session);
            if (!booking) {
                const err = new Error("Booking not found");
                err.statusCode = 404;
                throw err;
            }

            const roomId = booking.room;

            await Book.deleteOne({ _id: id }).session(session);

            // Only release room to available if no other active bookings overlap with its dates
            const room = await Room.findById(roomId).session(session);
            if (room && room.status === "booked") {
                const active = await hasActiveBookings(roomId, booking.checkIn, booking.checkOut, id, session);
                if (!active) {
                    room.status = "available";
                    await room.save({ session });
                }
            }
        };

        if (session) {
            await session.withTransaction(async () => {
                await executeDelete(session);
            });
        } else {
            await executeDelete(null);
        }
        res.status(200).json({ message: "Booking deleted" });
    } catch (error) {
        const status = error.statusCode || 500;
        res.status(status).json({ message: error.message || "Server error" });
    } finally {
        if (session) session.endSession();
    }
};

const getBookingsByRoom = async (req, res) => {
    try {
        const { roomId } = req.params;
        if (req.user.role !== "admin") return res.status(403).json({ message: "Access denied" });
        
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, parseInt(req.query.limit) || 20);
        const skip = (page - 1) * limit;

        const [total, docs] = await Promise.all([
            Book.countDocuments({ room: roomId }),
            Book.find({ room: roomId }).sort({ createdAt: -1 }).skip(skip).limit(limit)
                .populate("user", "name email")
        ]);

        return res.status(200).json({ total, data: docs });
    } catch (error) {
        return res.status(500).json({ message: "Server error" });
    }
};

const getBookingsByUser = async (req, res) => {
    try {
        const { userId } = req.params;
        // IDOR Protection: User can see only their own, unless admin
        if (req.user.role !== "admin" && String(req.user._id) !== String(userId)) {
            return res.status(403).json({ message: "Access denied" });
        }

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, parseInt(req.query.limit) || 50);
        const skip = (page - 1) * limit;

        const [total, docs] = await Promise.all([
            Book.countDocuments({ user: userId }),
            Book.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit)
                .populate("room", "roomNumber roomType price status")
        ]);

        return res.status(200).json({ total, data: docs });
    } catch (error) {
        return res.status(500).json({ message: "Server error" });
    }
};

const getMyBookings = async (req, res) => {
    try {
        const userId = req.user._id;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, parseInt(req.query.limit) || 50);
        const skip = (page - 1) * limit;

        const [total, docs] = await Promise.all([
            Book.countDocuments({ user: userId }),
            Book.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit)
                .populate("room", "roomNumber roomType price status")
        ]);

        return res.status(200).json({ total, data: docs });
    } catch (error) {
        return res.status(500).json({ message: "Server error" });
    }
};

// Fetch a Stripe checkout session by ID (lazy Stripe client; returns null if not configured)
const handleStripeSession = async (req, res) => {
        try {
            const { sessionId } = req.params;
            const stripeClient = getStripe();
            if (!stripeClient) {
                return res.status(200).json({ session: null, message: "Stripe not configured" });
            }
            const session = await stripeClient.checkout.sessions.retrieve(sessionId);
            return res.status(200).json({ session });
        } catch (error) {
            return res.status(500).json({ message: "Server error" });
        }
};

const AuditLog = require("../models/auditLog");

const recordPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason, idempotencyKey } = req.body;
    if (!["pay", "refund"].includes(action)) {
      return res.status(400).json({ message: "action must be 'pay' or 'refund'" });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: "reason is required" });
    }
    if (!idempotencyKey) {
      return res.status(400).json({ message: "idempotencyKey is required" });
    }
    // idempotency check
    const existing = await AuditLog.findOne({ idempotencyKey });
    if (existing) {
      return res.status(200).json({ message: "Already processed", audit: existing });
    }
    const booking = await require("../models/booking").findById(id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });

    const fromStatus = booking.paymentStatus;
    let toStatus = fromStatus;
    if (action === "pay") {
      if (booking.paymentStatus === "paid") {
        return res.status(409).json({ message: "Already paid" });
      }
      toStatus = "paid";
      booking.paymentStatus = "paid";
      if (booking.status === "pending_payment") booking.status = "booked";
    } else {
      if (booking.paymentStatus !== "paid") {
        return res.status(409).json({ message: "Cannot refund unpaid booking" });
      }
      toStatus = "refunded";
      booking.paymentStatus = "refunded";
      booking.status = "cancelled";
    }
    await booking.save();

    const audit = await AuditLog.create({
      entity: "booking",
      entityId: booking._id,
      action: action === "pay" ? "manual_payment" : "refund",
      fromStatus,
      toStatus,
      reason,
      performedBy: req.user._id,
      idempotencyKey,
    });

    res.status(200).json({ message: "Payment recorded", booking, audit });
  } catch (error) {
    console.error("recordPayment error", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
    createBooking,
    getBookings,
    getBooking,
    updateBooking,
    cancelBooking,
    deleteBooking,
    getBookingsByRoom,
    getBookingsByUser,
    getMyBookings,
    getRoomAvailability,
    handleStripeWebhook,
    handleStripeSession,
    recordPayment,
};