const { Router } = require("express");
const {
  register,
  login,
  getAllUsers,
  getCorrentUser,
  deleteUserById,
  updateCorrentUser,
  getUserById,
  updateUserRole,
  dashboard
} = require("../controllers/user");
const { isAuth, authorize } = require("../middlewares/auth");
const router = Router();

// user routes
router.post("/register", register);
router.post("/login", login);
router.get("/me", isAuth, getCorrentUser);
router.put("/me", isAuth, updateCorrentUser);
router.get("/dashboard", isAuth, authorize("admin"), dashboard);
router.get("/:id", isAuth, authorize("admin"), getUserById);
router.put("/:id/role", isAuth, authorize("admin"), updateUserRole);
router.delete("/:id", isAuth, authorize("admin"), deleteUserById);
router.get("/", isAuth, authorize("admin"), getAllUsers);

module.exports = router;
