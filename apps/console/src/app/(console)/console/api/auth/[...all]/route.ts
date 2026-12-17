import { getAuth } from "@/lib/auth";
import { isLocalDevelopmentHost } from "@/lib/paths";
import { toNextJsHandler } from "better-auth/next-js";

function publicRequest(request: Request) {
  const url = new URL(request.url);
  if (
    url.pathname.startsWith("/console/api/auth") &&
    !isLocalDevelopmentHost(request.headers.get("host") || url.hostname)
  ) {
    url.pathname = url.pathname.slice("/console".length);
    return new Request(url, request);
  }

  return request;
}

export async function GET(request: Request) {
  try {
    return await toNextJsHandler(await getAuth(request.headers)).GET(
      publicRequest(request),
    );
  } catch (error) {
    console.error("Authentication request failed", error);
    return Response.json(
      { message: "Sign-in is temporarily unavailable." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  try {
    return await toNextJsHandler(await getAuth(request.headers)).POST(
      publicRequest(request),
    );
  } catch (error) {
    console.error("Authentication request failed", error);
    return Response.json(
      { message: "Sign-in is temporarily unavailable." },
      { status: 503 },
    );
  }
}
