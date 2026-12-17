import { timingSafeEqual } from "node:crypto";
import { getAuth, resolveConsoleOrigin } from "./auth";

export async function isAuthorized(request: Request): Promise<boolean> {
  const configured = process.env.CONSOLE_API_TOKEN;
  const supplied = /^Bearer\s+(\S+)$/i.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];

  if (configured && supplied) {
    const a = Buffer.from(configured);
    const b = Buffer.from(supplied);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (!origin || origin !== resolveConsoleOrigin(request.headers)) {
      return false;
    }
  }

  const auth = await getAuth(request.headers);
  return !!(await auth.api.getSession({ headers: request.headers }));
}
