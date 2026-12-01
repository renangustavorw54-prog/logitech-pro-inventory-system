import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Boxes, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { PLAN_CATALOG, type PlanKey } from "../../../shared/plans";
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
import { formatBRL } from "@/lib/format";

export default function Register() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const register = trpc.auth.register.useMutation({
    onError: e => setError(e.message || "Não foi possível criar a conta."),
  });
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      await register.mutateAsync({
        companyName: String(form.get("companyName")),
        name: String(form.get("name")),
        email: String(form.get("email")),
        password: String(form.get("password")),
        planKey: String(form.get("planKey")) as PlanKey,
      });
      const me = await utils.auth.me.fetch();
      utils.auth.me.setData(undefined, me);
      setLocation("/");
    } catch {
      /* erro apresentado pelo onError da mutation */
    }
  };
  return (
    <div className="min-h-screen bg-muted/40 p-4 flex items-center justify-center">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            <Boxes className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold">Comece com a Kevoxx</h1>
          <p className="text-sm text-muted-foreground">
            Crie sua empresa e teste o plano escolhido por 14 dias. Nenhuma
            cobrança é feita nesta etapa.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Criar conta da empresa</CardTitle>
            <CardDescription>
              Você será o administrador inicial da empresa.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="companyName">Nome da empresa</Label>
                <Input
                  id="companyName"
                  name="companyName"
                  required
                  minLength={2}
                  maxLength={160}
                  autoComplete="organization"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Seu nome</Label>
                <Input
                  id="name"
                  name="name"
                  required
                  minLength={2}
                  autoComplete="name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha (mínimo 8 caracteres)</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="planKey">Plano para testar por 14 dias</Label>
                <select
                  id="planKey"
                  name="planKey"
                  defaultValue="BASIC"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {(
                    Object.values(PLAN_CATALOG) as Array<
                      (typeof PLAN_CATALOG)[PlanKey]
                    >
                  ).map(plan => (
                    <option key={plan.key} value={plan.key}>
                      {plan.name} — {formatBRL(plan.priceCents / 100)}/mês · até{" "}
                      {plan.maxProducts.toLocaleString("pt-BR")} produtos ·{" "}
                      {plan.maxUsers} usuário(s)
                    </option>
                  ))}
                </select>
              </div>
              {error && (
                <p
                  role="alert"
                  className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <Button
                type="submit"
                className="w-full"
                disabled={register.isPending}
              >
                {register.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Criando empresa...
                  </>
                ) : (
                  "Criar conta e iniciar teste"
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                Após os 14 dias, a conta fica somente para consulta até a
                ativação de uma assinatura. A cobrança recorrente online ainda
                não está conectada.
              </p>
            </form>
          </CardContent>
        </Card>
        <p className="text-center text-sm text-muted-foreground">
          Já tem uma conta?{" "}
          <Link href="/login" className="text-primary underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
