import { Booking, BookingStatus, Event, PrismaClient } from "@prisma/client";
import { AppError } from "../../errors/AppError";

export class BookingRepository {
  constructor(private readonly db: PrismaClient) {}

  findUserBookings(userId: string) {
    return this.db.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            ticketPrice: true,
          },
        },
      },
      orderBy: { bookedAt: "desc" },
    });
  }

  async addEventSeats(eventId: string, seats: number): Promise<Event> {
    const existing = await this.db.event.findUnique({ where: { id: eventId } });
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    return this.db.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { increment: seats } },
    });
  }

  async createAtomicBooking(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return this.db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppError(404, "Event not found");
      }
      if (event.dateTime <= new Date()) {
        throw new AppError(400, "Cannot book tickets for an event that has already started");
      }

      // Conditional decrement prevents overselling when two requests hit the last seats together
      const updated = await tx.event.updateMany({
        where: { id: eventId, seatsAvailable: { gte: tickets } },
        data: { seatsAvailable: { decrement: tickets } },
      });

      if (updated.count === 0) {
        throw new AppError(400, "Not enough seats available");
      }

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: event.ticketPrice * tickets,
          status: BookingStatus.CONFIRMED,
        },
      });
    });
  }

  async cancelAtomicBooking(bookingId: string, userId: string): Promise<Booking> {
    return this.db.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new AppError(404, "Booking not found");
      }
      if (booking.userId !== userId) {
        throw new AppError(403, "You can only cancel your own bookings");
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw new AppError(400, "Booking is already cancelled");
      }
      if (booking.event.dateTime <= new Date()) {
        throw new AppError(400, "Cannot cancel a booking after the event has started");
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
      });
    });
  }
}