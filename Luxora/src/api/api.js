import axios from "axios";
import Cookies from "js-cookie";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  }
});

// Attach the current Bearer token via an axios request interceptor
api.interceptors.request.use((config) => {
  const token = Cookies.get("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses cleanly: clear stale token and cookie
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response && error.response.status === 401) {
      Cookies.remove("token");
      delete api.defaults.headers.common.Authorization;
    }
    return Promise.reject(error);
  }
);

const authApi = {
  async login({ email, password }) {
    const res = await api.post("/user/login", { email, password });
    const token = res.data?.token;
    if (token) {
      Cookies.set("token", token, { expires: 7, sameSite: "lax" });
    }
    return res.data;
  },

  async register(payload) {
    const res = await api.post("/user/register", payload);
    const token = res.data?.token;
    if (token) {
      Cookies.set("token", token, { expires: 7, sameSite: "lax" });
    }
    return res.data;
  },
  async dashboard() {
    try {

      const res = await api.get("/user/dashboard");
      return res.data;
    } catch (e) {
      console.error("Failed to load dashboard data", e);
      return null;
    }
  },
  async logout() {
    Cookies.remove("token");
    delete api.defaults.headers.common["Authorization"];
  },

  get: api.get,
  post: api.post,
  put: api.put,
  delete: api.delete,
};

const roomsApi = {
  getRooms(params = {}) { return api.get("/room", { params }); },
  getRoom(roomNumber) { return api.get(`/room/${roomNumber}`); },
  getRoomAvailability(roomId) { return api.get(`/booking/availability/${roomId}`); },
  createRoom(payload) { return api.post("/room/create", payload); },
  updateRoom(id, payload) { return api.put(`/room/${id}`, payload); },
  deleteRoom(id) { return api.put(`/room/${id}`, { status: "deleted" }); },
};
const bookApi = {
  createBooking(payload) { return api.post("/book", payload); }, // POST /api/book
  getBookings(params = {}) { return api.get("/book", { params }); },   // GET /api/book
  getBooking(id) { return api.get(`/book/${id}`); },                   // GET /api/book/:id
  updateBooking(id, payload) { return api.put(`/book/${id}`, payload); },
  cancelBooking(id) { return api.put(`/book/${id}/cancel`); },
  deleteBooking(id) { return api.delete(`/book/${id}`); },
  getStripeSession(sessionId) { return api.get(`/book/stripe/session/${sessionId}`); },
};

api.authApi = authApi;
api.roomsApi = roomsApi;
api.bookApi = bookApi;


api.login = authApi.login;
api.register = authApi.register;
api.dashboard = authApi.dashboard;
api.logout = authApi.logout;

export default api;
export { api, authApi, roomsApi, bookApi };