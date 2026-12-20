const User = require("../models/user");
const bcrypt = require("bcrypt");

async function createUser(attrs = {}) {
  const defaults = {
    name: "Test User",
    email: `test${Date.now()}@example.com`,
    password: "Password123!",
    role: "guest",
  };
  const merged = { ...defaults, ...attrs };
  // Hash password if plain text
  if (merged.password && !merged.password.startsWith("$2b$")) {
    merged.password = await bcrypt.hash(merged.password, 10);
  }
  const user = new User(merged);
  await user.save();
  return user;
}

async function createAdmin(attrs = {}) {
  return createUser({ ...attrs, role: "admin", email: `admin${Date.now()}@example.com` });
}

module.exports = { createUser, createAdmin };
