import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import {
  requireFeature as assertFeature,
  requireWritable as assertWritable,
} from "../services/entitlements";
import type { PlanFeature } from "../../shared/plans";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  if (!ctx.user.tenantId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Conta sem empresa associada. Fale com o suporte.",
    });
  }
  if (!ctx.subscription) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Assinatura da empresa não encontrada. Fale com o suporte.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      subscription: ctx.subscription,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const writableProcedure = protectedProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    assertWritable(ctx.subscription);
    return next({ ctx });
  })
);

export function featureProcedure(feature: PlanFeature) {
  return protectedProcedure.use(
    t.middleware(async ({ ctx, next }) => {
      assertFeature(ctx.subscription, feature);
      return next({ ctx });
    })
  );
}

export const adminProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "ADMIN") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  })
);

export const adminWritableProcedure = writableProcedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (ctx.user!.role !== "ADMIN") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({ ctx });
  })
);
