import { Check, CreditCard, LockKeyhole, Package, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { PLAN_CATALOG } from "../../../shared/plans";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatBRL, formatDateTime, formatNumber } from "@/lib/format";
const statusLabel: Record<string, string> = {
  TRIALING: "Período de teste",
  ACTIVE: "Ativo",
  PAST_DUE: "Pagamento pendente",
  CANCELED: "Cancelado",
  SUSPENDED: "Suspenso",
};
function UsageBar({
  label,
  icon: Icon,
  value,
  limit,
}: {
  label: string;
  icon: typeof Package;
  value: number;
  limit: number;
}) {
  const percent = Math.min(100, limit > 0 ? (value / limit) * 100 : 0);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          {label}
        </span>
        <span className="font-medium">
          {formatNumber(value)} / {formatNumber(limit)}
        </span>
      </div>
      <Progress value={percent} />
    </div>
  );
}
export default function Plan() {
  const { data, isLoading, error } = trpc.subscription.mine.useQuery();
  if (isLoading)
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 animate-pulse rounded bg-muted" />
        <div className="h-56 animate-pulse rounded bg-muted" />
      </div>
    );
  if (error || !data)
    return (
      <Card>
        <CardContent className="py-10 text-center text-destructive">
          Não foi possível carregar os dados do plano. {error?.message}
        </CardContent>
      </Card>
    );
  const allPlans = Object.values(PLAN_CATALOG);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Plano e assinatura</h1>
        <p className="text-muted-foreground">Empresa: {data.tenant.name}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                {data.plan.name}
              </CardTitle>
              <CardDescription>
                {formatBRL(data.plan.priceCents / 100)} por mês, após ativação
              </CardDescription>
            </div>
            <Badge variant={data.canWrite ? "default" : "destructive"}>
              {statusLabel[data.subscription.status] ??
                data.subscription.status}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.subscription.status === "TRIALING" && (
              <p className="text-sm">
                Teste válido até{" "}
                <strong>{formatDateTime(data.subscription.trialEndsAt)}</strong>
                . Não há cobrança automática configurada.
              </p>
            )}
            {data.subscription.status !== "TRIALING" &&
              data.subscription.currentPeriodEndsAt && (
                <p className="text-sm">
                  Período até{" "}
                  <strong>
                    {formatDateTime(data.subscription.currentPeriodEndsAt)}
                  </strong>
                  .
                </p>
              )}
            <div
              className={`flex gap-2 rounded-md p-3 text-sm ${data.canWrite ? "bg-muted" : "bg-destructive/10 text-destructive"}`}
            >
              <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {data.canWrite
                  ? "Operações de escrita habilitadas para esta assinatura."
                  : data.message}
              </span>
            </div>
            {!data.canWrite && (
              <p className="text-sm text-muted-foreground">
                Para voltar a editar dados, a equipe autorizada da Kevoxx
                precisa regularizar a assinatura. As alterações de plano feitas
                por suporte são manuais; pagamentos online ainda não estão
                integrados.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Uso atual</CardTitle>
            <CardDescription>Limites aplicados no servidor</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <UsageBar
              label="Produtos"
              icon={Package}
              value={data.usage.products}
              limit={data.usage.maxProducts}
            />
            <UsageBar
              label="Usuários ativos"
              icon={Users}
              value={data.usage.users}
              limit={data.usage.maxUsers}
            />
          </CardContent>
        </Card>
      </div>
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold">Planos Kevoxx</h2>
          <p className="text-sm text-muted-foreground">
            Recursos e limites por empresa. A troca/ativação é realizada
            manualmente nesta etapa.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {allPlans.map(plan => (
            <Card
              key={plan.key}
              className={
                plan.key === data.subscription.planKey
                  ? "border-primary ring-1 ring-primary"
                  : ""
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {plan.key === data.subscription.planKey && (
                    <Badge>Atual</Badge>
                  )}
                </div>
                <CardDescription>
                  <span className="text-xl font-bold text-foreground">
                    {formatBRL(plan.priceCents / 100)}
                  </span>{" "}
                  / mês
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>Até {formatNumber(plan.maxProducts)} produtos</p>
                <p>Até {plan.maxUsers} usuário(s)</p>
                <p className="flex items-center gap-2">
                  {plan.features.financial ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <span className="w-4" />
                  )}
                  Análise financeira
                </p>
                <p className="flex items-center gap-2">
                  {plan.features.exports ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <span className="w-4" />
                  )}
                  Exportações
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
