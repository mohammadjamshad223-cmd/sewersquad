import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Neon suspends an idle database (scale to zero) and the first connection afterwards waits for it to
 * start, which can take longer than Prisma's default 5 s connect timeout. Give Neon hosts 15 s unless
 * the connection string already sets its own.
 */
export function withNeonDefaults(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith(".neon.tech") || u.searchParams.has("connect_timeout")) return url;
    u.searchParams.set("connect_timeout", "15");
    return u.toString();
  } catch {
    return url;
  }
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: withNeonDefaults(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export type Db = PrismaClient | Tx;
