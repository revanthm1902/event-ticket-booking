import { Request, Response, NextFunction } from "express";
import { EventService } from "./event.service";
import {
  createEventSchema,
  searchEventQuerySchema,
  updateEventSchema,
} from "./event.schema";

export class EventController {
  constructor(private readonly eventService: EventService) {}

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcoming();
      res.status(200).json(events);
    } catch (err) {
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = searchEventQuerySchema.parse(req.query);
      const events = await this.eventService.searchEvents(query);
      res.status(200).json(events);
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await this.eventService.createEvent(input);
      res.status(201).json(event);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = updateEventSchema.parse(req.body);
      const event = await this.eventService.updateEvent(String(req.params.id), input);
      res.status(200).json(event);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}