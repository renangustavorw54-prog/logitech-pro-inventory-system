import { useMemo, useState } from "react";
import { AlertTriangle, Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { usePermissions } from "@/hooks/usePermissions";
import { formatNumber, parseLocalDate, toDateInputValue } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/** Baixa um arquivo base64 vindo do backend. */
function downloadBase64(base64: string, filename: string, mime: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const { canExport } = usePermissions();
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return toDateInputValue(date);
  });
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));

  const utils = trpc.useUtils();

  const movementsQuery = trpc.reports.movementsByPeriod.useQuery({
    startDate: parseLocalDate(startDate),
    endDate: parseLocalDate(endDate),
  });
  const topProductsQuery = trpc.reports.topProducts.useQuery({ limit: 10 });

  const exportReport = async (format: "pdf" | "excel") => {
    try {
      toast.info(format === "pdf" ? "Gerando PDF..." : "Gerando planilha...");
      const result =
        format === "pdf"
          ? await utils.client.exports.completeReport.query()
          : await utils.client.exports.turnoverExcel.query();

      if (format === "pdf") {
        downloadBase64(result.data, "relatorio-kevoxx.pdf", "application/pdf");
      } else {
        downloadBase64(
          result.data,
          "relatorio-kevoxx.xlsx",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
      }
      toast.success("Relatório gerado!");
    } catch (error: any) {
      toast.error(error?.message || "Não foi possível gerar o relatório");
    }
  };

  const movementsData = movementsQuery.data;
  const topProductsData = topProductsQuery.data;
  const isLoading = movementsQuery.isLoading || topProductsQuery.isLoading;
  const error = movementsQuery.error ?? topProductsQuery.error;

  const movementsChartData = useMemo(() => {
    if (!movementsData) return [];
    return [
      { name: "Entradas", value: movementsData.totalEntradas, fill: CHART_COLORS[0] },
      { name: "Saídas", value: movementsData.totalSaidas, fill: CHART_COLORS[1] },
    ];
  }, [movementsData]);

  const productChartData = useMemo(() => {
    if (!movementsData?.byProduct) return [];
    return [...movementsData.byProduct]
      .sort((a, b) => b.entradas + b.saidas - (a.entradas + a.saidas))
      .slice(0, 10)
      .map((product) => ({
        name: product.productName,
        entradas: product.entradas,
        saidas: product.saidas,
      }));
  }, [movementsData]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Relatórios</h1>
        <Card>
          <CardContent className="pt-6">
            <div className="h-96 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Relatórios</h1>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
            <p className="text-muted-foreground">Erro ao carregar relatórios: {error.message}</p>
            <Button variant="outline" onClick={() => movementsQuery.refetch()}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Relatórios e Análises</h1>
          <p className="text-muted-foreground">Visualize dados e tendências do seu estoque</p>
        </div>
        {canExport && (
          <div className="flex gap-2">
            <Button onClick={() => exportReport("pdf")} variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              Exportar PDF
            </Button>
            <Button onClick={() => exportReport("excel")} variant="outline">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Exportar Excel
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Período de Análise</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="startDate">Data Inicial</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="endDate">Data Final</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Total de Entradas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {formatNumber(movementsData?.totalEntradas)}
            </div>
            <p className="text-sm text-muted-foreground">Unidades adicionadas ao estoque</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total de Saídas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">
              {formatNumber(movementsData?.totalSaidas)}
            </div>
            <p className="text-sm text-muted-foreground">Unidades retiradas do estoque</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Distribuição de Movimentações</CardTitle>
        </CardHeader>
        <CardContent>
          {movementsChartData.some((entry) => entry.value > 0) ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={movementsChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${formatNumber(value as number)}`}
                  outerRadius={100}
                  dataKey="value"
                >
                  {movementsChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatNumber(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhuma movimentação no período</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Movimentações por Produto</CardTitle>
        </CardHeader>
        <CardContent>
          {productChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={productChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="entradas" fill={CHART_COLORS[0]} name="Entradas" />
                <Bar dataKey="saidas" fill={CHART_COLORS[1]} name="Saídas" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhum dado disponível</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top 10 Produtos Mais Movimentados</CardTitle>
        </CardHeader>
        <CardContent>
          {topProductsData && topProductsData.length > 0 ? (
            <div className="space-y-4">
              {topProductsData.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center justify-between border-b pb-3 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold text-sm">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{product.productName}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatNumber(product.totalMovements)} movimentações
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{formatNumber(product.totalQuantity)}</p>
                    <p className="text-xs text-muted-foreground">unidades</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Download className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhum dado disponível</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
