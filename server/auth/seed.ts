import { randomBytes } from "crypto";
import * as db from "../db";
import { ENV } from "../_core/env";
import { hashPassword } from "./password";

/**
 * Garante que o sistema tenha um administrador ativo.
 *
 * - Se já existe um ADMIN ativo, não faz nada.
 * - Se ADMIN_EMAIL/ADMIN_PASSWORD foram definidos, cria esse usuário.
 * - Caso contrário, cria `admin@kevoxx.local` com senha aleatória e a imprime
 *   no log (apenas na primeira execução) para que o dono possa entrar.
 */
export async function ensureAdminSeed(): Promise<void> {
  const admins = await db.countAdmins();
  if (admins > 0) return;

  const email = (ENV.adminEmail || "admin@kevoxx.local").trim().toLowerCase();
  const generated = !ENV.adminPassword;
  const password = ENV.adminPassword || randomBytes(9).toString("base64url");

  const existing = await db.getUserByEmail(email);
  if (existing) {
    await db.updateUser(existing.id, {
      role: "ADMIN",
      isActive: true,
      ...(generated ? { passwordHash: await hashPassword(password) } : {}),
    });
    console.log(`✅ Usuário existente promovido a administrador: ${email}`);
  } else {
    await db.createUser({
      openId: `local-${randomBytes(12).toString("hex")}`,
      name: ENV.adminName,
      email,
      passwordHash: await hashPassword(password),
      role: "ADMIN",
    });
  }

  if (generated) {
    console.log("\n======================================================");
    console.log("  ADMINISTRADOR CRIADO (guarde e troque depois)");
    console.log(`  E-mail: ${email}`);
    console.log(`  Senha:  ${password}`);
    console.log("======================================================\n");
  } else {
    console.log(`✅ Administrador criado: ${email}`);
  }
}
