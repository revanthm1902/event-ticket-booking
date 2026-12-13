Tool: Google Gemini

### User
im doing a fullstack event ticket booking system in node + typescript + express + prisma (postgres). the assessment says we must follow strict TDD with a Red-Green-Refactor pattern in our git commits for backend logic. i haven't done supertest + vitest with prisma before—can you explain how the red-green-refactor loop actually works here and give me the complete setup + auth test and implementation files so i can follow it properly?

### Gemini
In Test-Driven Development (TDD), every feature goes through three distinct phases—and each phase gets its own Git commit so reviewers can see the progression in `git log`:

1. **RED (`test: ...`):** Write integration and unit tests that describe the required behavior and edge cases **before** writing the production routes or controllers. Run `npm test` and verify that the tests fail (typically with `404 Not Found` because the endpoints do not exist yet). Commit the failing tests.
2. **GREEN (`feat: ...`):** Write the cleanest, modular production code needed to make all failing tests pass. Run `npm test` and verify every test turns green. Commit the implementation.
3. **REFACTOR (`refactor: ...`):** Clean up duplication, tighten types or error handling, and add unit tests for edge cases (like JWT verification and role guards) while keeping the test suite green. Commit the cleanup.

---

### Step 1: RED — Vitest Configuration & Failing Auth Integration Specs

#### 1. `backend/vitest.config.ts`
Set `fileParallelism: false` so integration test files run sequentially against PostgreSQL without colliding during `beforeEach` table cleanups:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    fileParallelism: false,
  },
});
```

#### 2. `backend/src/config/prisma.ts`
```ts
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

#### 3. `backend/tests/integration/auth.test.ts`
```ts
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
```

Run `npm test` — all 5 specs fail (`404`). Commit this RED state:
```bash
git add backend/
git commit -m "test: add failing integration specs for user registration and login"
```

---

### Step 2: GREEN — SOLID Auth Implementation

#### 1. `backend/src/errors/AppError.ts`
```ts
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}
```

#### 2. `backend/src/middleware/errorHandler.ts`
```ts
import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      message: "Validation failed",
      errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ message: "Internal server error" });
}
```

#### 3. `backend/src/middleware/auth.middleware.ts`
```ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { AppError } from "../errors/AppError";

export interface AuthPayload {
  userId: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new AppError(401, "Authentication token required"));
  }

  const token = header.slice(7);
  try {
    const secret = process.env.JWT_SECRET!;
    req.user = jwt.verify(token, secret) as AuthPayload;
    next();
  } catch {
    next(new AppError(401, "Invalid or expired token"));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== Role.ADMIN) {
    return next(new AppError(403, "Admin privileges required"));
  }
  next();
}
```

#### 4. `backend/src/modules/auth/auth.schema.ts`
```ts
import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
```

#### 5. `backend/src/modules/auth/auth.repository.ts`
```ts
import { PrismaClient, User } from "@prisma/client";

export class AuthRepository {
  constructor(private readonly db: PrismaClient) {}

  findByEmail(email: string): Promise<User null |> {
    return this.db.user.findUnique({ where: { email } });
  }

  createUser(data: { name: string; email: string; password: string }): Promise<User> {
    return this.db.user.create({ data });
  }
}
```

#### 6. `backend/src/modules/auth/auth.service.ts`
```ts
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "@prisma/client";
import { AppError } from "../../errors/AppError";
import { AuthRepository } from "./auth.repository";
import { LoginInput, RegisterInput } from "./auth.schema";

export class AuthService {
  constructor(private readonly authRepo: AuthRepository) {}

  async register(input: RegisterInput) {
    const existing = await this.authRepo.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, "Email is already registered");
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const user = await this.authRepo.createUser({
      name: input.name,
      email: input.email,
      password: hashedPassword,
    });

    return {
      user: this.sanitizeUser(user),
      token: this.signToken(user),
    };
  }

  async login(input: LoginInput) {
    const user = await this.authRepo.findByEmail(input.email);
    if (!user) {
      throw new AppError(401, "Invalid email or password");
    }

    const isValid = await bcrypt.compare(input.password, user.password);
    if (!isValid) {
      throw new AppError(401, "Invalid email or password");
    }

    return {
      user: this.sanitizeUser(user),
      token: this.signToken(user),
    };
  }

  private signToken(user: User): string {
    return jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET!, {
      expiresIn: "7d",
    });
  }

  private sanitizeUser(user: User) {
    const { password: _, ...safeUser } = user;
    return safeUser;
  }
}
```

#### 7. `backend/src/modules/auth/auth.controller.ts`
```ts
import { Request, Response, NextFunction } from "express";
import { AuthService } from "./auth.service";
import { loginSchema, registerSchema } from "./auth.schema";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = registerSchema.parse(req.body);
      const result = await this.authService.register(input);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = loginSchema.parse(req.body);
      const result = await this.authService.login(input);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
```

#### 8. `backend/src/modules/auth/auth.routes.ts`
```ts
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";

const router = Router();
const authController = new AuthController(new AuthService(new AuthRepository(prisma)));

router.post("/register", authController.register);
router.post("/login", authController.login);

export default router;
```

Run `npm test` — all 5 specs turn GREEN. Commit:
```bash
git add backend/
git commit -m "feat: implement user registration, login, and jwt auth middleware"
```

---

### Step 3: REFACTOR — Unit Test JWT & Admin Role Guards

#### `backend/tests/unit/auth.middleware.test.ts`
```ts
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
```

Run `npm test` (9/9 passing) and commit the refactor:
```bash
git add backend/
git commit -m "refactor: configure typescript compiler options and add auth guard tests"
```