import { TRPCError } from "@trpc/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import * as db from "../db";
import { requireAdmin, requirePermission } from "../auth/middleware";
import { hashPassword } from "../auth/password";
import {
  adminProcedure,
  adminWritableProcedure,
  protectedProcedure,
  router,
} from "../_core/trpc";
import { requirePlanLimit } from "../services/entitlements";
const roleSchema = z.enum(["ADMIN", "ESTOQUE", "VISUALIZACAO"]);
export const usersRouter = router({
  list: adminProcedure.query(({ ctx }) => db.getAllUsers(ctx.user!.tenantId)),
  create: adminWritableProcedure
    .input(
      z.object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(8),
        role: roleSchema.default("VISUALIZACAO"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "CREATE");
      if (await db.getUserByEmail(input.email))
        throw new TRPCError({
          code: "CONFLICT",
          message: "Já existe um usuário com este e-mail.",
        });
      const tenantId = ctx.user!.tenantId;
      requirePlanLimit(
        ctx.subscription,
        "users",
        await db.countTenantUsers(tenantId)
      );
      const id = await db.createUser(
        {
          tenantId,
          openId: `local-${randomBytes(12).toString("hex")}`,
          name: input.name,
          email: input.email.trim().toLowerCase(),
          passwordHash: await hashPassword(input.password),
          role: input.role,
        },
        ctx.subscription!
      );
      return { id, success: true } as const;
    }),
  update: adminWritableProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(2).optional(),
        role: roleSchema.optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "UPDATE");
      const tenantId = ctx.user!.tenantId;
      const target = await db.getUserByTenantId(input.id, tenantId);
      if (!target)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado nesta empresa.",
        });
      if (input.isActive === true && !target.isActive)
        requirePlanLimit(
          ctx.subscription,
          "users",
          await db.countTenantUsers(tenantId)
        );
      const removingAdmin =
        target.role === "ADMIN" &&
        ((input.role !== undefined && input.role !== "ADMIN") ||
          input.isActive === false);
      if (removingAdmin && (await db.countAdmins(tenantId)) <= 1)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A empresa precisa de pelo menos um administrador ativo.",
        });
      if (input.id === ctx.user!.id && input.isActive === false)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Você não pode desativar o seu próprio usuário.",
        });
      const { id, ...data } = input;
      await db.updateUser(id, tenantId, data, ctx.subscription!);
      return { success: true } as const;
    }),
  resetPassword: adminWritableProcedure
    .input(z.object({ id: z.number(), newPassword: z.string().min(8) }))
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "UPDATE");
      if (!(await db.getUserByTenantId(input.id, ctx.user!.tenantId)))
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado nesta empresa.",
        });
      await db.updateUser(input.id, ctx.user!.tenantId, {
        passwordHash: await hashPassword(input.newPassword),
      });
      return { success: true } as const;
    }),
  updateProfile: protectedProcedure
    .input(z.object({ name: z.string().min(2, "Informe o nome") }))
    .mutation(async ({ input, ctx }) => {
      await db.updateUser(ctx.user!.id, ctx.user!.tenantId, {
        name: input.name,
      });
      return { success: true } as const;
    }),
  _guard: protectedProcedure.query(({ ctx }) => {
    requireAdmin(ctx.user!.role);
    return { ok: true } as const;
  }),
});
