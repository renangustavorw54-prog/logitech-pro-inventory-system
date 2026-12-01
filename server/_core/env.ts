/**
 * Configuração de ambiente do Kevoxx.
 *
 * Nada de segredo com valor padrão: um JWT_SECRET público permitiria que
 * qualquer pessoa forjasse uma sessão de administrador.
 */
export const ENV = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  isProduction: process.env.NODE_ENV === "production",
  adminEmail: process.env.ADMIN_EMAIL ?? "",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  adminName: process.env.ADMIN_NAME ?? "Administrador",
  // Integrações opcionais (notificações/IA). Ausentes, o sistema segue funcionando.
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};

/** Valida o essencial antes de abrir a porta. Falha rápido e com mensagem clara. */
export function validateEnv(): void {
  const problems: string[] = [];

  if (!ENV.databaseUrl) {
    problems.push("DATABASE_URL não definida (string de conexão MySQL).");
  }
  if (!ENV.jwtSecret) {
    problems.push("JWT_SECRET não definida (use pelo menos 16 caracteres aleatórios).");
  } else if (ENV.jwtSecret.length < 16) {
    problems.push("JWT_SECRET muito curta (mínimo de 16 caracteres).");
  }
  if (ENV.adminPassword && ENV.adminPassword.length < 8) {
    problems.push("ADMIN_PASSWORD muito curta (mínimo de 8 caracteres).");
  }

  if (problems.length > 0) {
    console.error("\n❌ Configuração inválida. Corrija as variáveis abaixo e tente novamente:\n");
    for (const problem of problems) console.error(`   • ${problem}`);
    console.error("\n   Exemplo de .env:\n");
    console.error("   DATABASE_URL=mysql://usuario:senha@127.0.0.1:3306/kevoxx");
    console.error("   JWT_SECRET=uma-frase-longa-e-aleatoria-aqui");
    console.error("   ADMIN_EMAIL=voce@empresa.com");
    console.error("   ADMIN_PASSWORD=uma-senha-forte\n");
    throw new Error("Configuração de ambiente inválida");
  }
}
