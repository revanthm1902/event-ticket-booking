import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { prisma } from "../../src/config/prisma";

describe("Auth API", () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("POST /api/auth/register", () => {
    it("registers a new user and returns a JWT token", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Aarav Sharma",
        email: "aarav@example.com",
        password: "Password123",
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toMatchObject({
        name: "Aarav Sharma",
        email: "aarav@example.com",
        role: "USER",
      });
      expect(res.body.user.password).toBeUndefined();
    });

    it("rejects duplicate email registration with 409", async () => {
      const payload = {
        name: "Aarav Sharma",
        email: "aarav@example.com",
        password: "Password123",
      };

      await request(app).post("/api/auth/register").send(payload);
      const duplicate = await request(app).post("/api/auth/register").send(payload);

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.message).toMatch(/email/i);
    });

    it("rejects invalid payload with 400", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "",
        email: "not-an-email",
        password: "123",
      });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/login", () => {
    it("authenticates valid credentials and returns a JWT", async () => {
      await request(app).post("/api/auth/register").send({
        name: "Priya Nair",
        email: "priya@example.com",
        password: "Password123",
      });

      const res = await request(app).post("/api/auth/login").send({
        email: "priya@example.com",
        password: "Password123",
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe("priya@example.com");
    });

    it("rejects wrong password with 401", async () => {
      await request(app).post("/api/auth/register").send({
        name: "Priya Nair",
        email: "priya@example.com",
        password: "Password123",
      });

      const res = await request(app).post("/api/auth/login").send({
        email: "priya@example.com",
        password: "WrongPassword",
      });

      expect(res.status).toBe(401);
    });
  });
});