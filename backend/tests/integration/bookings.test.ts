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