import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import * as db from "../db";
import { validateEnv } from "./env";
import { ensureAdminSeed } from "../auth/seed";

async function startServer() {
  // Falha rápido se faltar configuração essencial (banco ou segredo de sessão).
  validateEnv();

  const app = express();
  const trustProxyHops = process.env.TRUST_PROXY_HOPS;
  if (trustProxyHops) {
    const hops = Number(trustProxyHops);
    if (!Number.isInteger(hops) || hops < 1 || hops > 5) {
      throw new Error("TRUST_PROXY_HOPS deve ser um inteiro entre 1 e 5.");
    }
    app.set("trust proxy", hops);
  }
  const server = createServer(app);

  // Rota de saúde usada por Railway/Render e monitoramento.
  app.get("/health", (req, res) => {
    res.status(200).send("OK");
  });

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Autenticação é feita por e-mail e senha dentro do próprio sistema.
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Garante um administrador antes de aceitar o primeiro acesso.
  try {
    await ensureAdminSeed();
  } catch (error) {
    console.error(
      "⚠️ Não foi possível verificar o administrador inicial:",
      error
    );
  }

  const port = Number(process.env.PORT || 3000);
  const host = "0.0.0.0";

  server.listen(port, host, () => {
    console.log(`🚀 KEVOXX ONLINE`);
    console.log(`📍 Porta: ${port} | Host: ${host}`);

    db.getDb()
      .then(() => {
        console.log("✅ Banco de dados conectado com sucesso!");
      })
      .catch(err => {
        console.error("⚠️ Banco de dados ainda não conectou:", err);
      });
  });
}

startServer().catch(err => {
  console.error("Erro fatal:", err);
  process.exit(1);
});
