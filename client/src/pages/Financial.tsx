import { AlertTriangle, BarChart3, DollarSign, ShieldCheck, TrendingUp } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatBRL, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const RISK_LABELS: Record<string, string> = {
  LOW: "Baixo",
  MEDIUM: "Médio",
  HIGH: "Alto",
};

export default function Financial() {
  const statsQuery = trpc.financial.financialStats.useQuery();
  const probabilityQuery = trpc.financial.probabilityAnalysis.useQuery({});

  const isLoading = statsQuery.isLoading || probabilityQuery.isLoading;
  const error = statsQuery.error ?? probabilityQuery.error;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Financeiro & Probabilidades</h1>
        <Card>
          <CardContent className="pt-6">
            <div className="h-64 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Financeiro & Probabilidades</h1>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
            <p className="text-muted-foreground">
              Não foi possível carregar a análise financeira: {error.message}
            </p>
            <Button
              variant="outline"
              onClick={() => {
                statsQuery.refetch();
                probabilityQuery.refetch();
              }}
            >
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stats = statsQuery.data;
  const probabilities = probabilityQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Gestão de Banca & Probabilidades</h1>
        <p className="text-muted-foreground">Análise financeira avançada e previsões de giro</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Investimento Total</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatBRL(stats?.totalInvestment)}</div>
            <p className="text-xs text-muted-foreground">Custo total do estoque</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lucro Potencial</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatBRL(stats?.totalPotentialProfit)}
            </div>
            <p className="text-xs text-muted-foreground">Expectativa de retorno</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ROI Médio</CardTitle>
            <BarChart3 className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(stats?.averageROI, 2)}%</div>
            <p className="text-xs text-muted-foreground">Retorno sobre investimento</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Itens de Alto Valor</CardTitle>
            <ShieldCheck className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.topValueItems.length ?? 0}</div>
            <p className="text-xs text-muted-foreground">Produtos com melhor margem</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Itens por ROI</CardTitle>
          </CardHeader>
          <CardContent>
            {stats && stats.topValueItems.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-right">ROI (%)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.topValueItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell className="text-right font-medium text-green-600">
                        {formatNumber(item.roi, 2)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                Cadastre produtos com preço e custo para ver o ROI.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Análise de Probabilidade de Venda</CardTitle>
          </CardHeader>
          <CardContent>
            {probabilities.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead>Probabilidade</TableHead>
                    <TableHead>Risco</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {probabilities.slice(0, 5).map((p) => (
                    <TableRow key={p.productId}>
                      <TableCell>{p.productName}</TableCell>
                      <TableCell>{formatNumber(p.sellProbability * 100)}%</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            p.riskLevel === "LOW"
                              ? "default"
                              : p.riskLevel === "MEDIUM"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {RISK_LABELS[p.riskLevel] ?? p.riskLevel}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                Sem histórico de movimentações suficiente para estimar.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
