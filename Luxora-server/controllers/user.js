const User = require("../models/user");
const Booking = require("../models/booking");
const Room = require("../models/room");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
// Register a new user
const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    const allowedRoles = ["guest", "receptionist", "manager", "admin"];
    const userRole = allowedRoles.includes(role) ? role : "guest";
    // validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }
    // Check if user already exists
    const existingUser = await User.find({ email });
    if (existingUser.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }
    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    // Create a new user
    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role: userRole,
    });
    await newUser.save();
    // Generate token consistent with login response shape
    const token = jwt.sign(
      { id: newUser._id, email: newUser.email, role: newUser.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "10d" }
    );
    res.status(201).json({
      message: "User registered successfully",
      token,
      user: { name: newUser.name, email: newUser.email, role: newUser.role },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server error" });
  }
};
// Login a user
const login = async (req, res) => {
  if (!req.body) {
    return res.status(400).json({ message: "No data provided" });
  }
  const { email, password } = req.body;
  try {
    // validate input
    if (!email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    // Generate token
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "10d" }
    );
    res.status(200).json({ token, user: { name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return res.status(500).json({ message: "Server error" });
  }
};
const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const q = req.query.q || "";

    const query = q
      ? {
          $or: [
            { name: { $regex: q, $options: "i" } },
            { email: { $regex: q, $options: "i" } },
          ],
        }
      : {};

    const users = await User.find(query, ["name", "email", "role"])
      .skip((page - 1) * limit)
      .limit(limit);

    const totalUsers = await User.countDocuments(query);

    res.status(200).json({
      message: "Get all users success",
      users,
      totalUsers,
      page,
      limit,
    });
  } catch (error) {
    console.log("errer get all users", error);
    res.status(500).json({ message: "Server error" });
  }
};
const getCorrentUser = async (req, res) => {
  try {
    const user = req.user;
    const userData = await User.findById(user.id, ["name", "email", "role",]);
    const data = {
      name: userData.name,
      email: userData.email,
      role: userData.role,
    }
    res.status(200).json({ message: "get user success", data });
  } catch (error) {
    console.log("errer get user by id", error);
    return res.status(500).json({ message: "Server error" });
  }
};
const updateCorrentUser = async (req, res) => {
  try {
    const user = req.user;
    const { name, password } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    const update = await User.findByIdAndUpdate(user.id, updateData, { new: true });
    if (!update) return res.status(404).json({ message: "User not found" });
    const data = {
      user: {
        name: update.name,
        email: update.email,
        role: update.role,
      },
    };
    res.status(200).json({ message: "User updated successfully", data });
  } catch (error) {
    console.log("errer update user by id", error);
    res.status(500).json({ message: "Server error" });
  }
};
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const userData = await User.findById(id, ["name", "email", "role"]);
    if (!userData) return res.status(404).json({ message: "User not found" });
    const data = {
      id: userData._id,
      name: userData.name,
      email: userData.email,
      role: userData.role,
    };
    res.status(200).json({ message: "get user success", data });
  } catch (error) {
    console.log("error on get user by id", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: change user's role (promote/demote)
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    if (!id || !role) return res.status(400).json({ message: "id and role are required" });
    if (!["user", "receptionist", "admin"].includes(role)) return res.status(400).json({ message: "Invalid role" });

    const updated = await User.findByIdAndUpdate(id, { role }, { new: true }).select("name email role");
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "User role updated", data: updated });
  } catch (error) {
    console.error("updateUserRole error", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin: delete user by id (use params.id). Keep /me for self-delete.
const deleteUserById = async (req, res) => {
  try {
    const { id } = req.params; // admin deletes target user
    if (!id) return res.status(400).json({ message: "id is required" });

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    console.log("error delete user by id", error);
    res.status(500).json({ message: "Server error" });
  }
};
const dashboard = async (req, res) => {
  try {
    const users = await User.countDocuments({});
    const bookings = await Booking.countDocuments({});
    const rooms = await Room.countDocuments({});
    res.status(200).json({
      message: "Dashboard data retrieved successfully",
      data: { users, bookings, rooms },
    });
  } catch (error) {
    console.log("error on get dashboard data", error);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  register,
  login,
  getAllUsers,
  getCorrentUser,
  updateCorrentUser,
  getUserById,
  updateUserRole,
  deleteUserById,
  dashboard
};
