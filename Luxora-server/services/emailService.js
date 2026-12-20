const nodemailer = require('nodemailer');

const sendBookingEmail = async (booking, user, type = 'confirmation') => {
    // Logic for Nodemailer / SendGrid / Resend
    // Fallback to logging if no credentials provided
    const { STRIPE_SECRET_KEY, EMAIL_USER, EMAIL_PASS } = process.env;

    if (!EMAIL_USER || !EMAIL_PASS) {
        console.log(`[Email Service Simulation] Sending ${type} to ${user.email}`);
        console.log(`Booking ID: ${booking._id}, Amount: ${booking.totalAmount}`);
        return;
    }

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: EMAIL_USER, pass: EMAIL_PASS }
    });

    const mailOptions = {
        from: `"Luxora Hotel" <${EMAIL_USER}>`,
        to: user.email,
        subject: type === 'confirmation' ? 'Booking Confirmed - Luxora' : 'Booking Update',
        html: `
            <h1>Booking Confirmation</h1>
            <p>Dear ${user.name},</p>
            <p>Your booking at Luxora is confirmed!</p>
            <ul>
                <li><strong>Booking ID:</strong> ${booking._id}</li>
                <li><strong>Check-in:</strong> ${booking.checkIn.toDateString()}</li>
                <li><strong>Check-out:</strong> ${booking.checkOut.toDateString()}</li>
                <li><strong>Total Paid:</strong> $${booking.totalAmount}</li>
            </ul>
            <p>We look forward to seeing you!</p>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
    } catch (error) {
        console.error("Email sending failed:", error);
    }
};

module.exports = { sendBookingEmail };