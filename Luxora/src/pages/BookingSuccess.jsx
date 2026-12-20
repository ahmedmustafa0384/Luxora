import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { bookApi } from "../api/api";

export default function BookingSuccess() {
  const [searchParams] = useSearchParams();
  const [session, setSession] = useState(null);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sessionId = searchParams.get("session_id") || searchParams.get("sessionId");
        if (sessionId) {
          const res = await bookApi.getStripeSession(sessionId);
          const data = res?.data?.session ?? res?.data ?? null;
          if (!cancelled) setSession(data);
        }
      } catch (err) {
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [searchParams]);

  const bookingId = searchParams.get("booking_id") || searchParams.get("bookingId") || "";
  const status = searchParams.get("status") || "";

  return (
    <div className="min-h-screen p-6 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
            Booking {status === "success" ? "Confirmed" : "Pending"}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-300">
            {status === "success"
              ? "Your payment was processed successfully."
              : "Your booking is pending payment. Please complete checkout."}
          </p>

          {session && (
            <div className="mt-6 text-left">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-3">
                Payment Session
              </h2>
              <div className="text-sm text-gray-600 dark:text-gray-300 space-y-1">
                <div><strong>Session ID:</strong> {session.id ?? "—"}</div>
                <div><strong>Status:</strong> {session.payment_status ?? "—"}</div>
                <div><strong>Amount:</strong> ${session.amount_total ? (session.amount_total / 100).toFixed(2) : "—"}</div>
              </div>
            </div>
          )}

          {booking && (
            <div className="mt-6 text-left">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-3">
                Booking Details
              </h2>
              <div className="text-sm text-gray-600 dark:text-gray-300 space-y-1">
                <div><strong>Booking ID:</strong> {booking._id ?? booking.id ?? "—"}</div>
                <div><strong>Room:</strong> {booking.roomNumber ?? booking.room?.roomNumber ?? "—"}</div>
                <div><strong>Check-in:</strong> {booking.checkIn ? new Date(booking.checkIn).toLocaleDateString() : "—"}</div>
                <div><strong>Check-out:</strong> {booking.checkOut ? new Date(booking.checkOut).toLocaleDateString() : "—"}</div>
                <div><strong>Total:</strong> ${booking.totalAmount ?? booking.totalPrice ?? "—"}</div>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/user/me" className="px-4 py-2 bg-coffee text-white rounded hover:bg-gray-800 transition">
              My account
            </Link>
            <Link to="/rooms" className="px-4 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition">
              Browse rooms
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
