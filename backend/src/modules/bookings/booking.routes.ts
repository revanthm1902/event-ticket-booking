import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, requireAdmin } from "../../middleware/auth.middleware";
import { BookingRepository } from "./booking.repository";
import { BookingService } from "./booking.service";
import { BookingController } from "./booking.controller";

const router = Router();
const bookingController = new BookingController(
  new BookingService(new BookingRepository(prisma))
);

router.use(authenticate);

router.post("/events/:id/book", bookingController.book);
router.post("/events/:id/add-seats", requireAdmin, bookingController.addSeats);
router.get("/bookings/me", bookingController.myBookings);
router.post("/bookings/:id/cancel", bookingController.cancel);

export default router;