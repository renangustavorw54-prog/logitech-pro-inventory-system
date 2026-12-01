import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import {
  generateBulkQRCodes,
  generateBulkBarcodes,
} from "../services/barcodeGenerator";
export const barcodesRouter = router({
  bulkQRCodes: protectedProcedure
    .input(z.object({ productIds: z.array(z.number()).max(500).optional() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user!.tenantId;
      const products = input.productIds
        ? await Promise.all(
            input.productIds.map(id => db.getProductById(id, tenantId))
          )
        : await db.getAllProducts(tenantId);
      return generateBulkQRCodes(products.filter(Boolean) as any);
    }),
  bulkBarcodes: protectedProcedure
    .input(z.object({ productIds: z.array(z.number()).max(500).optional() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user!.tenantId;
      const products = input.productIds
        ? await Promise.all(
            input.productIds.map(id => db.getProductById(id, tenantId))
          )
        : await db.getAllProducts(tenantId);
      const barcodes = await generateBulkBarcodes(
        products.filter(Boolean) as any
      );
      return barcodes.map(item => ({
        ...item,
        barcode: item.barcode.toString("base64"),
      }));
    }),
});
