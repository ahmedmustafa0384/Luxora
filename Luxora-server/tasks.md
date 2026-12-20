# Hotel Booking App - RESTful API Documentation

This document contains all the main RESTful APIs for the Hotel Booking Application with explanations.

Base path: `/api`

---

## 1. Authentication & Users (`/api/user`)

### **Register User**

POST `/api/user/register`

- Registers a new user.
- Request body: `{ "name": "John Doe", "email": "john@example.com", "password": "123456" }`
- Response: `{ "message": "User registered successfully" }`

### **Login User**

POST `/api/user/login`

- Authenticates a user and returns a JWT token.
- Request body: `{ "email": "john@example.com", "password": "123456" }`
- Response: `{ "token": "<JWT_TOKEN>" }`

### **Get Current User**

GET `/api/user/me`

- Returns details of the currently logged-in user.
- Requires `Authorization: Bearer <token>` header.

### **Update Current User**

PUT `/api/user/me`

- Update user details. Password is only hashed/updated if provided.
- Request body: `{ "name": "New Name", "password": "optional" }`

### **Dashboard (Admin)**

GET `/api/user/dashboard`

- Returns dashboard stats: users, bookings, rooms count.
- Requires `isAuth` + `authorize("admin")`.

### **List All Users (Admin)**

GET `/api/user/`

- Paginated (`page`, `limit`) and searchable (`q` on name/email).
- Requires `isAuth` + `authorize("admin")`.

### **Get User by ID (Admin)**

GET `/api/user/:id`

- Requires `isAuth` + `authorize("admin")`.

### **Update User Role (Admin)**

PUT `/api/user/:id/role`

- Requires `isAuth` + `authorize("admin")`.
- Request body: `{ "role": "user" | "receptionist" | "admin" }`

### **Delete User (Admin)**

DELETE `/api/user/:id`

- Requires `isAuth` + `authorize("admin")`.

---

## 2. Rooms (`/api/room`)

### **Create Room (Admin)**

POST `/api/room/create`

- Requires `isAuth` + `authorize("admin")`.
- Request body: `{ "roomNumber", "price", "roomType", "amenities?" }`

### **List Rooms (Admin)**

GET `/api/room/`

- Paginated (`page`, `limit`).
- Requires `isAuth` + `authorize("admin")`.

### **Get Room by Number (Public)**

GET `/api/room/:roomNumber`

- No auth required.

### **Update Room (Admin)**

PUT `/api/room/:id`

- Requires `isAuth` + `authorize("admin")`.

### **Get Room by ID (Admin)**

GET `/api/room/id/:id`

- Requires `isAuth` + `authorize("admin")`.

### **Restore Room (Admin)**

POST `/api/room/:id/restore`

- Sets room status to `available`.
- Requires `isAuth` + `authorize("admin")`.

---

## 3. Bookings (`/api/book`)

### **Create Booking (Self)**

POST `/api/book`

- Requires `isAuth`.
- Request body: `{ "checkIn", "checkOut", "guests", "roomId" }`
- Validates date overlap against non-cancelled bookings.
- Computes `nights` and `totalAmount` from `Room.price`.
- Creates a Stripe checkout session (optional; requires `STRIPE_SECRET_KEY`).

### **Create Booking for Another User (Admin)**

POST `/api/book/admin`

- Requires `isAuth` + `authorize("admin")`.
- Accepts optional `userId` in body to book on behalf of another user.

### **My Bookings**

GET `/api/book/my`

- Requires `isAuth`. Returns the current user's bookings.

### **Get Booking Details**

GET `/api/book/:id`

- Requires `isAuth`. Owner or admin only (IDOR protection).

### **List All Bookings (Admin)**

GET `/api/book/`

- Requires `isAuth` + `authorize("admin")`.

### **Update Booking (Admin)**

PUT `/api/book/:id`

- Requires `isAuth` + `authorize("admin")`.
- Recomputes `nights`/`totalAmount` when dates or room change.

### **Delete Booking (Admin)**

DELETE `/api/book/:id`

- Requires `isAuth` + `authorize("admin")`.

### **Cancel Booking**

PUT `/api/book/:id/cancel`

- Requires `isAuth`. Owner or admin only.

### **Bookings by Room (Admin)**

GET `/api/book/room/:roomId`

- Requires `isAuth` + `authorize("admin")`.

### **Bookings by User (Admin)**

GET `/api/book/user/:userId`

- Requires `isAuth` + `authorize("admin")`.

---

## 4. Removed / outdated endpoints

The following endpoints described in earlier drafts do **not** exist in the
current codebase and have been removed from this documentation:

- `GET /hotels`, `GET /hotels/{id}`, `POST /hotels`, `PUT /hotels/{id}`,
  `DELETE /hotels/{id}` — no Hotel model/routes exist.
- `GET /rooms/`, `GET /rooms/{id}`, `POST /hotels/{id}/rooms`,
  `PUT /rooms/{id}`, `DELETE /rooms/{id}` — rooms are under `/api/room`.
- `GET /bookings`, `GET /bookings/{id}`, `PUT /bookings/{id}`,
  `DELETE /bookings/{id}` — bookings are under `/api/book`.
- `POST /payments`, `GET /payments/{id}` — no payments model/routes exist
  (Stripe is used only for checkout sessions).
- `POST /hotels/{id}/reviews`, `GET /hotels/{id}/reviews`,
  `DELETE /reviews/{id}` — no reviews model/routes exist.





> 