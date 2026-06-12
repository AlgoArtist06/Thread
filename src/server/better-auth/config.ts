import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { env } from "~/env";
import { appUrl } from "~/server/config";
import { db } from "~/server/db";

// Social sign-in is only offered when OAuth credentials are configured.
export const githubEnabled = Boolean(
  env.BETTER_AUTH_GITHUB_CLIENT_ID && env.BETTER_AUTH_GITHUB_CLIENT_SECRET
);
export const googleEnabled = Boolean(
  env.BETTER_AUTH_GOOGLE_CLIENT_ID && env.BETTER_AUTH_GOOGLE_CLIENT_SECRET
);

export const auth = betterAuth({
  // OAuth redirect URIs (<baseURL>/api/auth/callback/<provider>), cookie
  // origin, and state validation all derive from this — never hardcode
  // per-environment URLs below.
  baseURL: appUrl(),
  // Better Auth rejects callbacks/redirects to origins outside this list,
  // which is the safeguard against open-redirect via callbackURL.
  trustedOrigins: [appUrl()],
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    ...(githubEnabled
      ? {
          github: {
            clientId: env.BETTER_AUTH_GITHUB_CLIENT_ID!,
            clientSecret: env.BETTER_AUTH_GITHUB_CLIENT_SECRET!,
          },
        }
      : {}),
    ...(googleEnabled
      ? {
          google: {
            clientId: env.BETTER_AUTH_GOOGLE_CLIENT_ID!,
            clientSecret: env.BETTER_AUTH_GOOGLE_CLIENT_SECRET!,
            // Required for Google to issue refresh tokens, so Gmail/Calendar
            // access keeps working after the 1h access token expires.
            accessType: "offline",
            prompt: "consent",
          },
        }
      : {}),
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "github"],
    },
  },
});

export type Session = typeof auth.$Infer.Session;
