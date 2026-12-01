import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { writableProcedure, protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { requirePermission } from "../auth/middleware";
export const categoriesRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    db.getAllCategories(ctx.user!.tenantId)
  ),
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(({ input, ctx }) =>
      db.getCategoryById(input.id, ctx.user!.tenantId)
    ),
  create: writableProcedure
    .input(
      z.object({
        name: z.string().min(1, "Nome é obrigatório"),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "CREATE");
      const id = await db.createCategory(input, ctx.user!.tenantId);
      return { id, success: true };
    }),
  update: writableProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1, "Nome é obrigatório").optional(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "UPDATE");
      const { id, ...data } = input;
      await db.updateCategory(id, ctx.user!.tenantId, data);
      return { success: true };
    }),
  delete: writableProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "DELETE");
      try {
        await db.deleteCategory(input.id, ctx.user!.tenantId);
      } catch (error) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            error instanceof Error
              ? error.message
              : "Não foi possível excluir esta categoria.",
        });
      }
      return { success: true };
    }),
});
