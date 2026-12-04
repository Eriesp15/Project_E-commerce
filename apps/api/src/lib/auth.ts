import jwt from "jsonwebtoken";
import type { AuthUser } from "@business-hub/contracts";
import { config } from "../config.js";

export type SessionPayload = AuthUser;

export function signSession(user: SessionPayload): string {
  return jwt.sign(user, config.jwtSecret, { expiresIn: `${config.sessionHours}h` });
}

export function verifySession(token: string): SessionPayload | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (typeof payload === "string") return null;
    const { id, name, email, role } = payload as Record<string, unknown>;
    if (typeof id !== "string" || typeof email !== "string") return null;
    return {
      id,
      name: typeof name === "string" ? name : "",
      email,
      role: role === "sales" ? "sales" : "admin",
    };
  } catch {
    return null;
  }
}

export const sessionCookie = {
  name: "bh_session",
  options: {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: config.nodeEnv === "production",
    maxAge: config.sessionHours * 60 * 60 * 1000,
    path: "/",
  },
};
