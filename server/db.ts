import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  categories,
  InsertCategory,
  InsertProduct,
  InsertTransaction,
  InsertUser,
  products,
  Product,
  subscriptions,
  tenants,
  transactions,
  users,
} from "../drizzle/schema";
import {
  PAYMENT_GRACE_DAYS,
  TRIAL_DAYS,
  type PlanKey,
  type SubscriptionStatus,
} from "../shared/plans";
import type { Subscription } from "../drizzle/schema";
import { requirePlanLimit } from "./services/entitlements";

let _db: ReturnType<typeof drizzle> | null = null;
export async function getDb() {
  if (!_db) {
    if (!process.env.DATABASE_URL) {
      console.warn("⚠️ [Database] DATABASE_URL ausente.");
      return null;
    }
    try {
      _db = drizzle(process.env.DATABASE_URL);
      await Promise.race([
        _db.execute(sql`SELECT 1`),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("DB Timeout")), 3000)
        ),
      ]);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error("⚠️ [Database] Falha na conexão inicial:", errorMessage);
      const tempDb = _db;
      _db = null;
      return tempDb;
    }
  }
  return _db;
}
function extractInsertId(result: unknown): number {
  if (Array.isArray(result)) {
    const header = result[0] as { insertId?: number } | undefined;
    if (header && typeof header.insertId === "number") return header.insertId;
  }
  const maybe = result as { insertId?: number } | null;
  return maybe && typeof maybe.insertId === "number" ? maybe.insertId : 0;
}

// Tenant and subscription
export async function getTenantById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, id))
    .limit(1);
  return rows[0];
}
export async function getSubscriptionByTenant(tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.tenantId, tenantId))
    .limit(1);
  return rows[0];
}
export async function countTenantProducts(tenantId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(eq(products.tenantId, tenantId));
  return Number(row?.count ?? 0);
}
export async function countTenantUsers(tenantId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.isActive, true)));
  return Number(row?.count ?? 0);
}
export async function listTenantsWithSubscriptions() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: tenants.id,
      name: tenants.name,
      createdAt: tenants.createdAt,
      subscription: subscriptions,
    })
    .from(tenants)
    .leftJoin(subscriptions, eq(tenants.id, subscriptions.tenantId))
    .orderBy(desc(tenants.createdAt));
}
export async function updateTenantSubscription(
  tenantId: number,
  data: {
    planKey?: PlanKey;
    status?: SubscriptionStatus;
    trialEndsAt?: Date | null;
    currentPeriodEndsAt?: Date | null;
    graceEndsAt?: Date | null;
  }
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db
    .update(subscriptions)
    .set(data)
    .where(eq(subscriptions.tenantId, tenantId));
}
export async function createTenantAccount(data: {
  companyName: string;
  name: string;
  email: string;
  passwordHash: string;
  openId: string;
  planKey: PlanKey;
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const normalizedEmail = data.email.trim().toLowerCase();
  return db.transaction(async tx => {
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);
    if (existing) throw new Error("Já existe uma conta com este e-mail.");
    const tenantResult = await tx
      .insert(tenants)
      .values({ name: data.companyName.trim() });
    const tenantId = extractInsertId(tenantResult);
    if (!tenantId) throw new Error("Não foi possível criar a empresa.");
    const userResult = await tx.insert(users).values({
      tenantId,
      openId: data.openId,
      name: data.name.trim(),
      email: normalizedEmail,
      passwordHash: data.passwordHash,
      loginMethod: "email",
      role: "ADMIN",
      isActive: true,
    });
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
    await tx.insert(subscriptions).values({
      tenantId,
      planKey: data.planKey,
      status: "TRIALING",
      trialEndsAt,
      isInternal: false,
    });
    return { tenantId, userId: extractInsertId(userResult), trialEndsAt };
  });
}

// Users — user lookups for authentication remain global; all admin operations are tenant-scoped.
export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}
export async function getUserByTenantId(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), eq(users.tenantId, tenantId)))
    .limit(1);
  return result[0];
}
export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalized = email.trim().toLowerCase();
  const result = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalized}`)
    .limit(1);
  return result[0];
}
export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}
export async function getAllUsers(tenantId: number) {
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
    .where(eq(users.tenantId, tenantId))
    .orderBy(users.name);
}
export async function createUser(
  data: {
    tenantId: number;
    openId: string;
    name: string;
    email: string;
    passwordHash: string;
    role: InsertUser["role"];
  },
  subscription?: Subscription
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  return db.transaction(async tx => {
    const lockedTenant = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.id, data.tenantId))
      .for("update")
      .limit(1);
    if (!lockedTenant[0]) throw new Error("Empresa não encontrada.");
    if (subscription) {
      const [row] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(
          and(eq(users.tenantId, data.tenantId), eq(users.isActive, true))
        );
      requirePlanLimit(subscription, "users", Number(row?.count ?? 0));
    }
    const result = await tx.insert(users).values({
      tenantId: data.tenantId,
      openId: data.openId,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      loginMethod: "email",
      role: data.role,
    });
    return extractInsertId(result);
  });
}
export async function updateUser(
  id: number,
  tenantId: number,
  data: Partial<
    Pick<InsertUser, "name" | "email" | "role" | "isActive" | "passwordHash">
  >,
  subscription?: Subscription
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.transaction(async tx => {
    const lockedTenant = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .for("update")
      .limit(1);
    if (!lockedTenant[0]) throw new Error("Empresa não encontrada.");
    if (data.isActive === true && subscription) {
      const current = await tx
        .select({ isActive: users.isActive })
        .from(users)
        .where(and(eq(users.id, id), eq(users.tenantId, tenantId)))
        .limit(1);
      if (!current[0]) throw new Error("Usuário não encontrado nesta empresa.");
      if (!current[0].isActive) {
        const [row] = await tx
          .select({ count: sql<number>`count(*)` })
          .from(users)
          .where(and(eq(users.tenantId, tenantId), eq(users.isActive, true)));
        requirePlanLimit(subscription, "users", Number(row?.count ?? 0));
      }
    }
    await tx
      .update(users)
      .set(data)
      .where(and(eq(users.id, id), eq(users.tenantId, tenantId)));
  });
}
export async function touchLastSignedIn(id: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({ lastSignedIn: new Date() })
    .where(eq(users.id, id));
}
export async function countAdmins(tenantId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(
      and(
        eq(users.tenantId, tenantId),
        eq(users.role, "ADMIN"),
        eq(users.isActive, true)
      )
    );
  return Number(row?.count ?? 0);
}

// Categories
export async function getAllCategories(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(categories)
    .where(eq(categories.tenantId, tenantId))
    .orderBy(categories.name);
}
export async function getCategoryById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.tenantId, tenantId)))
    .limit(1);
  return result[0];
}
export async function createCategory(
  data: Omit<InsertCategory, "tenantId">,
  tenantId: number
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(categories).values({ ...data, tenantId });
  return extractInsertId(result);
}
export async function updateCategory(
  id: number,
  tenantId: number,
  data: Partial<Omit<InsertCategory, "tenantId">>
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db
    .update(categories)
    .set(data)
    .where(and(eq(categories.id, id), eq(categories.tenantId, tenantId)));
}
export async function deleteCategory(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(products)
    .where(and(eq(products.categoryId, id), eq(products.tenantId, tenantId)));
  if (Number(total) > 0)
    throw new Error(
      `Não é possível excluir: ${total} produto(s) ainda usam esta categoria.`
    );
  await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.tenantId, tenantId)));
}

// Products
const productSelection = {
  id: products.id,
  tenantId: products.tenantId,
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
export async function getAllProducts(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select(productSelection)
    .from(products)
    .leftJoin(
      categories,
      and(
        eq(products.categoryId, categories.id),
        eq(products.tenantId, categories.tenantId)
      )
    )
    .where(eq(products.tenantId, tenantId))
    .orderBy(products.name);
}
export async function getProductById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select(productSelection)
    .from(products)
    .leftJoin(
      categories,
      and(
        eq(products.categoryId, categories.id),
        eq(products.tenantId, categories.tenantId)
      )
    )
    .where(and(eq(products.id, id), eq(products.tenantId, tenantId)))
    .limit(1);
  return result[0];
}
export async function getProductsByCategory(
  categoryId: number,
  tenantId: number
) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(products)
    .where(
      and(eq(products.categoryId, categoryId), eq(products.tenantId, tenantId))
    );
}
export async function getLowStockProducts(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select(productSelection)
    .from(products)
    .leftJoin(
      categories,
      and(
        eq(products.categoryId, categories.id),
        eq(products.tenantId, categories.tenantId)
      )
    )
    .where(
      and(
        eq(products.tenantId, tenantId),
        sql`${products.quantity} <= ${products.minStock}`
      )
    )
    .orderBy(products.quantity);
}
function calculateRoi(
  price?: string | null,
  cost?: string | null
): string | undefined {
  const priceValue = Number(price);
  const costValue = Number(cost);
  if (
    !Number.isFinite(priceValue) ||
    !Number.isFinite(costValue) ||
    costValue <= 0
  )
    return undefined;
  return (((priceValue - costValue) / costValue) * 100).toFixed(2);
}
async function ensureCategoryInTenant(
  db: Awaited<ReturnType<typeof getDb>> & {},
  categoryId: number | null | undefined,
  tenantId: number
) {
  if (categoryId == null) return;
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(eq(categories.id, categoryId), eq(categories.tenantId, tenantId))
    )
    .limit(1);
  if (!rows[0]) throw new Error("Categoria não encontrada nesta empresa.");
}
export async function createProduct(
  data: Omit<InsertProduct, "tenantId">,
  tenantId: number,
  subscription: Subscription
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  return db.transaction(async tx => {
    const lockedTenant = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .for("update")
      .limit(1);
    if (!lockedTenant[0]) throw new Error("Empresa não encontrada.");
    const [row] = await tx
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(eq(products.tenantId, tenantId));
    requirePlanLimit(subscription, "products", Number(row?.count ?? 0));
    if (data.categoryId != null) {
      const category = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(
            eq(categories.id, data.categoryId),
            eq(categories.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!category[0])
        throw new Error("Categoria não encontrada nesta empresa.");
    }
    const roi = calculateRoi(data.price, data.cost);
    const result = await tx
      .insert(products)
      .values(roi ? { ...data, tenantId, roi } : { ...data, tenantId });
    return extractInsertId(result);
  });
}
export async function updateProduct(
  id: number,
  tenantId: number,
  data: Partial<Omit<InsertProduct, "tenantId">>
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const current = await getProductById(id, tenantId);
  if (!current) throw new Error("Produto não encontrado.");
  if (data.categoryId !== undefined)
    await ensureCategoryInTenant(db, data.categoryId, tenantId);
  const roi = calculateRoi(
    data.price ?? current.price,
    data.cost ?? current.cost
  );
  await db
    .update(products)
    .set(roi ? { ...data, roi } : data)
    .where(and(eq(products.id, id), eq(products.tenantId, tenantId)));
}
export async function deleteProduct(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.transaction(async tx => {
    await tx
      .delete(transactions)
      .where(
        and(eq(transactions.productId, id), eq(transactions.tenantId, tenantId))
      );
    await tx
      .delete(products)
      .where(and(eq(products.id, id), eq(products.tenantId, tenantId)));
  });
}
export async function updateProductQuantity(
  id: number,
  tenantId: number,
  quantity: number
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db
    .update(products)
    .set({ quantity })
    .where(and(eq(products.id, id), eq(products.tenantId, tenantId)));
}

// Transactions
const transactionSelection = {
  id: transactions.id,
  tenantId: transactions.tenantId,
  productId: transactions.productId,
  productName: products.name,
  userId: transactions.userId,
  userName: users.name,
  type: transactions.type,
  quantity: transactions.quantity,
  notes: transactions.notes,
  createdAt: transactions.createdAt,
};
function tenantTransactionQuery(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  tenantId: number
) {
  return db
    .select(transactionSelection)
    .from(transactions)
    .leftJoin(
      products,
      and(
        eq(transactions.productId, products.id),
        eq(transactions.tenantId, products.tenantId)
      )
    )
    .leftJoin(
      users,
      and(
        eq(transactions.userId, users.id),
        eq(transactions.tenantId, users.tenantId)
      )
    )
    .where(eq(transactions.tenantId, tenantId));
}
export async function getAllTransactions(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return tenantTransactionQuery(db, tenantId).orderBy(
    desc(transactions.createdAt)
  );
}
export async function getTransactionsByProduct(
  productId: number,
  tenantId: number
) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select(transactionSelection)
    .from(transactions)
    .leftJoin(
      products,
      and(
        eq(transactions.productId, products.id),
        eq(transactions.tenantId, products.tenantId)
      )
    )
    .leftJoin(
      users,
      and(
        eq(transactions.userId, users.id),
        eq(transactions.tenantId, users.tenantId)
      )
    )
    .where(
      and(
        eq(transactions.productId, productId),
        eq(transactions.tenantId, tenantId)
      )
    )
    .orderBy(desc(transactions.createdAt));
}
export async function getTransactionsByDateRange(
  startDate: Date,
  endDate: Date,
  tenantId: number
) {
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
  return db
    .select(transactionSelection)
    .from(transactions)
    .leftJoin(
      products,
      and(
        eq(transactions.productId, products.id),
        eq(transactions.tenantId, products.tenantId)
      )
    )
    .leftJoin(
      users,
      and(
        eq(transactions.userId, users.id),
        eq(transactions.tenantId, users.tenantId)
      )
    )
    .where(
      and(
        eq(transactions.tenantId, tenantId),
        gte(transactions.createdAt, start),
        lte(transactions.createdAt, end)
      )
    )
    .orderBy(desc(transactions.createdAt));
}
export async function createTransaction(
  data: Omit<InsertTransaction, "tenantId">,
  tenantId: number
) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(transactions).values({ ...data, tenantId });
  return extractInsertId(result);
}
export async function registerStockMovement(input: {
  tenantId: number;
  productId: number;
  userId: number;
  type: "ENTRADA" | "SAIDA";
  quantity: number;
  notes?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  return db.transaction(async tx => {
    const rows = await tx
      .select()
      .from(products)
      .where(
        and(
          eq(products.id, input.productId),
          eq(products.tenantId, input.tenantId)
        )
      )
      .for("update")
      .limit(1);
    const product = rows[0];
    if (!product) throw new Error("Produto não encontrado nesta empresa.");
    if (input.type === "SAIDA" && product.quantity < input.quantity)
      throw new Error(`Estoque insuficiente. Disponível: ${product.quantity}`);
    const newQuantity =
      input.type === "ENTRADA"
        ? product.quantity + input.quantity
        : product.quantity - input.quantity;
    await tx
      .update(products)
      .set({ quantity: newQuantity })
      .where(
        and(
          eq(products.id, input.productId),
          eq(products.tenantId, input.tenantId)
        )
      );
    const insertResult = await tx.insert(transactions).values({
      tenantId: input.tenantId,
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

export async function getDashboardStats(tenantId: number) {
  const db = await getDb();
  if (!db) return null;
  const [totalProductsResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(eq(products.tenantId, tenantId));
  const totalProducts = Number(totalProductsResult?.count ?? 0);
  const lowStockItems = await getLowStockProducts(tenantId);
  const [inventoryResult] = await db
    .select({
      total: sql<string>`coalesce(sum(${products.quantity} * ${products.price}), 0)`,
    })
    .from(products)
    .where(eq(products.tenantId, tenantId));
  const totalValue = Number(inventoryResult?.total ?? 0);
  const [transactionsResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(transactions)
    .where(eq(transactions.tenantId, tenantId));
  const recentTransactions = await db
    .select({
      id: transactions.id,
      productId: transactions.productId,
      productName: products.name,
      type: transactions.type,
      quantity: transactions.quantity,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .leftJoin(
      products,
      and(
        eq(transactions.productId, products.id),
        eq(transactions.tenantId, products.tenantId)
      )
    )
    .where(eq(transactions.tenantId, tenantId))
    .orderBy(desc(transactions.createdAt))
    .limit(10);
  return {
    totalProducts,
    lowStockCount: lowStockItems.length,
    totalValue,
    totalTransactions: Number(transactionsResult?.count ?? 0),
    recentTransactions,
  };
}
