import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { customSession } from "better-auth/plugins";
import { db } from "../../db/db_config.js";
import { openAPI } from "better-auth/plugins";

const SELF_SERVICE_ROLES = new Set(["student", "graduate"]);

export const auth = betterAuth({

  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",

  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    "http://localhost:3000",
    "http://localhost:5000",
    process.env.FRONTEND_URL,
  ].filter(Boolean) as string[],

  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "student",
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const requestedRole =
            typeof (user as Record<string, unknown>).role === "string"
              ? ((user as Record<string, unknown>).role as string).trim()
              : "student";
          if (!SELF_SERVICE_ROLES.has(requestedRole)) {
            throw new APIError("FORBIDDEN", {
              message: "Requested role is not allowed for self-service registration.",
            });
          }
          return {
            data: {
              ...user,
              role: requestedRole,
            },
          };
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
    linkedin: {
      clientId: process.env.LINKEDIN_CLIENT_ID as string,
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET as string,
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID as string,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET as string,
    },
  },
  plugins: [
    openAPI(),
    customSession(async ({ user, session }) => {
      return {
        user: { ...user, role: (user as any).role },
        session,
      };
    }),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  rateLimit: {
    enabled: true,
    window: 10,
    max: 100,
  },
});