import { type User } from "@shared/schema";
import { Request } from "express";
import * as core from "express-serve-static-core";
import "express-session";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export interface AuthRequest<B = any, P = core.ParamsDictionary> extends Request<P, any, B> {
  user?: User;
}
