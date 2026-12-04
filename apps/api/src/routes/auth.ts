import { Router } from "express";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { loginSchema } from "@business-hub/contracts";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { AppError, asyncHandler, parse } from "../lib/http.js";
import { sessionCookie, signSession } from "../lib/auth.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = parse(loginSchema, req.body);
    const [user] = await db.select().from(users).where(eq(users.email, input.email.toLowerCase()));

    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Correo o contraseña incorrectos");
    }

    const valid = await compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Correo o contraseña incorrectos");
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "sales" ? ("sales" as const) : ("admin" as const),
    };

    res.cookie(sessionCookie.name, signSession(sessionUser), sessionCookie.options);
    res.json({ data: sessionUser });
  }),
);

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(sessionCookie.name, { path: "/" });
  res.json({ data: { ok: true } });
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ data: req.user });
});
