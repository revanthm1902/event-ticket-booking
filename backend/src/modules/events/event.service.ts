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