export const PLAN_CATALOG = {
  BASIC: {
    key: "BASIC",
    name: "Básico",
    priceCents: 4900,
    maxProducts: 500,
    maxUsers: 1,
    features: { financial: false, exports: false },
  },
  INTERMEDIARIO: {
    key: "INTERMEDIARIO",
    name: "Intermediário",
    priceCents: 8900,
    maxProducts: 2500,
    maxUsers: 3,
    features: { financial: true, exports: true },
  },
  PRO: {
    key: "PRO",
    name: "Pro",
    priceCents: 15900,
    maxProducts: 10000,
    maxUsers: 8,
    features: { financial: true, exports: true },
  },
  PRO_PLUS: {
    key: "PRO_PLUS",
    name: "Pro Plus",
    priceCents: 29900,
    maxProducts: 25000,
    maxUsers: 20,
    features: { financial: true, exports: true },
  },
} as const;

export type PlanKey = keyof typeof PLAN_CATALOG;
export type PlanFeature = keyof (typeof PLAN_CATALOG)[PlanKey]["features"];
export type SubscriptionStatus =
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "SUSPENDED";
export const TRIAL_DAYS = 14;
export const PAYMENT_GRACE_DAYS = 7;
