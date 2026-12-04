import "server-only";

import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, genericOAuth } from "better-auth/plugins";
import { stravaProvider } from "./strava-provider";
import { app } from "../../resources/app";
import { sendSignInCode } from "./mail";
import { isSuperadminEmail } from "./roles";

/**
 * Accounts: Better Auth on Postgres (Neon) when DATABASE_URL is set, as on
 * Vercel, which has no lasting disk; otherwise on a SQLite file in data/db
 * (local development, or a volume on goblin).
 * Organisers and the superadmin sign in with a 6-digit email code; runners
 * will sign in with Strava (see docs/superpowers/specs/2026-12-03-accounts.md).
 */
function createAuth() {
  const url = process.env.DATABASE_URL;
  const dir = path.join(process.cwd(), "data", "db");
  if (!url) mkdirSync(dir, { recursive: true });

  const options = {
    appName: app.name,
    // Unset, Better Auth takes the address from each request (localhost in dev, goblin there).
    baseURL: process.env.BETTER_AUTH_URL,
    // With a hosted database there is no disk to keep a secret on, so BETTER_AUTH_SECRET is required there.
    secret: process.env.BETTER_AUTH_SECRET || (url ? missingSecret() : storedSecret(dir)),
    database: url ? new Pool({ connectionString: url, max: 3 }) : new DatabaseSync(path.join(dir, "mytrails.sqlite")),
    user: {
      additionalFields: {
        // "superadmin" for the addresses in SUPERADMIN_EMAILS, "user" for everyone else.
        role: { type: "string", required: false, defaultValue: "user", input: false },
      },
    },
    // Google (only when its keys are set). Its addresses are verified, so a Gmail
    // that already signed in with an email code lands in the same account.
    socialProviders:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, prompt: "select_account" as const } }
        : {},
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({ data: { ...user, role: isSuperadminEmail(user.email) ? "superadmin" : "user" } }),
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        async sendVerificationOTP({ email, otp, type }) {
          if (type === "sign-in") await sendSignInCode(email, otp);
        },
      }),
      // Runners: Strava (only when its keys are set).
      ...(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET
        ? [genericOAuth({ config: [stravaProvider(process.env.STRAVA_CLIENT_ID, process.env.STRAVA_CLIENT_SECRET)] })]
        : []),
      // Lets server actions set the session cookie; keep it last.
      nextCookies(),
    ],
  } satisfies BetterAuthOptions;

  const auth = betterAuth(options);
  // Create or update the tables once per server start, before the first request uses them.
  const ready = getMigrations(options).then((m) => m.runMigrations());
  return { auth, ready };
}

/**
 * Without BETTER_AUTH_SECRET (goblin), a random secret is made once and kept
 * next to the database, so sessions survive restarts and rebuilds.
 */
function storedSecret(dir: string): string {
  const file = path.join(dir, ".auth-secret");
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  return readFileSync(file, "utf8").trim();
}

function missingSecret(): never {
  throw new Error("BETTER_AUTH_SECRET must be set when DATABASE_URL is");
}

type AuthInstance = ReturnType<typeof createAuth>;
const g = globalThis as { __mytrailsAuth?: AuthInstance };

/** The auth instance, created on first use (not at build time) and shared across hot reloads. */
export async function getAuth() {
  g.__mytrailsAuth ??= createAuth();
  await g.__mytrailsAuth.ready;
  return g.__mytrailsAuth.auth;
}

export type Auth = AuthInstance["auth"];
