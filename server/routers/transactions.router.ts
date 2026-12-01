import { z } from "zod";
import { writableProcedure, protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { requirePermission } from "../auth/middleware";
import { checkLowStock } from "../services/stockAlert";
export const transactionsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    db.getAllTransactions(ctx.user!.tenantId)
  ),
  getByProduct: protectedProcedure
    .input(z.object({ productId: z.number() }))
    .query(({ input, ctx }) =>
      db.getTransactionsByProduct(input.productId, ctx.user!.tenantId)
    ),
  getByDateRange: protectedProcedure
    .input(z.object({ startDate: z.date(), endDate: z.date() }))
    .query(({ input, ctx }) =>
      db.getTransactionsByDateRange(
        input.startDate,
        input.endDate,
        ctx.user!.tenantId
      )
    ),
  create: writableProcedure
    .input(
      z.object({
        productId: z.number(),
        type: z.enum(["ENTRADA", "SAIDA"]),
        quantity: z.number().min(1, "Quantidade deve ser maior que zero"),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "CREATE");
      const result = await db.registerStockMovement({
        tenantId: ctx.user!.tenantId,
        productId: input.productId,
        userId: ctx.user!.id,
        type: input.type,
        quantity: input.quantity,
        notes: input.notes,
      });
      try {
        await checkLowStock(result.product);
      } catch (error) {
        console.warn(
          "[Alertas] Não foi possível notificar estoque baixo:",
          error
        );
      }
      return {
        id: result.transactionId,
        success: true,
        newQuantity: result.newQuantity,
      };
    }),
});
