import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { genericOAuth } from "better-auth/plugins";
import { authDatabase } from "./auth-database";
import { hasRequiredClaim } from "./claims";
import { consoleBasePath, isLocalDevelopmentHost } from "./paths";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);

  return value;
}

const authPromises = new Map<string, Promise<ReturnType<typeof makeAuth>>>();

export function resolveConsoleOrigin(requestHeaders?: Headers): string {
  const host = requestHeaders?.get("host");
  if (host && isLocalDevelopmentHost(host)) {
    return new URL(`http://${host}`).origin;
  }

  return required("CONSOLE_ORIGIN");
}

function makeAuth(
  db: Awaited<ReturnType<typeof authDatabase>>,
  origin: string,
) {
  const issuer = required("OIDC_ISSUER").replace(/\/$/, "");
  const claimName = required("OIDC_REQUIRED_CLAIM");
  const claimValue = required("OIDC_REQUIRED_VALUE");
  return betterAuth({
    baseURL: origin,
    basePath: `${consoleBasePath(new URL(origin).hostname)}/api/auth`,
    secret: required("AUTH_SECRET"),
    database: mongodbAdapter(db),
    session: { expiresIn: 3600, updateAge: 3600 },
    plugins: [
      genericOAuth({
        config: [
          {
            providerId: "internal",
            discoveryUrl: `${issuer}/.well-known/openid-configuration`,
            clientId: required("OIDC_CLIENT_ID"),
            clientSecret: required("OIDC_CLIENT_SECRET"),
            scopes: (process.env.OIDC_SCOPES || "openid profile email").split(
              /\s+/,
            ),
            requireIdTokenVerification: true,
            pkce: true,
            mapProfileToUser(profile) {
              if (!hasRequiredClaim(profile, claimName, claimValue)) {
                throw new Error(
                  "User is not authorized for the internal console",
                );
              }

              return {};
            },
          },
        ],
      }),
    ],
  });
}

export function getAuth(requestHeaders?: Headers) {
  const origin = resolveConsoleOrigin(requestHeaders);
  const existing = authPromises.get(origin);
  if (existing) return existing;

  const pending = authDatabase().then((db) => makeAuth(db, origin));
  authPromises.set(origin, pending);
  void pending.catch(() => {
    if (authPromises.get(origin) === pending) authPromises.delete(origin);
  });

  return pending;
}
