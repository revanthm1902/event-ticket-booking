import { Request, Response, NextFunction } from "express";
import { BookingService } from "./booking.service";
import { addSeatsSchema, bookTicketsSchema } from "./booking.schema";

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(
        req.user!.userId,
        String(req.params.id),
        tickets
      );
      res.status(201).json(booking);
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await this.bookingService.addSeats(String(req.params.id), seats);
      res.status(200).json(event);
    } catch (err) {
      next(err);
    }
  };

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user!.userId);
      res.status(200).json(bookings);
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const booking = await this.bookingService.cancelBooking(
        String(req.params.id),
        req.user!.userId
      );
      res.status(200).json(booking);
    } catch (err) {
      next(err);
    }
  };
}