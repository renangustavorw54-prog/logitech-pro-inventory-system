import { describe, expect, it } from "vitest";
import type { Subscription } from "../../drizzle/schema";
import {
  canTenantWrite,
  requireFeature,
  requirePlanLimit,
  requireWritable,
} from "./entitlements";
function subscription(
  planKey: Subscription["planKey"],
  options: Partial<Subscription> = {}
): Subscription {
  return {
    id: 1,
    tenantId: 10,
    planKey,
    status: "ACTIVE",
    trialEndsAt: null,
    currentPeriodEndsAt: new Date("2030-01-01T00:00:00Z"),
    graceEndsAt: null,
    provider: null,
    providerCustomerId: null,
    providerSubscriptionId: null,
    isInternal: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...options,
  };
}
describe("Kevoxx subscription entitlements", () => {
  it("enforces product and active-user quotas per plan", () => {
    expect(() =>
      requirePlanLimit(subscription("BASIC"), "products", 499)
    ).not.toThrow();
    expect(() =>
      requirePlanLimit(subscription("BASIC"), "products", 500)
    ).toThrow();
    expect(() =>
      requirePlanLimit(subscription("INTERMEDIARIO"), "users", 2)
    ).not.toThrow();
    expect(() =>
      requirePlanLimit(subscription("INTERMEDIARIO"), "users", 3)
    ).toThrow();
    expect(() =>
      requirePlanLimit(subscription("PRO"), "products", 10_000)
    ).toThrow();
    expect(() =>
      requirePlanLimit(subscription("PRO_PLUS"), "users", 19)
    ).not.toThrow();
  });
  it("locks premium financial/export features on Basic", () => {
    expect(() => requireFeature(subscription("BASIC"), "financial")).toThrow();
    expect(() => requireFeature(subscription("BASIC"), "exports")).toThrow();
    expect(() =>
      requireFeature(subscription("INTERMEDIARIO"), "financial")
    ).not.toThrow();
  });
  it("makes an expired trial read-only while preserving normal reads", () => {
    const expired = subscription("BASIC", {
      status: "TRIALING",
      trialEndsAt: new Date("2020-01-01T00:00:00Z"),
      currentPeriodEndsAt: null,
    });
    expect(canTenantWrite(expired, new Date("2025-01-01T00:00:00Z"))).toBe(
      false
    );
    expect(() => requireWritable(expired)).toThrow(
      /período de teste terminou/i
    );
  });
  it("allows the internal legacy subscription to remain writable and unlimited", () => {
    const internal = subscription("PRO_PLUS", { isInternal: true });
    expect(canTenantWrite(internal)).toBe(true);
    expect(() =>
      requirePlanLimit(internal, "products", 1_000_000)
    ).not.toThrow();
  });
});
