const nodemailer = require('nodemailer');

const isDevOrTest = process.env.NODE_ENV !== 'production';

const sendBookingEmail = async (booking, user, type = 'confirmation') => {
    // Graceful degradation: never crash the server when SMTP credentials are missing.
    const { EMAIL_USER, EMAIL_PASS } = process.env;

    if (!EMAIL_USER || !EMAIL_PASS) {
        if (isDevOrTest) {
            console.log(`[Email Service Simulation] Sending ${type} to ${user.email}`);
            console.log(`Booking ID: ${booking._id}, Amount: ${booking.totalAmount}`);
        }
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
        if (isDevOrTest) {
            console.error("Email sending failed:", error.message);
        } else {
            console.error("Email sending failed:", error);
        }
    }
};

module.exports = { sendBookingEmail };