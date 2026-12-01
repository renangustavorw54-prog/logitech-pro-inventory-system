import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { requirePermission } from "../auth/middleware";
import { checkLowStock } from "../services/stockAlert";

export const transactionsRouter = router({
  list: protectedProcedure.query(async () => {
    return await db.getAllTransactions();
  }),
  
  getByProduct: protectedProcedure
    .input(z.object({ productId: z.number() }))
    .query(async ({ input }) => {
      return await db.getTransactionsByProduct(input.productId);
    }),
  
  getByDateRange: protectedProcedure
    .input(z.object({
      startDate: z.date(),
      endDate: z.date(),
    }))
    .query(async ({ input }) => {
      return await db.getTransactionsByDateRange(input.startDate, input.endDate);
    }),
  
  create: protectedProcedure
    .input(z.object({
      productId: z.number(),
      type: z.enum(["ENTRADA", "SAIDA"]),
      quantity: z.number().min(1, "Quantidade deve ser maior que zero"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user.role as any, "CREATE");

      // Saldo e movimentação são gravados na mesma transação de banco:
      // ou os dois acontecem, ou nenhum deles.
      const result = await db.registerStockMovement({
        productId: input.productId,
        userId: ctx.user.id,
        type: input.type,
        quantity: input.quantity,
        notes: input.notes,
      });

      // Notificação é best-effort: uma falha aqui não desfaz a movimentação.
      try {
        await checkLowStock(result.product);
      } catch (error) {
        console.warn("[Alertas] Não foi possível notificar estoque baixo:", error);
      }

      return { id: result.transactionId, success: true, newQuantity: result.newQuantity };
    }),
});
