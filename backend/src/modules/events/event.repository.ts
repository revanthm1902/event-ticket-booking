import { Event, Prisma, PrismaClient } from "@prisma/client";

export class EventRepository {
  constructor(private readonly db: PrismaClient) {}

  findById(id: string): Promise<Event | null> {
    return this.db.event.findUnique({ where: { id } });
  }

  findByCode(eventCode: string): Promise<Event | null> {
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