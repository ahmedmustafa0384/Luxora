const { Router } = require("express");
const router = Router();
const { createRoom, getRoom, getRooms, updateRoom, getRoomById, restoreRoom } = require("../controllers/room");
const { isAuth, authorize } = require("../middlewares/auth");

// Use clearer standard routes
router.post("/create", isAuth, authorize("admin"), createRoom);      // POST /api/room/create
router.get("/", isAuth, authorize("admin"), getRooms);               // GET  /api/room?page=1&limit=10
router.get("/:roomNumber", getRoom);              // GET  /api/room/:roomNumber
router.put("/:id", isAuth, authorize("admin"), updateRoom);          // PUT  /api/room/:id

// Admin: fetch room by id
router.get("/id/:id", isAuth, authorize("admin"), getRoomById);

// Admin: restore deleted/removed room
router.post("/:id/restore", isAuth, authorize("admin"), restoreRoom);

module.exports = router;