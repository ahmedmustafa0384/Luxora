const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const mongoose = require("mongoose");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const app = express();
dotenv.config();

// Validate required environment variables on startup
const requiredEnv = ["MONGODB_URI", "JWT_SECRET"];
const missing = requiredEnv.filter((k) => !process.env[k]);
if (missing.length > 0) {
    console.error(`❌ Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
}

const isProduction = process.env.NODE_ENV === "production";

// Set trust proxy before rate limit middlewares
app.set("trust proxy", 1);

// Security Middleware
app.use(helmet());

// Global Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per window
    message: { message: "Too many requests, please try again later." }
});
app.use("/api/", limiter);

// Auth Rate Limiting (Brute-force protection, bypassed in test environment)
const authLimiter = process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 60 * 60 * 1000, // 1 hour
        max: 100, // Limit each IP to 100 attempts per hour
        message: { message: "Too many authentication attempts, please try again after an hour." }
    });

// Middleware
const CLIENT_URL = (process.env.CLIENT_URL || "http://localhost:5173").trim().replace(/\/$/, "");
const ALLOWED_ORIGINS = [
    CLIENT_URL,
    (process.env.CLIENT_URL_PROD || "https://luxora-hotal.vercel.app").trim().replace(/\/$/, ""),
    (process.env.CLIENT_URL_VERCEL || "https://luxora-server.vercel.app").trim().replace(/\/$/, "")
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        if (ALLOWED_ORIGINS.includes(origin)) {
            callback(null, true);
        } else {
            callback(null, false);
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept", "X-Requested-With"]
}));
app.use(express.json({ limit: "10kb" })); // Limit payload size to 10kb

// Database connection
if (process.env.NODE_ENV !== 'test') {
    mongoose
        .connect(process.env.MONGODB_URI)
        .then(() => console.log("✅ MongoDB connected"))
        .catch((err) => {
            console.error("❌ MongoDB error:", err.message);
            // Don't process.exit(1) in test/env where cold start is critical;
            // let the error propagate to the centralized handler instead
            if (isProduction) {
                process.exit(1);
            } else {
                // In dev/test, just log and continue - the error handler will respond
                console.warn("⚠️ MongoDB connection failed but continuing without DB (dev mode only)");
            }
        });
}

// Routes
app.use("/api/user/login", authLimiter);
app.use("/api/user/register", authLimiter);

app.use("/api/room", require("./routes/room"));
app.use("/api/user", require("./routes/user"));
app.use("/api/book", require("./routes/booking"));

// 404 handler for unmatched routes
app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});

// Centralized error handler — does not leak stack traces in production
app.use((err, req, res, next) => {
    console.error(err);
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Server error";
    const response = { message };
    if (!isProduction) {
        response.stack = err.stack;
    }
    res.status(status).json(response);
});

// Start server
if (process.env.NODE_ENV !== 'test') {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
    });
}

module.exports = app;