import { type User } from "@shared/schema";
import "express-session";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export interface AuthRequest extends Express.Request {
  user?: User;
}
