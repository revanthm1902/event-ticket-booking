Tool: Google Gemini

### User
for `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, `GET /api/bookings/me`, and `POST /api/bookings/:id/cancel` in prisma + postgres, what happens if an event has 10 seats left and two users send a booking request for 6 tickets at the exact same millisecond? how do i prevent overselling, enforce all the cancellation and past-event business rules cleanly, and write a supertest test case to verify concurrent requests? give me all the booking module files and tests.

### Gemini
If you read `event.seatsAvailable` in JavaScript and run a separate `update` afterward, two concurrent requests can both read `10`, pass the seat check, and decrement `seatsAvailable` down to `-2` (overselling).

To make ticket booking and cancellation completely race-safe on PostgreSQL:
1. **Atomic Conditional Decrement (`updateMany` inside `$transaction`):** Inside `prisma.$transaction`, execute `tx.event.updateMany({ where: { id: eventId, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } })`. PostgreSQL acquires a row-level lock on the `Event` row and evaluates `seatsAvailable >= tickets` atomically. If a concurrent transaction claims the last seats first, the second transaction receives `updated.count === 0` and throws `AppError(400, "Not enough seats available")`, rolling back cleanly.
2. **Price Snapshotting:** Store `totalPrice: event.ticketPrice * tickets` on the `Booking` record at booking time so future admin price edits never alter historical receipts.
3. **Cancellation Invariants (`cancelAtomicBooking`):** Inside a single transaction, verify booking ownership (`403`), ensure `status !== CANCELLED` (`400`), ensure `event.dateTime > new Date()` (`400`), increment `seatsAvailable` back by `booking.tickets`, and mark the booking `CANCELLED`.

---

### Complete Bookings Module Files

#### 1. `backend/src/modules/bookings/booking.schema.ts`
```ts
import { z } from "zod";

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: "Tickets must be a number" })
    .int("Tickets must be a whole number")
    .min(1, "At least 1 ticket is required"),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ message: "Seats must be a number" })
    .int("Seats must be a whole number")
    .min(1, "Must add at least 1 seat"),
});
```

#### 2. `backend/src/modules/bookings/booking.repository.ts`
```ts
import { Booking, BookingStatus, Event, PrismaClient } from "@prisma/client";
import { AppError } from "../../errors/AppError";

export class BookingRepository {
  constructor(private readonly db: PrismaClient) {}

  findUserBookings(userId: string) {
    return this.db.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            ticketPrice: true,
          },
        },
      },
      orderBy: { bookedAt: "desc" },
    });
  }

  async addEventSeats(eventId: string, seats: number): Promise<Event> {
    const existing = await this.db.event.findUnique({ where: { id: eventId } });
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    return this.db.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { increment: seats } },
    });
  }

  async createAtomicBooking(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return this.db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppError(404, "Event not found");
      }
      if (event.dateTime <= new Date()) {
        throw new AppError(400, "Cannot book tickets for an event that has already started");
      }

      // Conditional decrement prevents overselling when two requests hit the last seats together
      const updated = await tx.event.updateMany({
        where: { id: eventId, seatsAvailable: { gte: tickets } },
        data: { seatsAvailable: { decrement: tickets } },
      });

      if (updated.count === 0) {
        throw new AppError(400, "Not enough seats available");
      }

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: event.ticketPrice * tickets,
          status: BookingStatus.CONFIRMED,
        },
      });
    });
  }

  async cancelAtomicBooking(bookingId: string, userId: string): Promise<Booking> {
    return this.db.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new AppError(404, "Booking not found");
      }
      if (booking.userId !== userId) {
        throw new AppError(403, "You can only cancel your own bookings");
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw new AppError(400, "Booking is already cancelled");
      }
      if (booking.event.dateTime <= new Date()) {
        throw new AppError(400, "Cannot cancel a booking after the event has started");
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
      });
    });
  }
}
```

#### 3. `backend/src/modules/bookings/booking.service.ts`
```ts
import { Booking, Event } from "@prisma/client";
import { BookingRepository } from "./booking.repository";

export class BookingService {
  constructor(private readonly bookingRepo: BookingRepository) {}

  bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return this.bookingRepo.createAtomicBooking(userId, eventId, tickets);
  }

  addSeats(eventId: string, seats: number): Promise<Event> {
    return this.bookingRepo.addEventSeats(eventId, seats);
  }

  getMyBookings(userId: string) {
    return this.bookingRepo.findUserBookings(userId);
  }

  cancelBooking(bookingId: string, userId: string): Promise<Booking> {
    return this.bookingRepo.cancelAtomicBooking(bookingId, userId);
  }
}
```

#### 4. `backend/src/modules/bookings/booking.controller.ts`
```ts
import { Request, Response, NextFunction } from "express";
import { BookingService } from "./booking.service";
import { addSeatsSchema, bookTicketsSchema } from "./booking.schema";

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(
        req.user!.userId,
        String(req.params.id),
        tickets
      );
      res.status(201).json(booking);
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await this.bookingService.addSeats(String(req.params.id), seats);
      res.status(200).json(event);
    } catch (err) {
      next(err);
    }
  };

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user!.userId);
      res.status(200).json(bookings);
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const booking = await this.bookingService.cancelBooking(
        String(req.params.id),
        req.user!.userId
      );
      res.status(200).json(booking);
    } catch (err) {
      next(err);
    }
  };
}
```

#### 5. `backend/src/modules/bookings/booking.routes.ts`
```ts
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, requireAdmin } from "../../middleware/auth.middleware";
import { BookingRepository } from "./booking.repository";
import { BookingService } from "./booking.service";
import { BookingController } from "./booking.controller";

const router = Router();
const bookingController = new BookingController(
  new BookingService(new BookingRepository(prisma))
);

router.use(authenticate);

router.post("/events/:id/book", bookingController.book);
router.post("/events/:id/add-seats", requireAdmin, bookingController.addSeats);
router.get("/bookings/me", bookingController.myBookings);
router.post("/bookings/:id/cancel", bookingController.cancel);

export default router;
```

#### 6. `backend/tests/integration/bookings.test.ts`
```ts
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";

describe("Bookings & Seat Management API", () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let futureEventId: string;
  let pastEventId: string;

  const offsetDays = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const password = await bcrypt.hash("Password123", 10);

    const [admin, user, otherUser] = await Promise.all([
      prisma.user.create({
        data: { name: "Admin", email: "admin@test.com", password, role: Role.ADMIN },
      }),
      prisma.user.create({
        data: { name: "User One", email: "user1@test.com", password, role: Role.USER },
      }),
      prisma.user.create({
        data: { name: "User Two", email: "user2@test.com", password, role: Role.USER },
      }),
    ]);

    const secret = process.env.JWT_SECRET!;
    adminToken = jwt.sign({ userId: admin.id, role: admin.role }, secret);
    userToken = jwt.sign({ userId: user.id, role: user.role }, secret);
    otherUserToken = jwt.sign({ userId: otherUser.id, role: otherUser.role }, secret);

    const futureEvent = await prisma.event.create({
      data: {
        eventCode: "BK-101",
        name: "Symphony Gala",
        venue: "Chowmahalla Palace",
        category: "concert",
        dateTime: offsetDays(5),
        ticketPrice: 1500,
        seatsAvailable: 10,
      },
    });

    const pastEvent = await prisma.event.create({
      data: {
        eventCode: "BK-OLD",
        name: "Yesterday Meetup",
        venue: "HITEC City",
        category: "conference",
        dateTime: offsetDays(-1),
        ticketPrice: 500,
        seatsAvailable: 20,
      },
    });

    futureEventId = futureEvent.id;
    pastEventId = pastEvent.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("POST /api/events/:id/book", () => {
    it("books tickets, snapshots totalPrice, and decrements seatsAvailable", async () => {
      const res = await request(app)
        .post(`/api/events/${futureEventId}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        eventId: futureEventId,
        tickets: 3,
        totalPrice: 4500,
        status: "CONFIRMED",
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: futureEventId } });
      expect(updatedEvent?.seatsAvailable).toBe(7);
    });

    it("rejects zero, negative, fractional, or excessive ticket requests without changing seats", async () => {
      for (const invalidTickets of [0, -2, 1.5, 11]) {
        const res = await request(app)
          .post(`/api/events/${futureEventId}/book`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ tickets: invalidTickets });

        expect(res.status).toBe(400);
      }

      const event = await prisma.event.findUnique({ where: { id: futureEventId } });
      expect(event?.seatsAvailable).toBe(10);
    });

    it("rejects booking for an event that has already started", async () => {
      const res = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/started|past/i);
    });

    it("prevents overselling under concurrent booking requests", async () => {
      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${futureEventId}/book`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ tickets: 6 }),
        request(app)
          .post(`/api/events/${futureEventId}/book`)
          .set("Authorization", `Bearer ${otherUserToken}`)
          .send({ tickets: 6 }),
      ]);

      expect([res1.status, res2.status].sort()).toEqual([201, 400]);

      const event = await prisma.event.findUnique({ where: { id: futureEventId } });
      expect(event?.seatsAvailable).toBe(4);
    });
  });

  describe("POST /api/events/:id/add-seats", () => {
    it("allows admin to add seats and blocks non-admins", async () => {
      const forbidden = await request(app)
        .post(`/api/events/${futureEventId}/add-seats`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats: 25 });

      expect(forbidden.status).toBe(403);

      const res = await request(app)
        .post(`/api/events/${futureEventId}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 25 });

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(35);
    });
  });

  describe("GET /api/bookings/me & POST /api/bookings/:id/cancel", () => {
    it("lists logged-in user bookings and cancels validly while restoring seats", async () => {
      const bookRes = await request(app)
        .post(`/api/events/${futureEventId}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.id;

      const listRes = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${userToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body).toHaveLength(1);
      expect(listRes.body[0].event.eventCode).toBe("BK-101");

      const wrongUserCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${otherUserToken}`);

      expect(wrongUserCancel.status).toBe(403);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.status).toBe("CANCELLED");

      const eventAfterCancel = await prisma.event.findUnique({ where: { id: futureEventId } });
      expect(eventAfterCancel?.seatsAvailable).toBe(10);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(doubleCancel.status).toBe(400);
    });

    it("rejects cancellation once the event has started", async () => {
      const userRecord = await prisma.user.findUnique({ where: { email: "user1@test.com" } });
      const pastBooking = await prisma.booking.create({
        data: {
          userId: userRecord!.id,
          eventId: pastEventId,
          tickets: 2,
          totalPrice: 1000,
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${pastBooking.id}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(res.status).toBe(400);
    });
  });
});
```