import { TRPCError } from "@trpc/server";
import {
  PLAN_CATALOG,
  type PlanFeature,
  type PlanKey,
  type SubscriptionStatus,
} from "../../shared/plans";
import type { Subscription } from "../../drizzle/schema";

export function getPlan(planKey: PlanKey) {
  return PLAN_CATALOG[planKey];
}
export function canTenantWrite(
  subscription: Subscription | null | undefined,
  now = new Date()
): boolean {
  if (!subscription) return false;
  if (subscription.isInternal) return true;
  if (subscription.status === "ACTIVE") {
    return (
      !subscription.currentPeriodEndsAt ||
      subscription.currentPeriodEndsAt > now
    );
  }
  if (subscription.status === "TRIALING") {
    return !!subscription.trialEndsAt && subscription.trialEndsAt > now;
  }
  if (subscription.status === "PAST_DUE") {
    return !!subscription.graceEndsAt && subscription.graceEndsAt > now;
  }
  return false;
}
export function subscriptionMessage(
  subscription: Subscription | null | undefined,
  now = new Date()
) {
  if (!subscription) return "Assinatura não encontrada. Fale com o suporte.";
  if (
    subscription.status === "TRIALING" &&
    (!subscription.trialEndsAt || subscription.trialEndsAt <= now)
  ) {
    return "Seu período de teste terminou. O acesso está em modo de leitura até a regularização do plano.";
  }
  if (
    subscription.status === "PAST_DUE" &&
    (!subscription.graceEndsAt || subscription.graceEndsAt <= now)
  ) {
    return "A assinatura está vencida. O acesso está em modo de leitura até a regularização.";
  }
  if (subscription.status === "CANCELED")
    return "A assinatura foi cancelada. Os dados continuam disponíveis para consulta; exportações dependem dos recursos do plano.";
  if (subscription.status === "SUSPENDED")
    return "A assinatura está suspensa. Fale com o suporte para reativar.";
  if (
    subscription.status === "ACTIVE" &&
    subscription.currentPeriodEndsAt &&
    subscription.currentPeriodEndsAt <= now
  ) {
    return "O período da assinatura terminou. O acesso está em modo de leitura até a renovação.";
  }
  return "Seu plano não permite esta operação.";
}
export function requireWritable(subscription: Subscription | null | undefined) {
  if (!canTenantWrite(subscription)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: subscriptionMessage(subscription),
    });
  }
}
export function requireFeature(
  subscription: Subscription | null | undefined,
  feature: PlanFeature
) {
  if (!subscription)
    throw new TRPCError({
      code: "FORBIDDEN",
      message: subscriptionMessage(subscription),
    });
  const plan = PLAN_CATALOG[subscription.planKey];
  if (!plan.features[feature]) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Este recurso está disponível a partir do plano Intermediário. Consulte a página Plano para conhecer as opções.`,
    });
  }
}
export function requirePlanLimit(
  subscription: Subscription | null | undefined,
  resource: "products" | "users",
  currentCount: number
) {
  if (!subscription)
    throw new TRPCError({
      code: "FORBIDDEN",
      message: subscriptionMessage(subscription),
    });
  if (subscription.isInternal) return;
  const plan = PLAN_CATALOG[subscription.planKey];
  const limit = resource === "products" ? plan.maxProducts : plan.maxUsers;
  if (currentCount >= limit) {
    const label = resource === "products" ? "produtos" : "usuários ativos";
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `O plano ${plan.name} permite até ${limit} ${label}. Faça upgrade na página Plano para continuar.`,
    });
  }
}
export function isPlatformAdmin(email: string | null | undefined): boolean {
  const allowlist = (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
  return !!email && allowlist.includes(email.trim().toLowerCase());
}
export function isSubscriptionStatus(
  value: string
): value is SubscriptionStatus {
  return ["TRIALING", "ACTIVE", "PAST_DUE", "CANCELED", "SUSPENDED"].includes(
    value
  );
}
export function isPlanKey(value: string): value is PlanKey {
  return Object.prototype.hasOwnProperty.call(PLAN_CATALOG, value);
}
