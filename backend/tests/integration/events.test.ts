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
});