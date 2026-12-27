# Luxora — Hotel Booking Platform (MERN)

Luxora is a full-stack hotel booking application built with the MERN stack
(MongoDB, Express, React, Node.js). It supports user registration/login,
room browsing, booking creation with Stripe checkout, role-based access
control (guest / admin), and an admin dashboard for managing rooms and
bookings.

## Repository structure

```
Luxora/                 # Frontend (Vite + React)
  src/
    api/                # Axios client + endpoint wrappers
    context/            # React context (Auth, Theme)
    components/         # Shared UI components
    pages/              # Route pages
  package.json

Luxora-server/          # Backend (Express + Mongoose)
  controllers/          # Route handlers
  middlewares/          # Auth (isAuth, authorize) and error handling
  models/               # Mongoose schemas (User, Room, Booking)
  routes/               # Express routers (/api/user, /api/room, /api/book)
  app.js                # Express app factory
  .env.example          # Copy to .env and fill in values
```

## Prerequisites

- Node.js (v18+)
- MongoDB (local or Atlas)
- Stripe account (optional, for payments)

## Backend setup

```bash
cd Luxora-server
npm install
cp .env.example .env   # edit .env with your values
npm start              # or npm run dev with nodemon
```

### Required environment variables (`Luxora-server/.env`)

| Variable | Description | Example |
|---|---|---|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CLIENT_URL` | Frontend origin for CORS | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/luxora` |
| `JWT_SECRET` | Secret for signing JWTs | `replace-with-a-strong-random-secret` |
| `JWT_EXPIRES_IN` | Token expiry | `10d` |
| `STRIPE_SECRET_KEY` | Stripe secret key (optional) | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret (optional) | `whsec_...` |

The server validates `MONGODB_URI` and `JWT_SECRET` on startup and exits if
either is missing.

## Frontend setup

```bash
cd Luxora
npm install
cp .env.example .env   # edit .env with your values
npm run dev            # Vite dev server (http://localhost:5173)
```

### Required environment variables (`Luxora/.env`)

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Backend API base URL | `http://localhost:3000/api` |

## Authentication flow

1. **Register** — `POST /api/user/register` creates a user and returns a JWT.
2. **Login** — `POST /api/user/login` validates credentials and returns a JWT.
3. The JWT is stored in an `httpOnly`-friendly cookie (`js-cookie`) on the
   client and sent as `Authorization: Bearer <token>` on every request via an
   Axios request interceptor.
4. `isAuth` middleware verifies the token and attaches `req.user`.
5. `authorize("admin")` middleware enforces role-based access on admin routes.
6. A `401` response clears the stale token/cookie via an Axios response
   interceptor.

## Main API endpoints

### Auth & Users (`/api/user`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a new user |
| POST | `/login` | Public | Login, returns JWT |
| GET | `/me` | Auth | Current user profile |
| PUT | `/me` | Auth | Update current user |
| GET | `/dashboard` | Admin | Dashboard stats |
| GET | `/` | Admin | List all users (paginated, search `q`) |
| GET | `/:id` | Admin | Get user by ID |
| PUT | `/:id/role` | Admin | Update user role |
| DELETE | `/:id` | Admin | Delete user |

### Rooms (`/api/room`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/create` | Admin | Create a room |
| GET | `/` | Admin | List rooms (paginated) |
| GET | `/:roomNumber` | Public | Get room by number |
| PUT | `/:id` | Admin | Update a room |
| GET | `/id/:id` | Admin | Get room by ID |
| POST | `/:id/restore` | Admin | Restore a deleted room |

### Bookings (`/api/book`)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/` | Auth | Create a booking (self) |
| POST | `/admin` | Admin | Create a booking for another user |
| GET | `/my` | Auth | My bookings |
| GET | `/:id` | Auth | Get booking (owner or admin) |
| GET | `/` | Admin | List all bookings |
| PUT | `/:id` | Admin | Update a booking |
| DELETE | `/:id` | Admin | Delete a booking |
| PUT | `/:id/cancel` | Auth | Cancel a booking (owner or admin) |
| GET | `/room/:roomId` | Admin | Bookings for a room |
| GET | `/user/:userId` | Admin | Bookings for a user |

## Known limitations

- Stripe integration is optional; booking creation falls back to
  `pending_payment` status if Stripe keys are not configured.
- The frontend uses `js-cookie` for token storage (not `httpOnly`), which is
  acceptable for a portfolio project but should be revisited for production.
- Room availability is validated server-side on create/update, but there is no
  temporary hold/reservation of a room while a user completes checkout.
- Password reset / email verification flows are not implemented.

## Testing

Luxora backend includes automated integration tests built with **Jest**, **Supertest**, and **mongodb-memory-server** (running in-memory MongoDB without requiring an external database).

To run the backend integration test suite:

```bash
cd Luxora-server
npm test
```

Tests cover:
- User registration, login, and bearer token verification (missing/malformed/invalid tokens rejected).
- Role-based access control (RBAC): blocking regular users (403) on admin routes and allowing admins.
- Booking creation, server-side `totalPrice` / `nights` computation, IDOR ownership checks on `GET /api/book/:id`, and date-overlap validation (400 rejection).
- `GET /api/book/my` (user's own bookings), `POST /api/book/admin` (admin creates booking for another user), `PUT /api/book/:id/cancel` (cancel booking), room status not released to `available` while another active booking exists, and overlap rejection after cancellation.

## Continuous Integration

GitHub Actions runs on every push and pull request to `main`:

- **Luxora-server**: `npm ci` then `npm test`
- **Luxora**: `npm ci` then `npm run build`

See `.github/workflows/ci.yml`.

## Known limitations

- Stripe integration is optional; booking creation falls back to
  `pending_payment` status if Stripe keys are not configured.
- The frontend uses `js-cookie` for token storage (not `httpOnly`), which is
  acceptable for a portfolio project but should be revisited for production.
- Room availability is validated server-side on create/update, but there is no
  temporary hold/reservation of a room while a user completes checkout.
- Password reset / email verification flows are not implemented.
- The contact form on the frontend is not connected to a backend endpoint; it
  currently shows a frontend-only placeholder message.

## License


ISC