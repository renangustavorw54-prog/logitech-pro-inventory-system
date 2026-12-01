import { useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, PackageX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type MovementType = "ENTRADA" | "SAIDA";

export default function Movements() {
  const { canCreate } = usePermissions();
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [isExitOpen, setIsExitOpen] = useState(false);

  const utils = trpc.useUtils();
  const { data: products } = trpc.products.list.useQuery();
  const createMutation = trpc.transactions.create.useMutation();

  const refresh = async () => {
    await Promise.all([
      utils.products.list.invalidate(),
      utils.dashboard.stats.invalidate(),
      utils.transactions.list.invalidate(),
      utils.products.getLowStock.invalidate(),
    ]);
  };

  const submitMovement = async (
    event: React.FormEvent<HTMLFormElement>,
    type: MovementType
  ) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const productId = Number(form.get("productId"));
    if (!Number.isFinite(productId)) {
      toast.error("Selecione um produto");
      return;
    }

    try {
      await createMutation.mutateAsync({
        productId,
        type,
        quantity: Number(form.get("quantity")),
        notes: (form.get("notes") as string) || undefined,
      });
      toast.success(type === "ENTRADA" ? "Entrada registrada!" : "Saída registrada!");
      if (type === "ENTRADA") setIsEntryOpen(false);
      else setIsExitOpen(false);
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Erro ao registrar movimentação");
    }
  };

  const movementForm = (type: MovementType) => (
    <form onSubmit={(event) => submitMovement(event, type)} className="space-y-4">
      <div>
        <Label htmlFor={`${type}-productId`}>Produto *</Label>
        <Select name="productId" required>
          <SelectTrigger>
            <SelectValue placeholder="Selecione um produto" />
          </SelectTrigger>
          <SelectContent>
            {products?.map((product) => (
              <SelectItem key={product.id} value={product.id.toString()}>
                {product.name} (estoque: {product.quantity})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor={`${type}-quantity`}>Quantidade *</Label>
        <Input id={`${type}-quantity`} name="quantity" type="number" min="1" required />
      </div>
      <div>
        <Label htmlFor={`${type}-notes`}>Observações</Label>
        <Textarea
          id={`${type}-notes`}
          name="notes"
          rows={3}
          placeholder={type === "ENTRADA" ? "Fornecedor, nota fiscal..." : "Motivo da saída, cliente..."}
        />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => (type === "ENTRADA" ? setIsEntryOpen(false) : setIsExitOpen(false))}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={createMutation.isPending}>
          {createMutation.isPending ? "Registrando..." : "Registrar"}
        </Button>
      </DialogFooter>
    </form>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Movimentações</h1>
        <p className="text-muted-foreground">Registre entradas e saídas de estoque</p>
      </div>

      {!canCreate && (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Seu perfil é de visualização: você pode consultar o estoque, mas não registrar movimentações.
          </CardContent>
        </Card>
      )}

      {canCreate && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowUpCircle className="h-5 w-5 text-green-600" />
                Entrada de Estoque
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Registre a entrada de produtos no estoque, como compras ou devoluções.
              </p>
              <Dialog open={isEntryOpen} onOpenChange={setIsEntryOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full">
                    <ArrowUpCircle className="mr-2 h-4 w-4" />
                    Registrar Entrada
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Registrar Entrada de Estoque</DialogTitle>
                  </DialogHeader>
                  {movementForm("ENTRADA")}
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowDownCircle className="h-5 w-5 text-red-600" />
                Saída de Estoque
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Registre a saída de produtos do estoque, como vendas ou transferências.
              </p>
              <Dialog open={isExitOpen} onOpenChange={setIsExitOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full" variant="destructive">
                    <ArrowDownCircle className="mr-2 h-4 w-4" />
                    Registrar Saída
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Registrar Saída de Estoque</DialogTitle>
                  </DialogHeader>
                  {movementForm("SAIDA")}
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Estoque Atual</CardTitle>
        </CardHeader>
        <CardContent>
          {products && products.length > 0 ? (
            <Tabs defaultValue="all">
              <TabsList>
                <TabsTrigger value="all">Todos</TabsTrigger>
                <TabsTrigger value="low">Estoque Baixo</TabsTrigger>
              </TabsList>
              {(["all", "low"] as const).map((tab) => {
                const list =
                  tab === "all"
                    ? products
                    : products.filter((product) => product.quantity <= product.minStock);
                return (
                  <TabsContent key={tab} value={tab} className="space-y-3 pt-4">
                    {list.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">
                        Nenhum produto nesta condição.
                      </p>
                    ) : (
                      list.map((product) => (
                        <div
                          key={product.id}
                          className="flex items-center justify-between border-b pb-3 last:border-0"
                        >
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {product.categoryName || "Sem categoria"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold">{product.quantity}</p>
                            <p className="text-xs text-muted-foreground">
                              Mínimo: {product.minStock}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          ) : (
            <div className="text-center py-12">
              <PackageX className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhum produto cadastrado ainda</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
