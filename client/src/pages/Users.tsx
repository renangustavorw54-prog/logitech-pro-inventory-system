import { useState } from "react";
import { KeyRound, Plus, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { usePermissions } from "@/hooks/usePermissions";
import { formatDateTime, ROLE_LABELS } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function Users() {
  const { isAdmin } = usePermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const utils = trpc.useUtils();
  const { data: users, isLoading } = trpc.users.list.useQuery(undefined, {
    enabled: isAdmin,
  });
  const { data: planData } = trpc.subscription.mine.useQuery();
  const createUser = trpc.users.create.useMutation();
  const updateUser = trpc.users.update.useMutation();
  const resetPassword = trpc.users.resetPassword.useMutation();

  const refresh = () => utils.users.list.invalidate();

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await createUser.mutateAsync({
        name: String(form.get("name")),
        email: String(form.get("email")),
        password: String(form.get("password")),
        role:
          (form.get("role") as "ADMIN" | "ESTOQUE" | "VISUALIZACAO") ??
          "VISUALIZACAO",
      });
      toast.success("Usuário criado com sucesso!");
      setIsCreateOpen(false);
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar usuário");
    }
  };

  const handleResetPassword = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!resetUser) return;
    try {
      await resetPassword.mutateAsync({
        id: resetUser.id,
        newPassword: String(form.get("newPassword")),
      });
      toast.success("Senha redefinida!");
      setResetUser(null);
    } catch (error: any) {
      toast.error(error.message || "Erro ao redefinir senha");
    }
  };

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Usuários</h1>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Apenas administradores podem gerenciar usuários.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Usuários</h1>
          <p className="text-muted-foreground">
            Quem pode acessar o sistema e o que cada um pode fazer.{" "}
            {planData &&
              `${planData.usage.users} de ${planData.usage.maxUsers} usuários ativos no plano.`}
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button
              disabled={
                !!planData && planData.usage.users >= planData.usage.maxUsers
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo Usuário
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Usuário</DialogTitle>
              <DialogDescription>
                O usuário entra com este e-mail e senha. Você pode alterar o
                papel depois.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <Label htmlFor="name">Nome *</Label>
                <Input id="name" name="name" required minLength={2} />
              </div>
              <div>
                <Label htmlFor="email">E-mail *</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div>
                <Label htmlFor="password">Senha inicial *</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                />
              </div>
              <div>
                <Label htmlFor="role">Papel</Label>
                <Select name="role" defaultValue="ESTOQUE">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">
                      Administrador — acesso total
                    </SelectItem>
                    <SelectItem value="ESTOQUE">
                      Estoque — cria e movimenta
                    </SelectItem>
                    <SelectItem value="VISUALIZACAO">
                      Visualização — apenas leitura
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={createUser.isPending}>
                  {createUser.isPending ? "Criando..." : "Criar"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Equipe</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-48 bg-muted animate-pulse rounded" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users?.map(user => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.name || "—"}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Select
                        value={user.role}
                        onValueChange={async role => {
                          try {
                            await updateUser.mutateAsync({
                              id: user.id,
                              role: role as
                                | "ADMIN"
                                | "ESTOQUE"
                                | "VISUALIZACAO",
                            });
                            toast.success("Papel atualizado");
                            refresh();
                          } catch (error: any) {
                            toast.error(
                              error.message || "Erro ao atualizar papel"
                            );
                          }
                        }}
                      >
                        <SelectTrigger className="w-[190px] h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">
                            {ROLE_LABELS.ADMIN}
                          </SelectItem>
                          <SelectItem value="ESTOQUE">
                            {ROLE_LABELS.ESTOQUE}
                          </SelectItem>
                          <SelectItem value="VISUALIZACAO">
                            {ROLE_LABELS.VISUALIZACAO}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      {user.isActive ? (
                        <Badge variant="secondary" className="gap-1">
                          <UserCheck className="h-3 w-3" /> Ativo
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="gap-1 text-muted-foreground"
                        >
                          <UserX className="h-3 w-3" /> Inativo
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(user.lastSignedIn)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          title="Redefinir senha"
                          onClick={() =>
                            setResetUser({
                              id: user.id,
                              name: user.name || user.email || "",
                            })
                          }
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant={user.isActive ? "outline" : "default"}
                          onClick={async () => {
                            try {
                              await updateUser.mutateAsync({
                                id: user.id,
                                isActive: !user.isActive,
                              });
                              toast.success(
                                user.isActive
                                  ? "Usuário desativado"
                                  : "Usuário ativado"
                              );
                              refresh();
                            } catch (error: any) {
                              toast.error(
                                error.message || "Erro ao atualizar usuário"
                              );
                            }
                          }}
                        >
                          {user.isActive ? (
                            <UserX className="h-4 w-4" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" /> O que cada papel pode fazer
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3 text-sm">
          <div>
            <p className="font-medium mb-1">Administrador</p>
            <p className="text-muted-foreground">
              Tudo: produtos, movimentações, relatórios e usuários.
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">Estoque</p>
            <p className="text-muted-foreground">
              Cadastra produtos, registra entradas e saídas e exporta
              relatórios.
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">Visualização</p>
            <p className="text-muted-foreground">
              Consulta o estoque e exporta relatórios, sem alterar nada.
            </p>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={resetUser !== null}
        onOpenChange={open => !open && setResetUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Redefinir senha</DialogTitle>
            <DialogDescription>{resetUser?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <Label htmlFor="newPassword">Nova senha *</Label>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                required
                minLength={8}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetUser(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={resetPassword.isPending}>
                {resetPassword.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
