import Visible from "../../components/Visible/Visible";
import bg from "./assets/bg-rooms.png";
import room1 from "./assets/room-1.jpg";
import room2 from "./assets/room-2.jpg";
import room3 from "./assets/room-3.jpg";
import room4 from "./assets/room-4.jpg";
import room5 from "./assets/room-5.jpg";
import { FaRegUserCircle, FaBed, FaWifi } from "react-icons/fa";
import { PiBathtub } from "react-icons/pi";
import { roomsApi } from "../../api/api";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

const fallbackRooms = [
  { img: room1, name: "Junior Suite", price: 150, roomType: "single", maxOccupancy: 2, status: "available" },
  { img: room2, name: "Family Room", price: 200, roomType: "double", maxOccupancy: 4, status: "available" },
  { img: room3, name: "Double Room", price: 250, roomType: "double", maxOccupancy: 2, status: "available" },
  { img: room4, name: "Double Room", price: 250, roomType: "double", maxOccupancy: 2, status: "available" },
  { img: room5, name: "Deluxe Room", price: 300, roomType: "deluxe", maxOccupancy: 3, status: "available" },
];

const roomTypes = ["single", "double", "suite", "deluxe"];

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ roomType: "", maxPrice: "", status: "" });
  const [dates, setDates] = useState({ checkIn: "", checkOut: "", guests: 1 });
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await roomsApi.getRooms({ page: 1, limit: 100 });
        const data = res?.data?.data ?? res?.data ?? [];
        if (!cancelled) setRooms(data);
      } catch (err) {
        if (!cancelled) setRooms(fallbackRooms);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filteredRooms = rooms.filter((room) => {
    if (filter.roomType && room.roomType !== filter.roomType) return false;
    if (filter.maxPrice && room.price > Number(filter.maxPrice)) return false;
    if (filter.status && room.status !== filter.status) return false;
    return true;
  });

  if (loading) {
    return (
      <main className="mt-16 p-6">
        <div className="text-center text-gray-500 dark:text-gray-400">Loading rooms...</div>
      </main>
    );
  }

  return (
    <main className="mt-16">
      {/* Hero Section */}
      <Visible direction="down" delay={200}>
        <section
          className="p-10 bg-no-repeat bg-cover bg-fixed bg-center text-white h-[450px] flex flex-col items-center justify-end gap-5"
          style={{ backgroundImage: `url(${bg})` }}
        >
          <h1 className="text-4xl md:text-6xl font-bold">Rooms</h1>
          <div className="text-xl md:text-3xl">Home {">"} Rooms</div>
        </section>
      </Visible>

      {/* Quick Filters */}
      <section className="mx-auto my-6 w-[90%] max-w-7xl">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Room type</label>
            <select
              value={filter.roomType}
              onChange={(e) => setFilter({ ...filter, roomType: e.target.value })}
              className="w-full p-2 border rounded text-sm"
            >
              <option value="">All types</option>
              {roomTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Max price / night</label>
            <input
              type="number"
              value={filter.maxPrice}
              onChange={(e) => setFilter({ ...filter, maxPrice: e.target.value })}
              className="w-full p-2 border rounded text-sm"
              placeholder="e.g. 200"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Availability</label>
            <select
              value={filter.status}
              onChange={(e) => setFilter({ ...filter, status: e.target.value })}
              className="w-full p-2 border rounded text-sm"
            >
              <option value="">All statuses</option>
              <option value="available">Available</option>
              <option value="booked">Booked</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilter({ roomType: "", maxPrice: "", status: "" })}
              className="w-full p-2 border rounded text-sm hover:bg-gray-50"
            >
              Clear filters
            </button>
          </div>
        </div>
      </section>

      {/* Date picker for booking */}
      <section className="mx-auto my-4 w-[90%] max-w-7xl">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Check-in</label>
            <input
              type="date"
              value={dates.checkIn}
              onChange={(e) => setDates({ ...dates, checkIn: e.target.value })}
              className="w-full p-2 border rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Check-out</label>
            <input
              type="date"
              value={dates.checkOut}
              onChange={(e) => setDates({ ...dates, checkOut: e.target.value })}
              className="w-full p-2 border rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Guests</label>
            <select
              value={dates.guests}
              onChange={(e) => setDates({ ...dates, guests: Number(e.target.value) })}
              className="w-full p-2 border rounded text-sm"
            >
              <option value={1}>1 guest</option>
              <option value={2}>2 guests</option>
              <option value={3}>3 guests</option>
            </select>
          </div>
        </div>
      </section>

      {/* Rooms Grid */}
      <section className="mx-auto my-10 w-[90%] max-w-7xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRooms.map((room, index) => (
            <Visible
              key={room._id || room.name + index}
              direction={index % 2 === 0 ? "right" : "left"}
              delay={300}
            >
              <div className="group relative overflow-hidden rounded shadow-lg">
                {/* Room Image */}
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={room.img || room1}
                    alt={room.name}
                    className="w-full h-full object-cover brightness-50 transition-transform duration-500 group-hover:scale-110"
                  />
                </div>

                {/* Overlay Info */}
                <div className="absolute bottom-0 left-0 w-full p-4 text-white bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                  <div className="mb-2">
                    <h2 className="text-2xl font-semibold">{room.name}</h2>
                    <p className="uppercase text-sm">${room.price ?? "—"} / Night</p>
                    <p className="text-sm opacity-90">{room.maxOccupancy ?? "—"} guests max</p>
                    <p className="text-xs mt-1 opacity-90">{room.status ?? "available"}</p>
                  </div>
                  <div className="flex justify-between items-center border-t border-white pt-2">
                    <Link
                      to={`/book?roomId=${room._id || ""}&checkIn=${dates.checkIn || ""}&checkOut=${dates.checkOut || ""}&guests=${dates.guests}`}
                      className="uppercase border border-white px-3 py-1 text-sm hover:bg-white hover:text-black transition block text-center"
                    >
                      Book Now
                    </Link>
                    <ul className="flex gap-3 text-lg">
                      <li>
                        <FaRegUserCircle />
                      </li>
                      <li>
                        <FaBed />
                      </li>
                      <li>
                        <FaWifi />
                      </li>
                      <li>
                        <PiBathtub />
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </Visible>
          ))}
        </div>
        {filteredRooms.length === 0 && (
          <div className="text-center text-gray-500 mt-8">No rooms match your filters.</div>
        )}
      </section>
    </main>
  );
}
