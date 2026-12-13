import { z } from "zod";

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: "Tickets must be a number" })
    .int("Tickets must be a whole number")
    .min(1, "At least 1 ticket is required"),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ message: "Seats must be a number" })
    .int("Seats must be a whole number")
    .min(1, "Must add at least 1 seat"),
});