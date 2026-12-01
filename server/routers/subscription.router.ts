import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import {
  isPlatformAdmin,
  canTenantWrite,
  subscriptionMessage,
} from "../services/entitlements";
import { PLAN_CATALOG } from "../../shared/plans";
function requirePlatformOperator(user: { role: string; email: string | null }) {
  if (user.role !== "ADMIN" || !isPlatformAdmin(user.email))
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Acesso restrito à equipe autorizada da plataforma.",
    });
}
export const subscriptionRouter = router({
  catalog: publicProcedure.query(() => PLAN_CATALOG),
  mine: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user!.tenantId;
    const [subscription, tenant, products, users] = await Promise.all([
      db.getSubscriptionByTenant(tenantId),
      db.getTenantById(tenantId),
      db.countTenantProducts(tenantId),
      db.countTenantUsers(tenantId),
    ]);
    if (!subscription)
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Assinatura não encontrada.",
      });
    const plan = PLAN_CATALOG[subscription.planKey];
    return {
      tenant: { id: tenantId, name: tenant?.name ?? "Empresa" },
      subscription,
      plan,
      usage: {
        products,
        users,
        maxProducts: plan.maxProducts,
        maxUsers: plan.maxUsers,
      },
      canWrite: canTenantWrite(subscription),
      message: subscriptionMessage(subscription),
      isPlatformAdmin:
        ctx.user!.role === "ADMIN" && isPlatformAdmin(ctx.user!.email),
    };
  }),
  platformTenants: protectedProcedure.query(async ({ ctx }) => {
    requirePlatformOperator(ctx.user!);
    return db.listTenantsWithSubscriptions();
  }),
  platformSetSubscription: protectedProcedure
    .input(
      z
        .object({
          tenantId: z.number().int().positive(),
          planKey: z
            .enum(["BASIC", "INTERMEDIARIO", "PRO", "PRO_PLUS"])
            .optional(),
          status: z
            .enum(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELED", "SUSPENDED"])
            .optional(),
          trialEndsAt: z.date().nullable().optional(),
          currentPeriodEndsAt: z.date().nullable().optional(),
          graceEndsAt: z.date().nullable().optional(),
        })
        .refine(
          value => Object.keys(value).some(key => key !== "tenantId"),
          "Informe ao menos um campo de assinatura"
        )
    )
    .mutation(async ({ input, ctx }) => {
      requirePlatformOperator(ctx.user!);
      const tenant = await db.getTenantById(input.tenantId);
      if (!tenant)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Empresa não encontrada.",
        });
      const existing = await db.getSubscriptionByTenant(input.tenantId);
      if (!existing)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Assinatura não encontrada.",
        });
      const effectiveStatus = input.status ?? existing.status;
      const effectivePeriodEnd =
        input.currentPeriodEndsAt === undefined
          ? existing.currentPeriodEndsAt
          : input.currentPeriodEndsAt;
      const effectiveTrialEnd =
        input.trialEndsAt === undefined
          ? existing.trialEndsAt
          : input.trialEndsAt;
      const effectiveGraceEnd =
        input.graceEndsAt === undefined
          ? existing.graceEndsAt
          : input.graceEndsAt;
      const now = new Date();
      if (
        effectiveStatus === "ACTIVE" &&
        !existing.isInternal &&
        (!effectivePeriodEnd || effectivePeriodEnd <= now)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Uma assinatura ativa precisa de data futura para encerramento do período.",
        });
      }
      if (
        effectiveStatus === "TRIALING" &&
        (!effectiveTrialEnd || effectiveTrialEnd <= now)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Um trial precisa de data futura de encerramento.",
        });
      }
      if (
        effectiveStatus === "PAST_DUE" &&
        (!effectiveGraceEnd || effectiveGraceEnd <= now)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Uma assinatura vencida precisa de prazo de tolerância futuro.",
        });
      }
      const { tenantId, ...data } = input;
      await db.updateTenantSubscription(tenantId, data);
      return {
        success: true,
        note: "Alteração manual de operação; não processa nem confirma cobrança.",
      };
    }),
});
