import {
  boolean,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

export const tenants = mysqlTable("tenants", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Tenant = typeof tenants.$inferSelect;

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    tenantId: int("tenantId")
      .notNull()
      .references(() => tenants.id),
    openId: varchar("openId", { length: 64 }).notNull().unique(),
    name: text("name"),
    email: varchar("email", { length: 320 }),
    loginMethod: varchar("loginMethod", { length: 64 }),
    /** Hash scrypt da senha. Nulo para usuários criados por login externo. */
    passwordHash: varchar("passwordHash", { length: 255 }),
    isActive: boolean("isActive").notNull().default(true),
    role: mysqlEnum("role", ["ADMIN", "ESTOQUE", "VISUALIZACAO"])
      .default("VISUALIZACAO")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  },
  table => ({
    emailUnique: uniqueIndex("users_email_unique").on(table.email),
  })
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const subscriptions = mysqlTable(
  "subscriptions",
  {
    id: int("id").autoincrement().primaryKey(),
    tenantId: int("tenantId")
      .notNull()
      .references(() => tenants.id),
    planKey: mysqlEnum("planKey", [
      "BASIC",
      "INTERMEDIARIO",
      "PRO",
      "PRO_PLUS",
    ]).notNull(),
    status: mysqlEnum("status", [
      "TRIALING",
      "ACTIVE",
      "PAST_DUE",
      "CANCELED",
      "SUSPENDED",
    ]).notNull(),
    trialEndsAt: timestamp("trialEndsAt"),
    currentPeriodEndsAt: timestamp("currentPeriodEndsAt"),
    graceEndsAt: timestamp("graceEndsAt"),
    provider: varchar("provider", { length: 40 }),
    providerCustomerId: varchar("providerCustomerId", { length: 160 }),
    providerSubscriptionId: varchar("providerSubscriptionId", { length: 160 }),
    isInternal: boolean("isInternal").notNull().default(false),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    tenantUnique: uniqueIndex("subscriptions_tenantId_unique").on(
      table.tenantId
    ),
  })
);
export type Subscription = typeof subscriptions.$inferSelect;

/**
 * Categories table for product organization
 */
export const categories = mysqlTable("categories", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId")
    .notNull()
    .references(() => tenants.id),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Category = typeof categories.$inferSelect;
export type InsertCategory = typeof categories.$inferInsert;

/**
 * Products table for inventory management
 */
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId")
    .notNull()
    .references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  categoryId: int("categoryId").references(() => categories.id),
  quantity: int("quantity").notNull().default(0),
  minStock: int("minStock").notNull().default(5),
  price: decimal("price", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  cost: decimal("cost", { precision: 10, scale: 2 }).notNull().default("0.00"),
  roi: decimal("roi", { precision: 10, scale: 2 }).notNull().default("0.00"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

/**
 * Transactions table for stock movements tracking
 */
export const transactions = mysqlTable("transactions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId")
    .notNull()
    .references(() => tenants.id),
  productId: int("productId")
    .notNull()
    .references(() => products.id),
  userId: int("userId")
    .notNull()
    .references(() => users.id),
  type: mysqlEnum("type", ["ENTRADA", "SAIDA"]).notNull(),
  quantity: int("quantity").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = typeof transactions.$inferInsert;
