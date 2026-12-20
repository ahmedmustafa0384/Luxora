const express = require("express");
const { Router } = express;
const router = Router();
const {
    createBooking,
    getBookings,
    getBooking,
    updateBooking,
    deleteBooking,
    cancelBooking,
    getBookingsByRoom,
    getBookingsByUser,
    getMyBookings,
    handleStripeWebhook,
    handleStripeSession,
} = require("../controllers/booking");
const { isAuth, authorize } = require("../middlewares/auth");

// Stripe webhook requires raw body for signature verification
router.post("/webhook", express.raw({ type: "application/json" }), handleStripeWebhook);

// Regular user creates a booking for themselves
router.post("/", isAuth, createBooking);
// Admin creates a booking on behalf of any user (pass userId in body)
router.post("/admin", isAuth, authorize("admin"), createBooking);
router.get("/my", isAuth, getMyBookings);
router.get("/:id", isAuth, getBooking);
router.get("/", isAuth, authorize("admin"), getBookings);
router.put("/:id", isAuth, authorize("admin"), updateBooking);
router.delete("/:id", isAuth, authorize("admin"), deleteBooking);
router.put("/:id/cancel", isAuth, cancelBooking);
router.get("/stripe/session/:sessionId", isAuth, handleStripeSession);
router.get("/room/:roomId", isAuth, authorize("admin"), getBookingsByRoom);
router.get("/user/:userId", isAuth, authorize("admin"), getBookingsByUser);

module.exports = router;