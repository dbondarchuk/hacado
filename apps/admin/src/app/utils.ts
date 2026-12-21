import { readApiRequestContext } from "@/lib/auth/api-request-context";
import { resolveRequestSession } from "@/lib/auth/request-session";
import { ServicesContainer } from "@hacado/services/container";
import { memberEventSource } from "@hacado/types/events";
import { SessionUser } from "@hacado/types/users";
import { getClientIp } from "@hacado/utils/client-ip";
import { headers } from "next/headers";
import { redirect, unauthorized } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

/** Session with a strongly typed `user` (Better Auth widens custom fields to `string`). */
export type AppSession = Omit<AuthSession, "user"> & { user: SessionUser };

export const getOrganizationIdAndSlug = async () => {
  const headersList = await headers();
  const organizationId = headersList.get("x-organization-id") as string;
  const organizationSlug = headersList.get("x-organization-slug") as string;
  const organizationDomain = headersList.get("x-organization-domain") as string;
  if (!organizationId || !organizationSlug) {
    const pathname = headersList.get("x-pathname");
    const isApiCall = pathname?.startsWith("/api");
    if (isApiCall) {
      unauthorized();
    }

    redirect("/auth/signin");
  }

  return {
    organizationId,
    organizationSlug,
    organizationDomain,
  };
};

const getResolvedRequestSession = cache(async () => {
  const requestHeaders = await headers();
  return requestHeaders.has("x-api-key")
    ? readApiRequestContext(requestHeaders)
    : resolveRequestSession(requestHeaders);
});

export const getSession = cache(async (): Promise<AppSession> => {
  const headersList = await headers();
  const resolved = await getResolvedRequestSession();
  const session = resolved?.session;

  if (!session) {
    const pathname = headersList.get("x-pathname");
    const isApiCall = pathname?.startsWith("/api");
    if (isApiCall) {
      unauthorized();
    }

    redirect("/auth/signin");
  }

  return session as AppSession;
});

export const getUser = cache(async (): Promise<SessionUser> => {
  const session = await getSession();
  return session.user;
});

export const getMember = cache(async () => {
  const session = await getSession();
  const servicesContainer = await getServicesContainer();
  const member = await servicesContainer.teamService.getMemberById(
    session.user.memberId,
  );

  if (!member) {
    throw new Error("Member not found");
  }

  return member;
});

export const getActor = cache(async () => {
  const session = await getSession();
  const headersList = await headers();
  const { ip } = getClientIp(headersList, { trustNormalizedHeader: true });

  const resolved = await getResolvedRequestSession();
  if (headersList.has("x-api-key") && !resolved?.apiKey) {
    unauthorized();
  }

  return memberEventSource(session.user.memberId, {
    apiKey: resolved?.apiKey ?? undefined,
    ip,
    userAgent: headersList.get("user-agent"),
  });
});

export const getServicesContainer = cache(async () => {
  const { organizationId } = await getOrganizationIdAndSlug();

  const servicesContainer = ServicesContainer(organizationId);
  return servicesContainer;
});

export const getOrganizationId = cache(async () => {
  const { organizationId } = await getOrganizationIdAndSlug();
  return organizationId;
});

export const getOrganizationFullDomain = cache(async () => {
  const { organizationSlug, organizationDomain } =
    await getOrganizationIdAndSlug();

  const domain = organizationDomain?.trim();
  return domain || `${organizationSlug}.${process.env.PUBLIC_DOMAIN}`;
});

export const getWebsiteUrl = cache(async () => {
  const organizationDomain = await getOrganizationFullDomain();
  return `https://${organizationDomain}`;
});
