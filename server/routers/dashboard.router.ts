import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { generateStockAlertReport } from "../services/stockAlert";
export const dashboardRouter = router({
  stats: protectedProcedure.query(({ ctx }) =>
    db.getDashboardStats(ctx.user!.tenantId)
  ),
  statsWithAlerts: protectedProcedure.query(async ({ ctx }) => {
    const stats = await db.getDashboardStats(ctx.user!.tenantId);
    const products = await db.getAllProducts(ctx.user!.tenantId);
    const alertReport = generateStockAlertReport(products);
    return {
      ...stats,
      stockAlerts: {
        critical: alertReport.critical,
        low: alertReport.low,
        warning: alertReport.warning,
        total: alertReport.total,
      },
    };
  }),
});
