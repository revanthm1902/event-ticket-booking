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