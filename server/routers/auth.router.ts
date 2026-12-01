import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { randomBytes } from "crypto";
import { z } from "zod";
import * as db from "../db";
import { hashPassword, verifyPassword } from "../auth/password";
import { TRIAL_DAYS } from "../../shared/plans";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_DURATION_MS,
} from "../auth/session";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";

/**
 * Proteção por processo contra força bruta: no máximo 10 tentativas por chave
 * (IP + e-mail) a cada 15 minutos; chaves expiradas são varridas e o Map é limitado.
 * Em múltiplas instâncias, também é necessário rate limiting compartilhado no ingress.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_THROTTLE_KEYS = 10_000;
const THROTTLE_SWEEP_MS = 60 * 1000;
const attempts = new Map<string, { count: number; firstAt: number }>();
let lastThrottleSweep = 0;

function checkThrottle(key: string): void {
  const now = Date.now();
  if (now - lastThrottleSweep >= THROTTLE_SWEEP_MS) {
    attempts.forEach((entry, attemptKey) => {
      if (now - entry.firstAt > WINDOW_MS) attempts.delete(attemptKey);
    });
    lastThrottleSweep = now;
  }
  const entry = attempts.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    if (!entry && attempts.size >= MAX_THROTTLE_KEYS) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message:
          "Limite temporário de tentativas atingido. Aguarde alguns minutos e tente novamente.",
      });
    }
    attempts.set(key, { count: 1, firstAt: now });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message:
        "Muitas tentativas de login. Aguarde 15 minutos e tente novamente.",
    });
  }
}

function clearThrottle(key: string): void {
  attempts.delete(key);
}

function publicUser(user: {
  id: number;
  name: string | null;
  email: string | null;
  role: string;
  isActive: boolean;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };
}

export const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    return publicUser(ctx.user);
  }),

  register: publicProcedure
    .input(
      z.object({
        companyName: z
          .string()
          .trim()
          .min(2, "Informe o nome da empresa")
          .max(160),
        name: z.string().trim().min(2, "Informe seu nome").max(160),
        email: z.string().email("Informe um e-mail válido").max(320),
        password: z
          .string()
          .min(8, "A senha deve ter pelo menos 8 caracteres")
          .max(128),
        planKey: z.enum(["BASIC", "INTERMEDIARIO", "PRO", "PRO_PLUS"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const normalizedEmail = input.email.trim().toLowerCase();
      const key = `${ctx.req.ip ?? "unknown"}|register|${normalizedEmail}`;
      checkThrottle(key);
      try {
        const account = await db.createTenantAccount({
          companyName: input.companyName,
          name: input.name,
          email: normalizedEmail,
          passwordHash: await hashPassword(input.password),
          openId: `local-${randomBytes(12).toString("hex")}`,
          planKey: input.planKey,
        });
        clearThrottle(key);
        const token = await createSessionToken({
          userId: account.userId,
          role: "ADMIN",
          name: input.name,
        });
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: SESSION_DURATION_MS,
        });
        return {
          success: true,
          companyName: input.companyName,
          planKey: input.planKey,
          trialEndsAt: account.trialEndsAt,
          trialDays: TRIAL_DAYS,
        };
      } catch (error) {
        if (error instanceof Error && error.message.includes("Já existe")) {
          throw new TRPCError({ code: "CONFLICT", message: error.message });
        }
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          (error.code === "ER_DUP_ENTRY" || error.code === 1062)
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Já existe uma conta com este e-mail.",
          });
        }
        throw error;
      }
    }),

  login: publicProcedure
    .input(
      z.object({
        email: z.string().email("Informe um e-mail válido"),
        password: z.string().min(1, "Informe a senha"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const key = `${ctx.req.ip ?? "unknown"}|${input.email.toLowerCase()}`;
      checkThrottle(key);

      const user = await db.getUserByEmail(input.email);
      const passwordOk = await verifyPassword(
        input.password,
        user?.passwordHash
      );

      if (!user || !passwordOk) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "E-mail ou senha incorretos.",
        });
      }
      if (!user.isActive) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Este usuário está desativado. Fale com o administrador.",
        });
      }

      clearThrottle(key);
      await db.touchLastSignedIn(user.id);

      const token = await createSessionToken({
        userId: user.id,
        role: user.role,
        name: user.name ?? "",
      });
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, token, {
        ...cookieOptions,
        maxAge: SESSION_DURATION_MS,
      });

      return publicUser(user);
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),

  changePassword: protectedProcedure
    .input(
      z.object({
        currentPassword: z.string().min(1),
        newPassword: z
          .string()
          .min(8, "A nova senha deve ter pelo menos 8 caracteres"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const user = ctx.user;
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      const ok = await verifyPassword(input.currentPassword, user.passwordHash);
      if (!ok) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Senha atual incorreta.",
        });
      }
      await db.updateUser(user.id, user.tenantId, {
        passwordHash: await hashPassword(input.newPassword),
      });
      return { success: true } as const;
    }),
});
