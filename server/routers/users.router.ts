import { TRPCError } from "@trpc/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import * as db from "../db";
import { requireAdmin } from "../auth/middleware";
import { hashPassword } from "../auth/password";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";

const roleSchema = z.enum(["ADMIN", "ESTOQUE", "VISUALIZACAO"]);

export const usersRouter = router({
  list: adminProcedure.query(async () => {
    return db.getAllUsers();
  }),

  create: adminProcedure
    .input(
      z.object({
        name: z.string().min(2, "Informe o nome"),
        email: z.string().email("Informe um e-mail válido"),
        password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres"),
        role: roleSchema.default("VISUALIZACAO"),
      })
    )
    .mutation(async ({ input }) => {
      const existing = await db.getUserByEmail(input.email);
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Já existe um usuário com este e-mail.",
        });
      }

      const id = await db.createUser({
        openId: `local-${randomBytes(12).toString("hex")}`,
        name: input.name,
        email: input.email.trim().toLowerCase(),
        passwordHash: await hashPassword(input.password),
        role: input.role,
      });
      return { id, success: true } as const;
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(2).optional(),
        role: roleSchema.optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const target = await db.getUserById(input.id);
      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado." });
      }

      const removingAdmin =
        target.role === "ADMIN" && (input.role !== undefined && input.role !== "ADMIN" || input.isActive === false);

      if (removingAdmin) {
        const admins = await db.countAdmins();
        if (admins <= 1) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "O sistema precisa de pelo menos um administrador ativo.",
          });
        }
      }
      if (input.id === ctx.user!.id && input.isActive === false) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Você não pode desativar o seu próprio usuário.",
        });
      }

      const { id, ...data } = input;
      await db.updateUser(id, data);
      return { success: true } as const;
    }),

  resetPassword: adminProcedure
    .input(
      z.object({
        id: z.number(),
        newPassword: z.string().min(8, "A senha deve ter pelo menos 8 caracteres"),
      })
    )
    .mutation(async ({ input }) => {
      const target = await db.getUserById(input.id);
      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado." });
      }
      await db.updateUser(input.id, {
        passwordHash: await hashPassword(input.newPassword),
      });
      return { success: true } as const;
    }),

  /** Usado pela tela de perfil: o próprio usuário altera o nome. */
  updateProfile: protectedProcedure
    .input(z.object({ name: z.string().min(2, "Informe o nome") }))
    .mutation(async ({ input, ctx }) => {
      await db.updateUser(ctx.user!.id, { name: input.name });
      return { success: true } as const;
    }),

  /** Mantido para deixar explícito que apenas ADMIN gerencia usuários. */
  _guard: protectedProcedure.query(({ ctx }) => {
    requireAdmin(ctx.user!.role);
    return { ok: true } as const;
  }),
});
