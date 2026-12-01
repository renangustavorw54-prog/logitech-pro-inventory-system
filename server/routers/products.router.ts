import { z } from "zod";
import { writableProcedure, protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { requirePermission } from "../auth/middleware";
import { requirePlanLimit } from "../services/entitlements";
import { generateStockAlertReport } from "../services/stockAlert";
import {
  generateProductQRCode,
  generateProductBarcode,
  generateProductLabel,
} from "../services/barcodeGenerator";
export const productsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    db.getAllProducts(ctx.user!.tenantId)
  ),
  listWithStockAnalysis: protectedProcedure.query(async ({ ctx }) => {
    const products = await db.getAllProducts(ctx.user!.tenantId);
    const alertReport = generateStockAlertReport(products);
    return { products, alerts: alertReport.alerts };
  }),
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(({ input, ctx }) => db.getProductById(input.id, ctx.user!.tenantId)),
  getByCategory: protectedProcedure
    .input(z.object({ categoryId: z.number() }))
    .query(({ input, ctx }) =>
      db.getProductsByCategory(input.categoryId, ctx.user!.tenantId)
    ),
  getLowStock: protectedProcedure.query(({ ctx }) =>
    db.getLowStockProducts(ctx.user!.tenantId)
  ),
  create: writableProcedure
    .input(
      z.object({
        name: z.string().min(1, "Nome é obrigatório"),
        categoryId: z.number().optional(),
        quantity: z.number().min(0, "Quantidade deve ser positiva").default(0),
        minStock: z
          .number()
          .min(0, "Estoque mínimo deve ser positivo")
          .default(5),
        price: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, "Preço inválido")
          .default("0.00"),
        cost: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, "Custo inválido")
          .default("0.00"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "CREATE");
      requirePlanLimit(
        ctx.subscription,
        "products",
        await db.countTenantProducts(ctx.user!.tenantId)
      );
      const id = await db.createProduct(
        input,
        ctx.user!.tenantId,
        ctx.subscription!
      );
      return { id, success: true };
    }),
  update: writableProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1, "Nome é obrigatório").optional(),
        categoryId: z.number().optional().nullable(),
        quantity: z.number().min(0).optional(),
        minStock: z.number().min(0).optional(),
        price: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, "Preço inválido")
          .optional(),
        cost: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, "Custo inválido")
          .optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "UPDATE");
      const { id, ...data } = input;
      await db.updateProduct(id, ctx.user!.tenantId, data);
      return { success: true };
    }),
  delete: writableProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      requirePermission(ctx.user!.role as any, "DELETE");
      await db.deleteProduct(input.id, ctx.user!.tenantId);
      return { success: true };
    }),
  generateQRCode: protectedProcedure
    .input(z.object({ productId: z.number() }))
    .query(async ({ input, ctx }) => {
      const product = await db.getProductById(
        input.productId,
        ctx.user!.tenantId
      );
      if (!product) throw new Error("Produto não encontrado");
      return { qrCode: await generateProductQRCode(product) };
    }),
  generateBarcode: protectedProcedure
    .input(z.object({ productId: z.number() }))
    .query(async ({ input, ctx }) => {
      const product = await db.getProductById(
        input.productId,
        ctx.user!.tenantId
      );
      if (!product) throw new Error("Produto não encontrado");
      const barcode = await generateProductBarcode(product);
      return { barcode: barcode.toString("base64") };
    }),
  generateLabel: protectedProcedure
    .input(z.object({ productId: z.number() }))
    .query(async ({ input, ctx }) => {
      const product = await db.getProductById(
        input.productId,
        ctx.user!.tenantId
      );
      if (!product) throw new Error("Produto não encontrado");
      const label = await generateProductLabel(product);
      return { ...label, barcode: label.barcode.toString("base64") };
    }),
});
