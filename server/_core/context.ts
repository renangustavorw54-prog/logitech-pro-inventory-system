import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import type { Subscription } from "../../drizzle/schema";
import { authenticateRequest } from "../auth/session";
import * as db from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  subscription: Subscription | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await authenticateRequest(opts.req);
  } catch (error) {
    // Autenticação é opcional para procedures públicas (login, saúde).
    user = null;
  }

  const subscription = user?.tenantId
    ? ((await db.getSubscriptionByTenant(user.tenantId)) ?? null)
    : null;

  return {
    req: opts.req,
    res: opts.res,
    user,
    subscription,
  };
}
