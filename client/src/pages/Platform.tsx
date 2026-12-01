import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  PLAN_CATALOG,
  type PlanKey,
  type SubscriptionStatus,
} from "../../../shared/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
const statusLabel: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Ativa",
  PAST_DUE: "Vencida",
  CANCELED: "Cancelada",
  SUSPENDED: "Suspensa",
};
function toInputDate(value?: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function endOfSelectedDate(value: FormDataEntryValue | null) {
  if (!value) return undefined;
  const date = new Date(`${String(value)}T23:59:59.999`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
export default function Platform() {
  const [tenantId, setTenantId] = useState("");
  const utils = trpc.useUtils();
  const { data: account } = trpc.subscription.mine.useQuery();
  const {
    data: tenants,
    isLoading,
    error,
  } = trpc.subscription.platformTenants.useQuery(undefined, {
    enabled: !!account?.isPlatformAdmin,
  });
  const update = trpc.subscription.platformSetSubscription.useMutation({
    onSuccess: async () => {
      toast.success("Assinatura atualizada manualmente.");
      await utils.subscription.platformTenants.invalidate();
    },
    onError: e => toast.error(e.message),
  });
  const selected = tenants?.find(item => String(item.id) === tenantId);
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status")) as SubscriptionStatus;
    const date = endOfSelectedDate(form.get("effectiveDate"));
    const data: {
      tenantId: number;
      planKey: PlanKey;
      status: SubscriptionStatus;
      trialEndsAt?: Date;
      currentPeriodEndsAt?: Date;
      graceEndsAt?: Date;
    } = {
      tenantId: selected.id,
      planKey: String(form.get("planKey")) as PlanKey,
      status,
    };
    if (status === "TRIALING" && date) data.trialEndsAt = date;
    if (status === "ACTIVE" && date) data.currentPeriodEndsAt = date;
    if (status === "PAST_DUE" && date) data.graceEndsAt = date;
    await update.mutateAsync(data);
  };
  if (!account?.isPlatformAdmin)
    return (
      <Card>
        <CardContent className="py-12 text-center">
          Esta página é restrita aos operadores autorizados da plataforma.
        </CardContent>
      </Card>
    );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Operação da plataforma</h1>
        <p className="text-muted-foreground">
          Gestão manual de tenants e assinaturas. Nenhum pagamento é processado
          nesta tela.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Empresas cadastradas</CardTitle>
          <CardDescription>
            As operações são autorizadas novamente no servidor em cada
            solicitação.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p>Carregando empresas...</p>
          ) : error ? (
            <p className="text-destructive">{error.message}</p>
          ) : (
            <div className="space-y-3">
              {tenants?.map(row => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setTenantId(String(row.id))}
                  className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted ${tenantId === String(row.id) ? "border-primary bg-muted" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{row.name}</span>
                    <span className="flex items-center gap-2">
                      <Badge variant="outline">
                        {row.subscription
                          ? PLAN_CATALOG[row.subscription.planKey].name
                          : "Sem plano"}
                      </Badge>
                      <Badge>
                        {row.subscription
                          ? (statusLabel[row.subscription.status] ??
                            row.subscription.status)
                          : "Sem assinatura"}
                      </Badge>
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Tenant #{row.id} · criado em{" "}
                    {new Date(row.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      {selected?.subscription && (
        <Card>
          <CardHeader>
            <CardTitle>Ajuste manual — {selected.name}</CardTitle>
            <CardDescription>
              Plano/status são editados por operador. Para status Ativo, informe
              a data final do período pago.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="planKey">Plano</Label>
                <select
                  id="planKey"
                  name="planKey"
                  defaultValue={selected.subscription.planKey}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {Object.values(PLAN_CATALOG).map(plan => (
                    <option key={plan.key} value={plan.key}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  name="status"
                  defaultValue={selected.subscription.status}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {Object.entries(statusLabel).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="effectiveDate">
                  Data final aplicável ao status (necessária para Ativa, Trial
                  ou Vencida)
                </Label>
                <Input
                  id="effectiveDate"
                  name="effectiveDate"
                  type="date"
                  defaultValue={toInputDate(
                    selected.subscription.status === "TRIALING"
                      ? selected.subscription.trialEndsAt
                      : selected.subscription.status === "PAST_DUE"
                        ? selected.subscription.graceEndsAt
                        : selected.subscription.currentPeriodEndsAt
                  )}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={update.isPending}>
                  {update.isPending ? "Salvando..." : "Salvar ajuste manual"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        Ao ativar assinatura, confirme a regularização fora do sistema. Este
        painel não consulta gateway, não cria cobrança e não recebe webhook.
      </p>
    </div>
  );
}
