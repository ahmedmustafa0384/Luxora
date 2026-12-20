const mongoose = require("mongoose")
const bookSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Room",
        required: true
    },
    maxOccupancy: {
        type: Number,
        required: true,
        min: 1
    },
    checkIn: {
        type: Date,
        required: true
    },
    checkOut: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ["pending_payment", "booked", "checked-in", "checked-out", "cancelled", "failed", "expired"],
        default: "pending_payment"
    },
    paymentStatus: {
        type: String,
        enum: ["unpaid", "paid", "refunded"],
        default: "unpaid"
    },
    totalAmount: {
        type: Number,
        required: true
    },
    nights: {
        type: Number,
        required: true,
        min: 1
    },
    stripeSessionId: String,
    paymentIntentId: String,
}, { timestamps: true })
module.exports = mongoose.model("Book", bookSchema)
