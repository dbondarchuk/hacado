import { getAdminUrl } from "@hacado/utils/website";
import type { CSSProperties } from "react";
import { getFontFamily, getPadding } from "../../style-inputs/helpers/styles";
import { type OnlineMeetingProps } from "./schema";

export const getStyles = ({
  props,
  style,
}: OnlineMeetingProps): CSSProperties => ({
  color: style?.color ?? undefined,
  backgroundColor: style?.backgroundColor ?? undefined,
  fontFamily: getFontFamily(style?.fontFamily),
  padding: getPadding(style?.padding),
});

function meetingLogoPath(type?: string | null): string {
  if (type === "teams") return "/logos/microsoft_teams.svg";
  if (type === "zoom") return "/logos/zoom.svg";
  if (type === "google_meet") return "/logos/google_meet.svg";

  return "/logos/video-call.svg";
}

function resolveAdminBase(adminUrl?: string | null): string {
  const candidates = [
    adminUrl,
    typeof window === "undefined" ? getAdminUrl() : "",
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    if (trimmed.includes("undefined")) continue;

    return trimmed.replace(/\/$/, "");
  }

  return "";
}

export const getLogoUrl = (
  props: OnlineMeetingProps["props"],
  options?: {
    adminUrl?: string | null;
    meetingType?: string | null;
  },
): string => {
  if (props?.logoUrl) {
    return props.logoUrl;
  }

  const path = meetingLogoPath(options?.meetingType ?? props?.type);
  const base = resolveAdminBase(options?.adminUrl);

  return base ? `${base}${path}` : path;
};
