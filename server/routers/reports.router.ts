import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { generateStockAlertReport } from "../services/stockAlert";
import {
  analyzeProductTurnover,
  generateTurnoverReport,
  calculateTurnoverByPeriod,
  findStagnantProducts,
} from "../services/productTurnover";

export const reportsRouter = router({
  movementsByPeriod: protectedProcedure
    .input(z.object({ startDate: z.date(), endDate: z.date() }))
    .query(async ({ input, ctx }) => {
      const transactions = await db.getTransactionsByDateRange(
        input.startDate,
        input.endDate,
        ctx.user!.tenantId
      );
      const entradas = transactions.filter(t => t.type === "ENTRADA");
      const saidas = transactions.filter(t => t.type === "SAIDA");
      const byProduct = transactions.reduce(
        (acc, t) => {
          if (!acc[t.productId])
            acc[t.productId] = {
              productId: t.productId,
              productName: t.productName || "Desconhecido",
              entradas: 0,
              saidas: 0,
            };
          if (t.type === "ENTRADA") acc[t.productId].entradas += t.quantity;
          else acc[t.productId].saidas += t.quantity;
          return acc;
        },
        {} as Record<
          number,
          {
            productId: number;
            productName: string;
            entradas: number;
            saidas: number;
          }
        >
      );
      return {
        totalEntradas: entradas.reduce((s, t) => s + t.quantity, 0),
        totalSaidas: saidas.reduce((s, t) => s + t.quantity, 0),
        byProduct: Object.values(byProduct),
        transactions,
      };
    }),
  topProducts: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(10) }))
    .query(async ({ input, ctx }) => {
      const allTransactions = await db.getAllTransactions(ctx.user!.tenantId);
      const productMovements = allTransactions.reduce(
        (acc, t) => {
          if (!acc[t.productId])
            acc[t.productId] = {
              productId: t.productId,
              productName: t.productName || "Desconhecido",
              totalMovements: 0,
              totalQuantity: 0,
            };
          acc[t.productId].totalMovements += 1;
          acc[t.productId].totalQuantity += t.quantity;
          return acc;
        },
        {} as Record<
          number,
          {
            productId: number;
            productName: string;
            totalMovements: number;
            totalQuantity: number;
          }
        >
      );
      return Object.values(productMovements)
        .sort((a, b) => b.totalMovements - a.totalMovements)
        .slice(0, input.limit);
    }),
  productTurnover: protectedProcedure.query(async ({ ctx }) =>
    generateTurnoverReport(
      await db.getAllProducts(ctx.user!.tenantId),
      await db.getAllTransactions(ctx.user!.tenantId)
    )
  ),
  productTurnoverById: protectedProcedure
    .input(
      z.object({
        productId: z.number(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user!.tenantId;
      const product = await db.getProductById(input.productId, tenantId);
      if (!product) throw new Error("Produto não encontrado nesta empresa");
      const transactions = await db.getTransactionsByProduct(
        input.productId,
        tenantId
      );
      if (input.startDate && input.endDate)
        return calculateTurnoverByPeriod(
          product,
          transactions,
          input.startDate,
          input.endDate
        );
      return analyzeProductTurnover(product, transactions);
    }),
  stagnantProducts: protectedProcedure
    .input(z.object({ minDays: z.number().int().min(1).max(3650).default(30) }))
    .query(async ({ input, ctx }) =>
      findStagnantProducts(
        await db.getAllProducts(ctx.user!.tenantId),
        await db.getAllTransactions(ctx.user!.tenantId),
        input.minDays
      )
    ),
  stockAlerts: protectedProcedure.query(async ({ ctx }) =>
    generateStockAlertReport(await db.getAllProducts(ctx.user!.tenantId))
  ),
});
