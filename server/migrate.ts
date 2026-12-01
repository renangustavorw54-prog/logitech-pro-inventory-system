/**
 * Aplica as migrações do Drizzle no banco configurado em DATABASE_URL.
 *
 * Roda antes do servidor subir (Docker/Railway/Render), garantindo que o
 * schema exista — era exatamente essa etapa que faltava no deploy original.
 */
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ DATABASE_URL não definida. A migração não pode rodar.");
    process.exit(1);
  }

  const connection = await mysql.createConnection({
    uri: url,
    multipleStatements: true,
  });

  try {
    const db = drizzle(connection);
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("✅ Migrações aplicadas com sucesso.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("❌ Falha ao aplicar migrações:", error);
  process.exit(1);
});
