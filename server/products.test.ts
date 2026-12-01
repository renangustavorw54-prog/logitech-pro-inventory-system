import { describe, expect, it, beforeEach, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;
function createAuthContext(
  planKey: "BASIC" | "INTERMEDIARIO" | "PRO" | "PRO_PLUS" = "PRO_PLUS"
): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    tenantId: 42,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "email",
    passwordHash: null,
    isActive: true,
    role: "ADMIN",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    subscription: {
      id: 1,
      tenantId: 42,
      planKey,
      status: "ACTIVE",
      trialEndsAt: null,
      currentPeriodEndsAt: null,
      graceEndsAt: null,
      provider: null,
      providerCustomerId: null,
      providerSubscriptionId: null,
      isInternal: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as TrpcContext["res"],
  };
}

describe("Tenant-scoped routers", () => {
  beforeEach(() => vi.clearAllMocks());
  it("lists only the authenticated tenant's products", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.products.list();
    expect(Array.isArray(result)).toBe(true);
    expect(db.getAllProducts).toHaveBeenCalledWith(42);
  });
  it("passes the authenticated tenant when looking up a product ID", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await caller.products.getById({ id: 700 });
    expect(db.getProductById).toHaveBeenCalledWith(700, 42);
  });
  it("scopes category reads to the authenticated tenant", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await caller.categories.list();
    expect(db.getAllCategories).toHaveBeenCalledWith(42);
  });
  it("scopes transaction reads to the authenticated tenant", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await caller.transactions.list();
    expect(db.getAllTransactions).toHaveBeenCalledWith(42);
  });
  it("denies a feature that is not included in the Basic plan", async () => {
    const caller = appRouter.createCaller(createAuthContext("BASIC"));
    await expect(caller.financial.financialStats()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
