import type { NextFunction, Request, Response } from "express";
import type { AuthUser } from "@business-hub/contracts";
import { AppError } from "../lib/http.js";
import { sessionCookie, verifySession } from "../lib/auth.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token = req.cookies?.[sessionCookie.name] ?? bearer;

  if (!token) {
    return next(new AppError(401, "UNAUTHORIZED", "Inicia sesión para continuar"));
  }

  const user = verifySession(token);
  if (!user) {
    return next(new AppError(401, "UNAUTHORIZED", "La sesión expiró. Vuelve a iniciar sesión"));
  }

  req.user = user;
  next();
}
