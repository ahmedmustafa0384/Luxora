const { Router } = require("express");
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
} = require("../controllers/booking");
const { isAuth, authorize } = require("../middlewares/auth");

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
router.get("/room/:roomId", isAuth, authorize("admin"), getBookingsByRoom);
router.get("/user/:userId", isAuth, authorize("admin"), getBookingsByUser);

module.exports = router;