import { PrismaClient, User } from "@prisma/client";

export class AuthRepository {
  constructor(private readonly db: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  createUser(data: { name: string; email: string; password: string }): Promise<User> {
    return this.db.user.create({ data });
  }
}