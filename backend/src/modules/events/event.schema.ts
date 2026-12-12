import { z } from "zod";

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, "Event code is required").toUpperCase(),
  name: z.string().trim().min(2, "Event name is required"),
  venue: z.string().trim().min(2, "Venue is required"),
  category: z.string().trim().min(2, "Category is required").toLowerCase(),
  dateTime: z.string().datetime({ message: "Valid ISO dateTime is required" }),
  ticketPrice: z.number().nonnegative("Ticket price cannot be negative"),
  seatsAvailable: z.number().int("Seats must be a whole number").nonnegative(),
});

export const updateEventSchema = createEventSchema.partial();

export const searchEventQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventQuery = z.infer<typeof searchEventQuerySchema>;