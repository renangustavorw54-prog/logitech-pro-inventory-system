import { useState } from "react";
import { FileSpreadsheet, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { usePermissions } from "@/hooks/usePermissions";
import { formatBRL } from "@/lib/format";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** O Select devolve "none" quando nenhuma categoria é escolhida. */
function parseCategoryId(value: FormDataEntryValue | null): number | undefined {
  if (!value || value === "none") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function downloadBase64(base64: string, filename: string, mime: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Products() {
  const { canCreate, canUpdate, canDelete, canExport } = usePermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [filterCategory, setFilterCategory] = useState<string>("all");

  const utils = trpc.useUtils();
  const { data: products, isLoading } = trpc.products.list.useQuery();
  const { data: categories } = trpc.categories.list.useQuery();
  const createMutation = trpc.products.create.useMutation();
  const updateMutation = trpc.products.update.useMutation();
  const deleteMutation = trpc.products.delete.useMutation();

  const refresh = async () => {
    await Promise.all([
      utils.products.list.invalidate(),
      utils.dashboard.stats.invalidate(),
    ]);
  };

  const handleExportExcel = async () => {
    try {
      toast.info("Gerando planilha...");
      const result = await utils.client.exports.productsExcel.query();
      downloadBase64(
        result.data,
        "produtos-kevoxx.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      toast.success("Planilha gerada!");
    } catch (error: any) {
      toast.error(error?.message || "Não foi possível exportar");
    }
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await createMutation.mutateAsync({
        name: String(form.get("name")),
        categoryId: parseCategoryId(form.get("categoryId")),
        quantity: Number(form.get("quantity")),
        minStock: Number(form.get("minStock")),
        price: String(form.get("price")),
        cost: String(form.get("cost") || "0"),
      });
      toast.success("Produto criado com sucesso!");
      setIsCreateOpen(false);
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar produto");
    }
  };

  const handleEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await updateMutation.mutateAsync({
        id: editingProduct.id,
        name: String(form.get("name")),
        categoryId: parseCategoryId(form.get("categoryId")) ?? null,
        quantity: Number(form.get("quantity")),
        minStock: Number(form.get("minStock")),
        price: String(form.get("price")),
        cost: String(form.get("cost") || "0"),
      });
      toast.success("Produto atualizado com sucesso!");
      setIsEditOpen(false);
      setEditingProduct(null);
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Erro ao atualizar produto");
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (
      !confirm(
        `Tem certeza que deseja excluir o produto "${name}"?\n\nO histórico de movimentações deste produto também será apagado.`
      )
    )
      return;
    try {
      await deleteMutation.mutateAsync({ id });
      toast.success("Produto excluído com sucesso!");
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Erro ao excluir produto");
    }
  };

  const filteredProducts =
    products?.filter(
      (product) => filterCategory === "all" || product.categoryId?.toString() === filterCategory
    ) ?? [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Produtos</h1>
        <Card>
          <CardContent className="pt-6">
            <div className="h-64 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Produtos</h1>
          <p className="text-muted-foreground">Gerencie seu inventário de produtos</p>
        </div>

        <div className="flex gap-2">
          {canExport && (
            <Button variant="outline" onClick={handleExportExcel}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Exportar Excel
            </Button>
          )}

          {canCreate && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Novo Produto
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Criar Novo Produto</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <Label htmlFor="name">Nome do Produto *</Label>
                    <Input id="name" name="name" required />
                  </div>
                  <div>
                    <Label htmlFor="categoryId">Categoria</Label>
                    <Select name="categoryId" defaultValue="none">
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione uma categoria" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sem categoria</SelectItem>
                        {categories?.map((category) => (
                          <SelectItem key={category.id} value={category.id.toString()}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="quantity">Quantidade *</Label>
                      <Input id="quantity" name="quantity" type="number" min="0" defaultValue="0" required />
                    </div>
                    <div>
                      <Label htmlFor="minStock">Estoque Mínimo *</Label>
                      <Input id="minStock" name="minStock" type="number" min="0" defaultValue="5" required />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="price">Preço de venda (R$) *</Label>
                      <Input id="price" name="price" type="text" placeholder="0.00" defaultValue="0.00" required />
                    </div>
                    <div>
                      <Label htmlFor="cost">Custo (R$)</Label>
                      <Input id="cost" name="cost" type="text" placeholder="0.00" defaultValue="0.00" />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? "Criando..." : "Criar"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Lista de Produtos</CardTitle>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filtrar por categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories?.map((category) => (
                  <SelectItem key={category.id} value={category.id.toString()}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredProducts.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  <TableHead className="text-right">Mínimo</TableHead>
                  <TableHead className="text-right">Preço</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => {
                  const isLowStock = product.quantity <= product.minStock;
                  const isOutOfStock = product.quantity === 0;

                  return (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>{product.categoryName || "Sem categoria"}</TableCell>
                      <TableCell className="text-right">{product.quantity}</TableCell>
                      <TableCell className="text-right">{product.minStock}</TableCell>
                      <TableCell className="text-right">{formatBRL(product.price)}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatBRL(product.cost)}
                      </TableCell>
                      <TableCell>
                        {isOutOfStock ? (
                          <span className="text-xs font-semibold text-destructive">ESGOTADO</span>
                        ) : isLowStock ? (
                          <span className="text-xs font-semibold text-yellow-600">BAIXO</span>
                        ) : (
                          <span className="text-xs font-semibold text-green-600">OK</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingProduct(product);
                                setIsEditOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDelete(product.id, product.name)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhum produto encontrado</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Produto</DialogTitle>
          </DialogHeader>
          {editingProduct && (
            <form onSubmit={handleEdit} className="space-y-4">
              <div>
                <Label htmlFor="edit-name">Nome do Produto *</Label>
                <Input id="edit-name" name="name" defaultValue={editingProduct.name} required />
              </div>
              <div>
                <Label htmlFor="edit-categoryId">Categoria</Label>
                <Select name="categoryId" defaultValue={editingProduct.categoryId?.toString() || "none"}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {categories?.map((category) => (
                      <SelectItem key={category.id} value={category.id.toString()}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-quantity">Quantidade *</Label>
                  <Input
                    id="edit-quantity"
                    name="quantity"
                    type="number"
                    min="0"
                    defaultValue={editingProduct.quantity}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="edit-minStock">Estoque Mínimo *</Label>
                  <Input
                    id="edit-minStock"
                    name="minStock"
                    type="number"
                    min="0"
                    defaultValue={editingProduct.minStock}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-price">Preço de venda (R$) *</Label>
                  <Input
                    id="edit-price"
                    name="price"
                    type="text"
                    defaultValue={
                      typeof editingProduct.price === "string"
                        ? editingProduct.price
                        : Number(editingProduct.price).toFixed(2)
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="edit-cost">Custo (R$)</Label>
                  <Input
                    id="edit-cost"
                    name="cost"
                    type="text"
                    defaultValue={
                      typeof editingProduct.cost === "string"
                        ? editingProduct.cost
                        : Number(editingProduct.cost ?? 0).toFixed(2)
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditOpen(false);
                    setEditingProduct(null);
                  }}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Salvando..." : "Salvar"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
