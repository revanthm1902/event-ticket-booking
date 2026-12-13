Tool: Google Gemini

### User
im building the Events module now (`POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id`). query params for search are optional: name, venue, category, startDate, endDate, minPrice, maxPrice. how do i write a clean dynamic filter builder in prisma without messy nested if-else blocks, enforce unique eventCode on both create and update, and make sure express doesn't confuse `/search` with `/:id`? give me the complete modular files and integration tests.

### Gemini
To keep the Events module clean and aligned with SOLID principles:
1. **Route Ordering (`event.routes.ts`):** Register `router.get("/search", ...)` **before** parameterized `/:id` routes so Express matches `/search` literally instead of treating `"search"` as an event ID.
2. **Dynamic Query Composition (`buildSearchFilter`):** Build a helper in `EventService` that starts with an empty `Prisma.EventWhereInput` object and conditionally attaches case-insensitive string filters (`contains` / `equals`) and `gte`/`lte` bounds for dates and prices only when each parameter is provided.
3. **Unique `eventCode` Guard (`ensureUniqueEventCode`):** Check `findByCode` on creation, and on updates check it whenever `input.eventCode` is provided and differs from the existing event's code, throwing a `409 Conflict` `AppError`.

---

### Complete Events Module Files

#### 1. `backend/src/modules/events/event.schema.ts`
```ts
import { z } from "zod";

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, "Event code is required").toUpperCase(),
  name: z.string().trim().min(2, "Event name is required"),
  venue: z.string().trim().min(2, "Venue is required"),
  category: z.string().trim().min(2, "Category is required").toLowerCase(),
  dateTime: z.string().datetime({ message: "Valid ISO dateTime is required" }),
  ticketPrice: z.number().nonnegative("Ticket price cannot be negative"),
  seatsAvailable: z.number().int("Seats must be a whole number").nonnegative(),
});

export const updateEventSchema = createEventSchema.partial();

export const searchEventQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventQuery = z.infer<typeof searchEventQuerySchema>;
```

#### 2. `backend/src/modules/events/event.repository.ts`
```ts
import { Event, Prisma, PrismaClient } from "@prisma/client";

export class EventRepository {
  constructor(private readonly db: PrismaClient) {}

  findById(id: string): Promise<Event null |> {
    return this.db.event.findUnique({ where: { id } });
  }

  findByCode(eventCode: string): Promise<Event null |> {
    return this.db.event.findUnique({ where: { eventCode } });
  }

  findUpcoming(now: Date): Promise<Event[]> {
    return this.db.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: "asc" },
    });
  }

  search(where: Prisma.EventWhereInput): Promise<Event[]> {
    return this.db.event.findMany({
      where,
      orderBy: { dateTime: "asc" },
    });
  }

  create(data: Prisma.EventCreateInput): Promise<Event> {
    return this.db.event.create({ data });
  }

  update(id: string, data: Prisma.EventUpdateInput): Promise<Event> {
    return this.db.event.update({ where: { id }, data });
  }

  delete(id: string): Promise<Event> {
    return this.db.event.delete({ where: { id } });
  }
}
```

#### 3. `backend/src/modules/events/event.service.ts`
```ts
import { Event, Prisma } from "@prisma/client";
import { AppError } from "../../errors/AppError";
import { EventRepository } from "./event.repository";
import { CreateEventInput, SearchEventQuery, UpdateEventInput } from "./event.schema";

export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  listUpcoming(): Promise<Event[]> {
    return this.eventRepo.findUpcoming(new Date());
  }

  searchEvents(query: SearchEventQuery): Promise<Event[]> {
    const where = this.buildSearchFilter(query);
    return this.eventRepo.search(where);
  }

  async createEvent(input: CreateEventInput): Promise<Event> {
    await this.ensureUniqueEventCode(input.eventCode);

    return this.eventRepo.create({
      ...input,
      dateTime: new Date(input.dateTime),
    });
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      await this.ensureUniqueEventCode(input.eventCode);
    }

    return this.eventRepo.update(id, {
      ...input,
      ...(input.dateTime ? { dateTime: new Date(input.dateTime) } : {}),
    });
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    await this.eventRepo.delete(id);
  }

  private async ensureUniqueEventCode(eventCode: string): Promise<void> {
    const conflict = await this.eventRepo.findByCode(eventCode);
    if (conflict) {
      throw new AppError(409, `Event code "${eventCode}" already exists`);
    }
  }

  private buildSearchFilter(query: SearchEventQuery): Prisma.EventWhereInput {
    const where: Prisma.EventWhereInput = {};

    if (query.name) {
      where.name = { contains: query.name, mode: "insensitive" };
    }
    if (query.venue) {
      where.venue = { contains: query.venue, mode: "insensitive" };
    }
    if (query.category) {
      where.category = { equals: query.category.toLowerCase(), mode: "insensitive" };
    }
    if (query.startDate || query.endDate) {
      where.dateTime = {
        ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
        ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
      };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }

    return where;
  }
}
```

#### 4. `backend/src/modules/events/event.controller.ts`
```ts
import { Request, Response, NextFunction } from "express";
import { EventService } from "./event.service";
import {
  createEventSchema,
  searchEventQuerySchema,
  updateEventSchema,
} from "./event.schema";

export class EventController {
  constructor(private readonly eventService: EventService) {}

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcoming();
      res.status(200).json(events);
    } catch (err) {
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = searchEventQuerySchema.parse(req.query);
      const events = await this.eventService.searchEvents(query);
      res.status(200).json(events);
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await this.eventService.createEvent(input);
      res.status(201).json(event);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = updateEventSchema.parse(req.body);
      const event = await this.eventService.updateEvent(String(req.params.id), input);
      res.status(200).json(event);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
```

#### 5. `backend/src/modules/events/event.routes.ts`
```ts
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, requireAdmin } from "../../middleware/auth.middleware";
import { EventRepository } from "./event.repository";
import { EventService } from "./event.service";
import { EventController } from "./event.controller";

const router = Router();
const eventController = new EventController(new EventService(new EventRepository(prisma)));

router.use(authenticate);

// Keep /search registered before /:id so Express does not treat "search" as an event ID
router.get("/search", eventController.search);
router.get("/", eventController.listUpcoming);
router.post("/", requireAdmin, eventController.create);
router.put("/:id", requireAdmin, eventController.update);
router.delete("/:id", requireAdmin, eventController.remove);

export default router;
```

#### 6. `backend/tests/integration/events.test.ts`
```ts
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";

describe("Events API", () => {
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysFromNow: number) =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const hashedPassword = await bcrypt.hash("Password123", 10);

    const admin = await prisma.user.create({
      data: {
        name: "Admin User",
        email: "admin@example.com",
        password: hashedPassword,
        role: Role.ADMIN,
      },
    });

    const user = await prisma.user.create({
      data: {
        name: "Regular User",
        email: "user@example.com",
        password: hashedPassword,
        role: Role.USER,
      },
    });

    const secret = process.env.JWT_SECRET!;
    adminToken = jwt.sign({ userId: admin.id, role: admin.role }, secret);
    userToken = jwt.sign({ userId: user.id, role: user.role }, secret);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("POST /api/events", () => {
    it("allows an admin to create a new event", async () => {
      const res = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "EVT-101",
          name: "Indie Rock Night",
          venue: "Hyderabad Arena",
          category: "concert",
          dateTime: futureDate(10),
          ticketPrice: 1200,
          seatsAvailable: 150,
        });

      expect(res.status).toBe(201);
      expect(res.body.eventCode).toBe("EVT-101");
      expect(res.body.seatsAvailable).toBe(150);
    });

    it("rejects non-admin users with 403", async () => {
      const res = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          eventCode: "EVT-102",
          name: "Tech Summit",
          venue: "HICC",
          category: "conference",
          dateTime: futureDate(5),
          ticketPrice: 500,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(403);
    });

    it("rejects duplicate eventCode with 409", async () => {
      const payload = {
        eventCode: "EVT-DUP",
        name: "Comedy Show",
        venue: "Shilpakala Vedika",
        category: "theatre",
        dateTime: futureDate(7),
        ticketPrice: 750,
        seatsAvailable: 80,
      };

      await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(payload);

      const duplicate = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ ...payload, name: "Different Name" });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.message).toMatch(/event code/i);
    });
  });

  describe("GET /api/events & GET /api/events/search", () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: "CON-01",
            name: "Arijit Live",
            venue: "Gachibowli Stadium",
            category: "concert",
            dateTime: new Date(futureDate(5)),
            ticketPrice: 2500,
            seatsAvailable: 200,
          },
          {
            eventCode: "CNF-01",
            name: "Cloud Native Day",
            venue: "T-Hub Hyderabad",
            category: "conference",
            dateTime: new Date(futureDate(15)),
            ticketPrice: 800,
            seatsAvailable: 120,
          },
          {
            eventCode: "PST-01",
            name: "Past Jazz Night",
            venue: "Jubilee Hills",
            category: "concert",
            dateTime: new Date(futureDate(-2)),
            ticketPrice: 600,
            seatsAvailable: 50,
          },
        ],
      });
    });

    it("requires authentication to view upcoming events", async () => {
      const res = await request(app).get("/api/events");
      expect(res.status).toBe(401);
    });

    it("lists only upcoming events sorted by date", async () => {
      const res = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].eventCode).toBe("CON-01");
      expect(res.body[1].eventCode).toBe("CNF-01");
    });

    it("filters events by name, category, venue, date range, and price range", async () => {
      const res = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({
          name: "cloud",
          venue: "T-Hub",
          category: "conference",
          minPrice: "500",
          maxPrice: "1000",
          startDate: futureDate(10),
          endDate: futureDate(20),
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe("CNF-01");
    });

    it("supports partial search filters by price range alone", async () => {
      const res = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query({ minPrice: "2000" });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe("CON-01");
    });
  });

  describe("PUT & DELETE /api/events/:id", () => {
    it("allows admin to update an event and blocks duplicate eventCode", async () => {
      const first = await prisma.event.create({
        data: {
          eventCode: "UPD-01",
          name: "First Event",
          venue: "Venue A",
          category: "sports",
          dateTime: new Date(futureDate(8)),
          ticketPrice: 1000,
          seatsAvailable: 100,
        },
      });

      await prisma.event.create({
        data: {
          eventCode: "UPD-02",
          name: "Second Event",
          venue: "Venue B",
          category: "sports",
          dateTime: new Date(futureDate(9)),
          ticketPrice: 1000,
          seatsAvailable: 100,
        },
      });

      const conflictRes = await request(app)
        .put(`/api/events/${first.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: "UPD-02" });

      expect(conflictRes.status).toBe(409);

      const validRes = await request(app)
        .put(`/api/events/${first.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated First Event", ticketPrice: 1500 });

      expect(validRes.status).toBe(200);
      expect(validRes.body.name).toBe("Updated First Event");
      expect(validRes.body.ticketPrice).toBe(1500);
    });

    it("allows admin to delete an event", async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: "DEL-01",
          name: "Temp Event",
          venue: "Venue C",
          category: "theatre",
          dateTime: new Date(futureDate(4)),
          ticketPrice: 400,
          seatsAvailable: 40,
        },
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(204);
    });
  });
});
```