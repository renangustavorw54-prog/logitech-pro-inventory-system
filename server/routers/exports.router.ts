import { featureProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { requirePermission } from "../auth/middleware";
import { analyzeMultipleProducts } from "../services/productTurnover";
import {
  exportProductsToExcel,
  exportTransactionsToExcel,
  exportTurnoverReportToExcel,
  exportCompleteReport,
} from "../services/excelExport";
import {
  exportProductsToPDF,
  exportTransactionsToPDF,
  exportTurnoverReportToPDF,
  exportLowStockReportToPDF,
} from "../services/pdfExport";

export const exportsRouter = router({
  productsExcel: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const data = exportProductsToExcel(
      await db.getAllProducts(ctx.user!.tenantId)
    );
    return { data: data.toString("base64") };
  }),
  productsPDF: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const data = exportProductsToPDF(
      await db.getAllProducts(ctx.user!.tenantId)
    );
    return { data: data.toString("base64") };
  }),
  transactionsExcel: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const data = exportTransactionsToExcel(
      await db.getAllTransactions(ctx.user!.tenantId)
    );
    return { data: data.toString("base64") };
  }),
  transactionsPDF: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const data = exportTransactionsToPDF(
      await db.getAllTransactions(ctx.user!.tenantId)
    );
    return { data: data.toString("base64") };
  }),
  turnoverExcel: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const tenantId = ctx.user!.tenantId;
    const data = exportTurnoverReportToExcel(
      analyzeMultipleProducts(
        await db.getAllProducts(tenantId),
        await db.getAllTransactions(tenantId)
      )
    );
    return { data: data.toString("base64") };
  }),
  turnoverPDF: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const tenantId = ctx.user!.tenantId;
    const data = exportTurnoverReportToPDF(
      analyzeMultipleProducts(
        await db.getAllProducts(tenantId),
        await db.getAllTransactions(tenantId)
      )
    );
    return { data: data.toString("base64") };
  }),
  completeReport: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const tenantId = ctx.user!.tenantId;
    const products = await db.getAllProducts(tenantId);
    const transactions = await db.getAllTransactions(tenantId);
    const data = exportCompleteReport(
      products,
      transactions,
      analyzeMultipleProducts(products, transactions)
    );
    return { data: data.toString("base64") };
  }),
  lowStockPDF: featureProcedure("exports").query(async ({ ctx }) => {
    requirePermission(ctx.user!.role as any, "EXPORT");
    const data = exportLowStockReportToPDF(
      await db.getLowStockProducts(ctx.user!.tenantId)
    );
    return { data: data.toString("base64") };
  }),
});
