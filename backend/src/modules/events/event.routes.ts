import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, requireAdmin } from "../../middleware/auth.middleware";
import { EventRepository } from "./event.repository";
import { EventService } from "./event.service";
import { EventController } from "./event.controller";

const router = Router();
const eventController = new EventController(new EventService(new EventRepository(prisma)));

router.use(authenticate);

// Keep /search registered before /:id so Express does not treat "search" as an event ID
router.get("/search", eventController.search);
router.get("/", eventController.listUpcoming);
router.post("/", requireAdmin, eventController.create);
router.put("/:id", requireAdmin, eventController.update);
router.delete("/:id", requireAdmin, eventController.remove);

export default router;