import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";

const router = Router();
const authController = new AuthController(new AuthService(new AuthRepository(prisma)));

router.post("/register", authController.register);
router.post("/login", authController.login);

export default router;