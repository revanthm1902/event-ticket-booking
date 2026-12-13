# EventPass - Event Ticket Booking System

## Live Demo: https://event-pass-bookings.vercel.app/

A full-stack Event Ticket Booking System built using Test-Driven Development (TDD), clean SOLID architecture, PostgreSQL (via Prisma ORM), Express/TypeScript, and React/Tailwind CSS.

## Live Demo

- **Frontend (Vercel):** https://event-pass-bookings.vercel.app
- **Backend API (Render):** https://event-ticket-booking-h0d7.onrender.com/api/health
- **Demo Admin:** `admin@eventhub.com` / `Admin@123`
- **Demo User:** `user@eventhub.com` / `User@123`

*(Note: The backend runs on Render's free tier and may take ~30 seconds to wake up on the first request after inactivity.)*

## Tech Stack

- **Backend:** Node.js, TypeScript, Express, Zod, JWT (`jsonwebtoken`), `bcryptjs`
- **Database:** PostgreSQL (Supabase) + Prisma ORM with atomic `$transaction` support
- **Testing:** Vitest, Supertest, `@vitest/coverage-v8`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons

---

## Architecture & Business Rules

The backend follows a modular layered architecture adhering to SOLID principles:
- **Routes (`*.routes.ts`):** HTTP endpoint registration and JWT/role guard attachment (`authenticate`, `requireAdmin`).
- **Controllers (`*.controller.ts`):** Request parsing via Zod schemas and HTTP status mapping (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`).
- **Services (`*.service.ts`):** Domain rules, unique `eventCode` checks, and dynamic Prisma search filter composition.
- **Repositories (`*.repository.ts`):** Isolated Prisma persistence and atomic database transactions.

### Core Invariants Enforced
- **Unique Event Code:** Rejects duplicate `eventCode` values on both event creation and update (`409 Conflict`).
- **Ticket Count Validation:** Requires whole numbers `>= 1` and `<= seatsAvailable` without mutating seat counts on invalid requests.
- **Past Event Protection:** Blocks ticket bookings and cancellations once an event's start `dateTime` has passed.
- **Race-Safe Seat Reservation & Cancellation:** Uses conditional `updateMany` (`seatsAvailable >= tickets`) inside a Prisma `$transaction` to prevent overselling under concurrent requests, snapshots `ticketPrice * tickets` at booking time, and restores seats atomically on cancellation while preventing double cancellations.

---

## Local Setup & Running Instructions

### Prerequisites
- Node.js v20+
- PostgreSQL database instance

### 1. Clone the Repository
```bash
git clone (https://github.com/revanthm1902/event-ticket-booking.git)
cd event-ticket-booking
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/event_booking?schema=public"
DIRECT_URL="postgresql://user:password@localhost:5432/event_booking?schema=public"
JWT_SECRET="replace-with-a-strong-random-secret"
PORT=5000
```

Run database migrations, seed sample accounts/events, and start the server:
```bash
npx prisma migrate dev
npx prisma db seed
npm run dev
```
The API runs on `http://localhost:5000`.


### 3. Frontend Setup
```bash
cd ../frontend
npm install
```

Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Test Suite Report

Run the backend unit and integration test suite with coverage:
```bash
cd backend
npm run test:coverage
```

```text
 Test Files  4 passed (4)
      Tests  25 passed (25)

 % Coverage report from v8
------------------------|---------|----------|---------|---------|-------------------
File                    | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
------------------------|---------|----------|---------|---------|-------------------
All files               |   93.54 |    79.68 |   98.21 |   93.54 |                   
 src                    |   88.88 |      100 |       0 |   88.88 |                   
  app.ts                |   88.88 |      100 |       0 |   88.88 | 13                
 src/config             |     100 |      100 |     100 |     100 |                   
  prisma.ts             |     100 |      100 |     100 |     100 |                   
 src/errors             |     100 |      100 |     100 |     100 |                   
  AppError.ts           |     100 |      100 |     100 |     100 |                   
 src/middleware         |   90.47 |     87.5 |     100 |   90.47 |                   
  auth.middleware.ts    |     100 |      100 |     100 |     100 |                   
  errorHandler.ts       |   77.77 |       75 |     100 |   77.77 | 24-25             
 src/modules/auth       |   97.43 |    83.33 |     100 |   97.43 |                   
  auth.controller.ts    |     100 |      100 |     100 |     100 |                   
  auth.repository.ts    |     100 |      100 |     100 |     100 |                   
  auth.routes.ts        |     100 |      100 |     100 |     100 |                   
  auth.schema.ts        |     100 |      100 |     100 |     100 |                   
  auth.service.ts       |   94.11 |    83.33 |     100 |   94.11 | 33                
 src/modules/bookings   |    92.3 |    81.25 |     100 |    92.3 |                   
  booking.controller.ts |    91.3 |      100 |     100 |    91.3 | 28,37             
  booking.repository.ts |   89.28 |    81.25 |     100 |   89.28 | 30,43,79          
  booking.routes.ts     |     100 |      100 |     100 |     100 |                   
  booking.schema.ts     |     100 |      100 |     100 |     100 |                   
  booking.service.ts    |     100 |      100 |     100 |     100 |                   
 src/modules/events     |   93.67 |    76.47 |     100 |   93.67 |                   
  event.controller.ts   |   89.65 |      100 |     100 |   89.65 | 17,27,56          
  event.repository.ts   |     100 |      100 |     100 |     100 |                   
  event.routes.ts       |     100 |      100 |     100 |     100 |                   
  event.schema.ts       |     100 |      100 |     100 |     100 |                   
  event.service.ts      |   93.54 |    76.47 |     100 |   93.54 | 30,46             
------------------------|---------|----------|---------|---------|-------------------
```

---

## Application Screenshots

| Login & Authentication | Events Dashboard & Search |
| :---: | :---: |
| ![Login](screenshots/01-login.png) | ![Events Dashboard](screenshots/02-events-dashboard.png) |

| Ticket Booking Modal | My Bookings & Cancellation |
| :---: | :---: |
| ![Book Tickets](screenshots/03-book-tickets.png) | ![My Bookings](screenshots/04-my-bookings.png) |

| Admin Event & Seat Management |
| :---: |
| ![Admin Controls](screenshots/05-admin-controls.png) |

---

## My AI Usage

### AI Tools Used
- **Google Gemini:** Used as a TDD and backend architecture pair-programming assistant for complex query composition, transactional concurrency handling, and integration test design.

### How I Used AI
- **TDD Workflow & Auth Guards:** Consulted Gemini to structure the Vitest + Supertest integration test harness and Red-Green-Refactor progression for authentication and role-based middleware.
- **Dynamic Search Filter Builder:** Collaborated with Gemini to design `buildSearchFilter` in `EventService` using Prisma's `EventWhereInput` for optional multi-criteria filtering across name, venue, category, date ranges, and price ranges.
- **Atomic Booking & Concurrency Control:** Used Gemini to implement conditional row updates (`updateMany` with `seatsAvailable >= tickets`) inside Prisma `$transaction` blocks and verify race-condition safety using concurrent Supertest requests.
- **Troubleshooting:** Used Gemini to resolve Prisma CLI version differences and TypeScript compiler module resolution settings.

### Reflection on Workflow Impact
Using AI helped validate edge cases early—such as concurrent ticket reservations, Express static-vs-parameterized route ordering (`/search` vs `/:id`), and connection pool limits during sequential integration testing. Writing failing tests first ensured every AI-assisted implementation remained concise, modular, and strictly verified against the domain rules.