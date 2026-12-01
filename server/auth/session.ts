import { COOKIE_NAME } from "@shared/const";
import type { CookieOptions, Request } from "express";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "../../drizzle/schema";
import * as db from "../db";

/** Duração da sessão: 7 dias (antes eram 12 meses). */
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

/**
 * Segredo usado para assinar a sessão. A aplicação não sobe sem ele:
 * um valor padrão público permitiria que qualquer pessoa forjasse um cookie.
 */
function getSessionSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET ausente ou muito curto. Defina uma variável JWT_SECRET com pelo menos 16 caracteres antes de iniciar o sistema."
    );
  }
  return new TextEncoder().encode(secret);
}

export type SessionPayload = {
  userId: number;
  role: string;
  name: string;
};

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  const expiresIn = Math.floor(SESSION_DURATION_MS / 1000);
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      algorithms: ["HS256"],
    });
    const userId = Number(payload.sub);
    if (!Number.isFinite(userId) || userId <= 0) return null;
    return {
      userId,
      role: typeof payload.role === "string" ? payload.role : "VISUALIZACAO",
      name: typeof payload.name === "string" ? payload.name : "",
    };
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!header) return map;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) map.set(key, decodeURIComponent(value));
  }
  return map;
}

/** Carrega o usuário a partir do cookie de sessão. Retorna `null` se não autenticado. */
export async function authenticateRequest(req: Request): Promise<User | null> {
  const cookies = parseCookies(req.headers.cookie);
  const session = await verifySessionToken(cookies.get(COOKIE_NAME));
  if (!session) return null;

  const user = await db.getUserById(session.userId);
  if (!user || !user.isActive) return null;
  return user;
}

function isSecureRequest(req: Request): boolean {
  if (req.protocol === "https") return true;
  const forwarded = req.headers["x-forwarded-proto"];
  if (!forwarded) return false;
  const list = Array.isArray(forwarded) ? forwarded : forwarded.split(",");
  return list.some(proto => proto.trim().toLowerCase() === "https");
}

/**
 * Opções do cookie de sessão.
 * Preview HTTPS é carregado em iframe cross-site e requer None+Secure; HTTP local
 * mantém Lax porque os navegadores rejeitam SameSite=None sem Secure.
 */
export function getSessionCookieOptions(
  req: Request
): Pick<CookieOptions, "httpOnly" | "path" | "sameSite" | "secure"> {
  const secure = process.env.NODE_ENV === "production" || isSecureRequest(req);
  return {
    httpOnly: true,
    path: "/",
    sameSite: secure ? "none" : "lax",
    secure,
  };
}
