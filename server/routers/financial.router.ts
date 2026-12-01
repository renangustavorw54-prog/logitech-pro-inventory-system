import { z } from "zod";
import { featureProcedure, router } from "../_core/trpc";
import * as db from "../db";
import {
  calculateFinancialStats,
  analyzeProbabilities,
} from "../services/financialAnalysis";
export const financialRouter = router({
  financialStats: featureProcedure("financial").query(async ({ ctx }) =>
    calculateFinancialStats(
      (await db.getAllProducts(ctx.user!.tenantId)) as any
    )
  ),
  probabilityAnalysis: featureProcedure("financial")
    .input(z.object({ productId: z.number().optional() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user!.tenantId;
      const transactions = await db.getAllTransactions(tenantId);
      if (input.productId) {
        const product = await db.getProductById(input.productId, tenantId);
        if (!product) throw new Error("Produto não encontrado nesta empresa");
        return [analyzeProbabilities(product as any, transactions as any)];
      }
      const products = await db.getAllProducts(tenantId);
      return products.map(p =>
        analyzeProbabilities(p as any, transactions as any)
      );
    }),
});
