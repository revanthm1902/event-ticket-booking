import { Booking, Event } from "@prisma/client";
import { BookingRepository } from "./booking.repository";

export class BookingService {
  constructor(private readonly bookingRepo: BookingRepository) {}

  bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return this.bookingRepo.createAtomicBooking(userId, eventId, tickets);
  }

  addSeats(eventId: string, seats: number): Promise<Event> {
    return this.bookingRepo.addEventSeats(eventId, seats);
  }

  getMyBookings(userId: string) {
    return this.bookingRepo.findUserBookings(userId);
  }

  cancelBooking(bookingId: string, userId: string): Promise<Booking> {
    return this.bookingRepo.cancelAtomicBooking(bookingId, userId);
  }
}