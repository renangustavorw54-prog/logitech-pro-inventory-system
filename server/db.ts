import { eq, desc, sql, and, gte, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, categories, products, transactions, InsertCategory, InsertProduct, InsertTransaction, Product } from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db) {
    if (!process.env.DATABASE_URL) {
      console.warn("⚠️ [Database] DATABASE_URL ausente.");
      return null;
    }

    try {
      _db = drizzle(process.env.DATABASE_URL);
      // Teste rápido de 3 segundos
      await Promise.race([
        _db.execute(sql`SELECT 1`),
        new Promise((_, reject) => setTimeout(() => reject(new Error("DB Timeout")), 3000))
      ]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("⚠️ [Database] Falha na conexão inicial:", errorMessage);
      // Não matamos o processo, permitimos que o tRPC tente novamente depois
      const tempDb = _db;
      _db = null;
      return tempDb;
    }
  }
  return _db;
}

/**
 * Extrai o id gerado por um INSERT. O driver MySQL2 devolve
 * `[ResultSetHeader, fields]`, por isso o `insertId` fica em `result[0]`.
 * (A versão anterior lia `result.insertId`, que sempre resultava em `NaN`.)
 */
function extractInsertId(result: unknown): number {
  if (Array.isArray(result)) {
    const header = result[0] as { insertId?: number } | undefined;
    if (header && typeof header.insertId === "number") return header.insertId;
  }
  const maybe = result as { insertId?: number } | null;
  if (maybe && typeof maybe.insertId === "number") return maybe.insertId;
  return 0;
}

// ============================================================================
// Users
// ============================================================================

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalized = email.trim().toLowerCase();
  const result = await db.select().from(users).where(sql`lower(${users.email}) = ${normalized}`).limit(1);
  return result[0];
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
    })
    .from(users)
    .orderBy(users.name);
}

export async function createUser(data: {
  openId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: InsertUser["role"];
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(users).values({
    openId: data.openId,
    name: data.name,
    email: data.email,
    passwordHash: data.passwordHash,
    loginMethod: "email",
    role: data.role,
  });
  return extractInsertId(result);
}

export async function updateUser(
  id: number,
  data: Partial<Pick<InsertUser, "name" | "email" | "role" | "isActive" | "passwordHash">>
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.update(users).set(data).where(eq(users.id, id));
}

export async function touchLastSignedIn(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, id));
}

export async function countAdmins() {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(and(eq(users.role, "ADMIN"), eq(users.isActive, true)));
  return Number(row?.count ?? 0);
}

// ============================================================================
// Categories
// ============================================================================

export async function getAllCategories() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(categories).orderBy(categories.name);
}

export async function getCategoryById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return result[0];
}

export async function createCategory(data: InsertCategory) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(categories).values(data);
  return extractInsertId(result);
}

export async function updateCategory(id: number, data: Partial<InsertCategory>) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.update(categories).set(data).where(eq(categories.id, id));
}

export async function deleteCategory(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(products)
    .where(eq(products.categoryId, id));
  if (Number(total) > 0) {
    throw new Error(
      `Não é possível excluir: ${total} produto(s) ainda usam esta categoria.`
    );
  }
  await db.delete(categories).where(eq(categories.id, id));
}

// ============================================================================
// Products
// ============================================================================

const productSelection = {
  id: products.id,
  name: products.name,
  categoryId: products.categoryId,
  categoryName: categories.name,
  quantity: products.quantity,
  minStock: products.minStock,
  price: products.price,
  cost: products.cost,
  roi: products.roi,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
};

export async function getAllProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .orderBy(products.name);
}

export async function getProductById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.id, id))
    .limit(1);
  return result[0];
}

export async function getProductsByCategory(categoryId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(products).where(eq(products.categoryId, categoryId));
}

export async function getLowStockProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select(productSelection)
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(sql`${products.quantity} <= ${products.minStock}`)
    .orderBy(products.quantity);
}

/** ROI = margem sobre o custo. Sem custo informado, fica zerado. */
function calculateRoi(price?: string | null, cost?: string | null): string | undefined {
  const priceValue = Number(price);
  const costValue = Number(cost);
  if (!Number.isFinite(priceValue) || !Number.isFinite(costValue) || costValue <= 0) {
    return undefined;
  }
  return ((priceValue - costValue) / costValue * 100).toFixed(2);
}

export async function createProduct(data: InsertProduct) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const roi = calculateRoi(data.price, data.cost);
  const result = await db
    .insert(products)
    .values(roi ? { ...data, roi } : data);
  return extractInsertId(result);
}

export async function updateProduct(id: number, data: Partial<InsertProduct>) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const current = await getProductById(id);
  if (!current) throw new Error("Produto não encontrado");
  const roi = calculateRoi(
    data.price ?? current.price,
    data.cost ?? current.cost
  );
  await db
    .update(products)
    .set(roi ? { ...data, roi } : data)
    .where(eq(products.id, id));
}

/**
 * Remove o produto e seu histórico de movimentações.
 * Sem isso, a chave estrangeira de transactions impede a exclusão
 * e o usuário recebe um erro cru do banco.
 */
export async function deleteProduct(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.transaction(async (tx) => {
    await tx.delete(transactions).where(eq(transactions.productId, id));
    await tx.delete(products).where(eq(products.id, id));
  });
}

export async function updateProductQuantity(id: number, quantity: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.update(products).set({ quantity }).where(eq(products.id, id));
}

// ============================================================================
// Transactions
// ============================================================================

const transactionSelection = {
  id: transactions.id,
  productId: transactions.productId,
  productName: products.name,
  userId: transactions.userId,
  userName: users.name,
  type: transactions.type,
  quantity: transactions.quantity,
  notes: transactions.notes,
  createdAt: transactions.createdAt,
};

export async function getAllTransactions() {
  const db = await getDb();
  if (!db) return [];
  return db.select(transactionSelection)
    .from(transactions)
    .leftJoin(products, eq(transactions.productId, products.id))
    .leftJoin(users, eq(transactions.userId, users.id))
    .orderBy(desc(transactions.createdAt));
}

export async function getTransactionsByProduct(productId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select(transactionSelection)
    .from(transactions)
    .leftJoin(products, eq(transactions.productId, products.id))
    .leftJoin(users, eq(transactions.userId, users.id))
    .where(eq(transactions.productId, productId))
    .orderBy(desc(transactions.createdAt));
}

/**
 * Filtra movimentações por período.
 * A data final é ajustada para o fim do dia: sem isso, o dia escolhido pelo
 * usuário (meia-noite) excluiria todas as movimentações daquele dia.
 */
export async function getTransactionsByDateRange(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (
    end.getUTCHours() === 0 &&
    end.getUTCMinutes() === 0 &&
    end.getUTCSeconds() === 0 &&
    end.getUTCMilliseconds() === 0
  ) {
    end.setUTCDate(end.getUTCDate() + 1);
    end.setUTCMilliseconds(-1);
  }

  return db.select(transactionSelection)
    .from(transactions)
    .leftJoin(products, eq(transactions.productId, products.id))
    .leftJoin(users, eq(transactions.userId, users.id))
    .where(and(
      gte(transactions.createdAt, start),
      lte(transactions.createdAt, end)
    ))
    .orderBy(desc(transactions.createdAt));
}

export async function createTransaction(data: InsertTransaction) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(transactions).values(data);
  return extractInsertId(result);
}

/**
 * Registra uma movimentação de estoque de forma atômica:
 * o saldo e a transação são gravados juntos ou nenhum dos dois é.
 */
export async function registerStockMovement(input: {
  productId: number;
  userId: number;
  type: "ENTRADA" | "SAIDA";
  quantity: number;
  notes?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");

  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(products)
      .where(eq(products.id, input.productId))
      .for("update")
      .limit(1);
    const product = rows[0];
    if (!product) {
      throw new Error("Produto não encontrado");
    }
    if (input.type === "SAIDA" && product.quantity < input.quantity) {
      throw new Error(`Estoque insuficiente. Disponível: ${product.quantity}`);
    }

    const newQuantity =
      input.type === "ENTRADA"
        ? product.quantity + input.quantity
        : product.quantity - input.quantity;

    await tx.update(products).set({ quantity: newQuantity }).where(eq(products.id, input.productId));
    const insertResult = await tx.insert(transactions).values({
      productId: input.productId,
      userId: input.userId,
      type: input.type,
      quantity: input.quantity,
      notes: input.notes,
    });

    return {
      transactionId: extractInsertId(insertResult),
      newQuantity,
      product: { ...product, quantity: newQuantity } as Product,
    };
  });
}

// ============================================================================
// Dashboard Statistics
// ============================================================================

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return null;

  const [totalProductsResult] = await db.select({ count: sql<number>`count(*)` }).from(products);
  const totalProducts = totalProductsResult?.count || 0;

  const lowStockItems = await getLowStockProducts();
  const lowStockCount = lowStockItems.length;

  const [inventoryResult] = await db
    .select({ total: sql<string>`coalesce(sum(${products.quantity} * ${products.price}), 0)` })
    .from(products);
  const totalValue = Number(inventoryResult?.total ?? 0);

  const [transactionsResult] = await db.select({ count: sql<number>`count(*)` }).from(transactions);
  const totalTransactions = Number(transactionsResult?.count ?? 0);

  const recentTransactions = await db.select({
    id: transactions.id,
    productId: transactions.productId,
    productName: products.name,
    type: transactions.type,
    quantity: transactions.quantity,
    createdAt: transactions.createdAt,
  })
    .from(transactions)
    .leftJoin(products, eq(transactions.productId, products.id))
    .orderBy(desc(transactions.createdAt))
    .limit(10);

  return {
    totalProducts,
    lowStockCount,
    totalValue,
    totalTransactions,
    recentTransactions,
  };
}
