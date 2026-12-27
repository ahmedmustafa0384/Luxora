import React, { useEffect, useState } from "react";
import { useAuth } from "../context/Auth";
import { api, bookApi } from "../api/api";
import { Link, useNavigate } from "react-router-dom";
import { FaUser, FaEnvelope, FaPhone, FaCalendarAlt, FaBed, FaShieldAlt, FaSignOutAlt, FaPlusCircle, FaEdit, FaCheck, FaTimes, FaLifeRing } from "react-icons/fa";

export default function UserDashboard() {
  const { user, isLogin, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    setProfile({
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
    });
  }, [user]);

  useEffect(() => {
    if (!isLogin) {
      setLoading(false);
      setBookings([]);
      return;
    }
    loadBookings();
  }, [isLogin]);

  async function loadBookings() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/book/my");
      const data = res?.data?.data ?? res?.data ?? [];
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load bookings", err);
      setError("Unable to load booking history.");
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(d) {
    if (!d) return "—";
    const dt = new Date(d);
    return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function statusBadge(status) {
    const config = {
      pending_payment: { label: "Pending Payment", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300/30" },
      booked: { label: "Confirmed", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300/30" },
      "checked-in": { label: "Checked In", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-300/30" },
      "checked-out": { label: "Checked Out", color: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border border-gray-300/30" },
      cancelled: { label: "Cancelled", color: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border border-rose-300/30" },
      expired: { label: "Expired", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border border-orange-300/30" },
      failed: { label: "Failed", color: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border border-rose-300/30" },
    };
    const c = config[status] || { label: status || "—", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" };
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${c.color}`}>
        {c.label}
      </span>
    );
  }

  async function cancelBooking(booking) {
    if (!confirm(`Are you sure you want to cancel booking #${booking._id?.slice(-6) || booking.id}?`)) return;
    try {
      await bookApi.cancelBooking(booking._id || booking.id);
      setSuccessMsg("Booking cancelled successfully.");
      setTimeout(() => setSuccessMsg(null), 3000);
      await loadBookings();
    } catch (err) {
      console.error("Cancel failed", err);
      alert("Failed to cancel booking.");
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    try {
      const res = await api.put("/user/me", profile);
      const updated = res?.data?.user ?? res?.data?.data?.user ?? profile;
      if (updateUser) updateUser(updated);
      setEditing(false);
      setSuccessMsg("Profile updated successfully!");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Profile save failed", err);
      setError("Failed to save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  }

  function handleLogout() {
    if (logout) logout();
    navigate("/");
  }

  if (!isLogin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-lightGray to-offWhite dark:from-darkChocolate dark:to-chocolate">
        <div className="max-w-md w-full bg-white dark:bg-DarkCoffee rounded-2xl shadow-2xl p-8 text-center border border-coffee/20">
          <div className="w-16 h-16 bg-coffee/10 rounded-full flex items-center justify-center mx-auto mb-4 text-coffee text-2xl font-bold">
            <FaUser />
          </div>
          <h2 className="text-2xl font-bold text-chocolate dark:text-offWhite mb-2">Sign in Required</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            Please sign in to access your personal dashboard, track reservations, and manage preferences.
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => navigate("/login")}
              className="w-full py-3 px-4 bg-coffee text-white rounded-xl font-semibold shadow-md hover:bg-coffee/90 transition-all"
            >
              Sign In
            </button>
            <Link
              to="/"
              className="w-full py-3 px-4 border border-coffee/30 text-chocolate dark:text-offWhite rounded-xl font-semibold hover:bg-coffee/10 transition-all"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-lightGray via-offWhite to-lightGray dark:from-darkChocolate dark:via-chocolate dark:to-darkChocolate transition-colors duration-300">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Success/Error Banners */}
        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium flex items-center gap-3 shadow-sm animate-fade-in">
            <FaCheck className="text-emerald-500 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium flex items-center gap-3 shadow-sm">
            <FaTimes className="text-rose-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* User Profile Header Card */}
        <div className="bg-white dark:bg-DarkCoffee rounded-2xl shadow-xl p-6 sm:p-8 border border-coffee/20 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-coffee/5 rounded-full -translate-y-24 translate-x-24 pointer-events-none" />
          
          <div className="flex flex-col md:flex-row items-center gap-6 sm:gap-8">
            <div className="relative">
              <img
                src={
                  user?.avatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    user?.name || user?.email || "User"
                  )}&background=b7966c&color=fff&size=128`
                }
                alt="avatar"
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shadow-md border-2 border-coffee/40"
              />
              <span className="absolute -bottom-2 -right-2 bg-coffee text-white p-2 rounded-xl text-xs shadow">
                <FaShieldAlt />
              </span>
            </div>

            <div className="flex-1 text-center md:text-left space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-center md:justify-start">
                <h1 className="text-2xl sm:text-3xl font-bold text-chocolate dark:text-offWhite font-serif">
                  {user?.name || "Valued Guest"}
                </h1>
                <span className="inline-block px-3 py-0.5 rounded-full text-xs font-semibold bg-coffee/20 text-coffee uppercase tracking-wider">
                  {user?.role || "guest"}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center justify-center md:justify-start gap-2">
                <FaEnvelope className="text-coffee" /> {user?.email || "—"}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center justify-center md:justify-start gap-2">
                <FaCalendarAlt className="text-coffee" /> Member since:{" "}
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Recently"}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 w-full md:w-auto">
              <button
                onClick={() => setEditing((s) => !s)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-coffee/40 text-chocolate dark:text-offWhite font-medium hover:bg-coffee/10 transition-all text-sm"
              >
                <FaEdit className="text-coffee" /> {editing ? "Cancel" : "Edit Profile"}
              </button>
              <button
                onClick={() => navigate("/book")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-coffee text-white font-medium shadow-md hover:bg-coffee/90 transition-all text-sm"
              >
                <FaPlusCircle /> New Booking
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 font-medium hover:bg-rose-500/10 transition-all text-sm"
              >
                <FaSignOutAlt /> Logout
              </button>
            </div>
          </div>

          {/* Edit Profile Form */}
          {editing && (
            <form
              onSubmit={saveProfile}
              className="mt-8 pt-6 border-t border-coffee/20 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in"
            >
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1">Full Name</label>
                <input
                  name="name"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-lightGray dark:bg-chocolate border border-coffee/30 text-chocolate dark:text-offWhite text-sm focus:outline-none focus:ring-2 focus:ring-coffee"
                  placeholder="Your name"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1">Email Address (Read-only)</label>
                <input
                  name="email"
                  value={profile.email}
                  disabled
                  className="w-full px-4 py-2.5 rounded-xl bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1">Phone Number</label>
                <input
                  name="phone"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-lightGray dark:bg-chocolate border border-coffee/30 text-chocolate dark:text-offWhite text-sm focus:outline-none focus:ring-2 focus:ring-coffee"
                  placeholder="+20 100 000 0000"
                />
              </div>
              <div className="md:col-span-3 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-5 py-2.5 border border-coffee/30 rounded-xl text-sm font-medium text-chocolate dark:text-offWhite hover:bg-coffee/10 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 bg-coffee text-white rounded-xl text-sm font-semibold shadow-md hover:bg-coffee/90 transition-all disabled:opacity-50"
                >
                  {savingProfile ? "Saving changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Booking History Section */}
        <div className="bg-white dark:bg-DarkCoffee rounded-2xl shadow-xl p-6 sm:p-8 border border-coffee/20">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-chocolate dark:text-offWhite font-serif flex items-center gap-2">
              <FaBed className="text-coffee" /> Booking History
            </h3>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-coffee/10 text-coffee">
              {bookings.length} {bookings.length === 1 ? "Reservation" : "Reservations"}
            </span>
          </div>

          {loading ? (
            <div className="py-16 text-center text-gray-500 dark:text-gray-400 animate-pulse">
              Loading your reservation history...
            </div>
          ) : error ? (
            <div className="py-8 text-center text-rose-500">{error}</div>
          ) : bookings.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-16 h-16 bg-coffee/10 text-coffee rounded-full flex items-center justify-center mx-auto text-2xl">
                <FaBed />
              </div>
              <div>
                <p className="text-chocolate dark:text-offWhite font-medium">No bookings found yet.</p>
                <p className="text-sm text-gray-500 mt-1">Explore our luxurious suites and book your unforgettable stay today.</p>
              </div>
              <Link
                to="/rooms"
                className="inline-block px-6 py-2.5 bg-coffee text-white font-semibold rounded-xl shadow hover:bg-coffee/90 transition-all text-sm"
              >
                Browse Rooms
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-coffee/20 text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Room</th>
                    <th className="py-3 px-4">Check-in</th>
                    <th className="py-3 px-4">Check-out</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-coffee/10 text-sm text-chocolate dark:text-offWhite">
                  {bookings.map((b, i) => (
                    <tr key={b._id || b.id} className="hover:bg-coffee/5 transition-colors">
                      <td className="py-4 px-4 font-mono text-xs text-gray-500">{(i + 1).toString().padStart(2, '0')}</td>
                      <td className="py-4 px-4 font-semibold">
                        {b.room?.name || b.roomNumber || `Room #${b.room?.roomNumber || "Luxury Suite"}`}
                      </td>
                      <td className="py-4 px-4 text-gray-600 dark:text-gray-300">{formatDate(b.checkIn || b.startDate)}</td>
                      <td className="py-4 px-4 text-gray-600 dark:text-gray-300">{formatDate(b.checkOut || b.endDate)}</td>
                      <td className="py-4 px-4 font-semibold text-coffee">${b.totalAmount ?? "—"}</td>
                      <td className="py-4 px-4">{statusBadge(b.status)}</td>
                      <td className="py-4 px-4 text-right">
                        {(b.status === "pending_payment" || b.status === "booked") && (
                          <button
                            onClick={() => cancelBooking(b)}
                            className="px-3 py-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white rounded-lg text-xs font-semibold transition-all"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Support Card */}
        <div className="bg-white dark:bg-DarkCoffee rounded-2xl shadow-xl p-6 sm:p-8 border border-coffee/20 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-coffee/10 rounded-xl flex items-center justify-center text-coffee text-xl flex-shrink-0">
              <FaLifeRing />
            </div>
            <div>
              <h4 className="font-bold text-chocolate dark:text-offWhite text-lg font-serif">Need assistance with your stay?</h4>
              <p className="text-sm text-gray-500 dark:text-gray-300">Our 24/7 concierge and support team are ready to help with special requests or changes.</p>
            </div>
          </div>
          <a
            href="mailto:info@luxora.example"
            className="px-6 py-3 bg-coffee text-white font-semibold rounded-xl shadow-md hover:bg-coffee/90 transition-all text-sm whitespace-nowrap"
          >
            Contact Concierge
          </a>
        </div>

      </div>
    </div>
  );
}

