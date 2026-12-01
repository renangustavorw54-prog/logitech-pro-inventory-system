import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import * as db from "../db";
import { hashPassword, verifyPassword } from "../auth/password";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_DURATION_MS,
} from "../auth/session";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";

/**
 * Proteção simples contra força bruta: no máximo 10 tentativas por chave
 * (IP + e-mail) a cada 15 minutos. Em memória — suficiente para uma instância.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; firstAt: number }>();

function checkThrottle(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: now });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente.",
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
      const passwordOk = await verifyPassword(input.password, user?.passwordHash);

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
        newPassword: z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres"),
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
      await db.updateUser(user.id, {
        passwordHash: await hashPassword(input.newPassword),
      });
      return { success: true } as const;
    }),
});
