import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/Auth";
import { bookApi } from "../../../api/api";
import Visible from "../../../components/Visible/Visible";
import { 
  FaBed, FaCalendarAlt, FaUser, FaMoneyBillWave, 
  FaCheckCircle, FaTimesCircle, FaArrowLeft, FaTrash, 
  FaClock, FaInfoCircle, FaConciergeBell, FaMapMarkerAlt, FaShieldAlt 
} from "react-icons/fa";

export default function BookingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await bookApi.getBooking(id);
        setBooking(res?.data?.data ?? res?.data);
      } catch (e) {
        console.error(e);
        setError(e?.response?.data?.message || "Failed to load booking");
      } finally { setLoading(false); }
    }
    load();
  }, [id]);

  async function onCancel() {
    if (!confirm("Are you sure you want to cancel this booking?")) return;
    try {
      await bookApi.cancelBooking(id);
      const res = await bookApi.getBooking(id);
      setBooking(res?.data?.data ?? res?.data);
    } catch (e) {
      console.error(e);
      alert("Cancel failed");
    }
  }

  async function onDelete() {
    if (!confirm("Delete this booking? This action cannot be undone.")) return;
    try {
      await bookApi.deleteBooking(id);
      navigate("/dashboard/bookings");
    } catch (e) {
      console.error(e);
      alert("Delete failed");
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-offWhite dark:bg-darkChocolate">
      <div className="animate-pulse flex flex-col items-center gap-4">
        <div className="w-12 h-12 bg-coffee rounded-full"></div>
        <div className="text-coffee font-serif text-xl">Loading Reservation...</div>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-offWhite dark:bg-darkChocolate p-6">
      <div className="bg-white dark:bg-DarkCoffee p-8 rounded-2xl shadow-xl border border-rose-500/20 text-center max-w-md">
        <FaTimesCircle className="text-rose-500 text-5xl mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-chocolate dark:text-offWhite mb-2">Error</h2>
        <p className="text-gray-600 dark:text-gray-400 mb-6">{error}</p>
        <button onClick={() => navigate(-1)} className="px-6 py-2 bg-coffee text-white rounded-xl">Go Back</button>
      </div>
    </div>
  );

  if (!booking) return (
    <div className="min-h-screen flex items-center justify-center bg-offWhite dark:bg-darkChocolate">
      <div className="text-center">
        <FaInfoCircle className="text-coffee text-5xl mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-chocolate dark:text-offWhite">Booking Not Found</h2>
        <button onClick={() => navigate(-1)} className="mt-4 px-6 py-2 bg-coffee text-white rounded-xl">Go Back</button>
      </div>
    </div>
  );

  const isAdmin = user?.role === "admin";
  const isOwner = String(booking.user?._id ?? booking.user) === String(user?._id);

  const statusColors = {
    booked: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    "checked-in": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    "checked-out": "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700",
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-lightGray via-offWhite to-lightGray dark:from-darkChocolate dark:via-chocolate dark:to-darkChocolate transition-colors duration-300">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header with Back Button */}
        <div className="flex items-center justify-between">
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-chocolate dark:text-offWhite hover:text-coffee transition-colors font-medium"
          >
            <FaArrowLeft /> Back to Reservations
          </button>
          <div className="flex gap-3">
            {(isOwner || isAdmin) && booking.status !== "cancelled" && (
              <button 
                onClick={onCancel} 
                className="px-4 py-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-xl hover:bg-amber-500 hover:text-white transition-all text-sm font-semibold"
              >
                Cancel Booking
              </button>
            )}
            {isAdmin && (
              <button 
                onClick={onDelete} 
                className="px-4 py-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl hover:bg-rose-500 hover:text-white transition-all text-sm font-semibold flex items-center gap-2"
              >
                <FaTrash /> Delete
              </button>
            )}
          </div>
        </div>

        {/* Main Booking Card */}
        <Visible direction="up">
          <div className="bg-white dark:bg-DarkCoffee rounded-3xl shadow-2xl overflow-hidden border border-coffee/20">
            {/* Top Banner */}
            <div className="bg-coffee/10 p-6 sm:p-8 border-b border-coffee/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-3xl font-bold text-chocolate dark:text-offWhite font-serif">
                  Reservation Details
                </h1>
                <p className="text-coffee font-mono text-sm mt-1">ID: #{booking._id}</p>
              </div>
              <div className={`px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wider border ${statusColors[booking.status] || "bg-gray-100 text-gray-700"}`}>
                {booking.status?.replace("_", " ")}
              </div>
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column: Guest & Room Info */}
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-coffee/10 rounded-2xl flex items-center justify-center text-coffee text-xl flex-shrink-0">
                    <FaUser />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Guest Information</h3>
                    <p className="text-lg font-semibold text-chocolate dark:text-offWhite">
                      {booking.user?.name || "Valued Guest"}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{booking.user?.email}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-coffee/10 rounded-2xl flex items-center justify-center text-coffee text-xl flex-shrink-0">
                    <FaBed />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Room Details</h3>
                    <p className="text-lg font-semibold text-chocolate dark:text-offWhite">
                      {booking.room?.name || `Room #${booking.room?.roomNumber || booking.room}`}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400 capitalize">
                      {booking.room?.roomType || "Luxury Suite"} • {booking.maxOccupancy || booking.guests} Guests
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-coffee/10 rounded-2xl flex items-center justify-center text-coffee text-xl flex-shrink-0">
                    <FaMapMarkerAlt />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Location</h3>
                    <p className="text-sm text-chocolate dark:text-offWhite">Luxora Hotel & Spa</p>
                    <p className="text-xs text-gray-600 dark:text-gray-400">Corniche St., Alexandria, Egypt</p>
                  </div>
                </div>
              </div>

              {/* Right Column: Dates & Pricing */}
              <div className="space-y-6 bg-offWhite/50 dark:bg-chocolate/30 p-6 rounded-2xl border border-coffee/10">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                      <FaCalendarAlt className="text-coffee" /> Check-in
                    </h3>
                    <p className="text-sm font-semibold text-chocolate dark:text-offWhite">
                      {booking.checkIn ? new Date(booking.checkIn).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "—"}
                    </p>
                    <p className="text-xs text-gray-500">From 2:00 PM</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                      <FaCalendarAlt className="text-coffee" /> Check-out
                    </h3>
                    <p className="text-sm font-semibold text-chocolate dark:text-offWhite">
                      {booking.checkOut ? new Date(booking.checkOut).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "—"}
                    </p>
                    <p className="text-xs text-gray-500">Until 12:00 PM</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-coffee/20">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Price per night</span>
                    <span className="text-sm font-semibold text-chocolate dark:text-offWhite">${booking.room?.price || "—"}</span>
                  </div>
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Total Nights</span>
                    <span className="text-sm font-semibold text-chocolate dark:text-offWhite">{booking.nights || "1"}</span>
                  </div>
                  <div className="flex justify-between items-center pt-4 border-t border-coffee/20">
                    <span className="text-lg font-bold text-chocolate dark:text-offWhite font-serif">Total Amount</span>
                    <span className="text-2xl font-bold text-coffee font-serif">${booking.totalAmount || booking.room?.price || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Visible>

        {/* Additional Info & Amenities */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Visible direction="left" className="md:col-span-2">
            <div className="bg-white dark:bg-DarkCoffee rounded-3xl shadow-xl p-6 sm:p-8 border border-coffee/20 h-full">
              <h3 className="text-xl font-bold text-chocolate dark:text-offWhite font-serif mb-6 flex items-center gap-2">
                <FaConciergeBell className="text-coffee" /> Room Amenities
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {(booking.room?.amenities || ["wifi", "breakfast", "tv", "minibar"]).map((amenity, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-coffee/5 border border-coffee/10">
                    <FaCheckCircle className="text-coffee text-sm" />
                    <span className="text-sm text-chocolate dark:text-offWhite capitalize">{amenity}</span>
                  </div>
                ))}
              </div>
            </div>
          </Visible>

          <Visible direction="right">
            <div className="bg-coffee text-white rounded-3xl shadow-xl p-6 sm:p-8 h-full flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold font-serif mb-4 flex items-center gap-2">
                  <FaInfoCircle /> Important Info
                </h3>
                <ul className="space-y-3 text-sm opacity-90">
                  <li className="flex gap-2">
                    <FaClock className="mt-1 flex-shrink-0" />
                    <span>Check-in starts at 2:00 PM. Early check-in is subject to availability.</span>
                  </li>
                  <li className="flex gap-2">
                    <FaShieldAlt className="mt-1 flex-shrink-0" />
                    <span>Please present a valid ID upon arrival.</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => window.print()}
                className="mt-8 w-full py-3 bg-white text-coffee rounded-xl font-bold hover:bg-offWhite transition-all shadow-lg print:hidden"
              >
                Print Confirmation
              </button>
            </div>
          </Visible>
        </div>

      </div>
    </div>
  );
}