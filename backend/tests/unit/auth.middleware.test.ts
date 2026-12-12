import { describe, it, expect, vi } from "vitest";
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { authenticate, requireAdmin } from "../../src/middleware/auth.middleware";
import { AppError } from "../../src/errors/AppError";

describe("Auth Middleware", () => {
  const secret = process.env.JWT_SECRET || "test-secret";
  process.env.JWT_SECRET = secret;

  it("rejects requests missing a Bearer token with 401", () => {
    const req = { headers: {} } as Request;
    const next = vi.fn();

    authenticate(req, {} as Response, next);

    const err = next.mock.calls[0][0] as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
  });

  it("rejects malformed or tampered tokens with 401", () => {
    const req = { headers: { authorization: "Bearer invalid.token.here" } } as Request;
    const next = vi.fn();

    authenticate(req, {} as Response, next);

    const err = next.mock.calls[0][0] as AppError;
    expect(err.statusCode).toBe(401);
  });

  it("attaches decoded user payload for valid tokens", () => {
    
    const token = jwt.sign({ userId: "user-1", role: Role.USER }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = vi.fn();

    authenticate(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toMatchObject({ userId: "user-1", role: Role.USER });
  });

  it("blocks non-admin users in requireAdmin with 403", () => {
    const req = { user: { userId: "user-1", role: Role.USER } } as Request;
    const next = vi.fn();

    requireAdmin(req, {} as Response, next);

    const err = next.mock.calls[0][0] as AppError;
    expect(err.statusCode).toBe(403);
  });
});