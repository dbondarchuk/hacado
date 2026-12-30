import { encrypt } from "@hacado/utils/server";

export type GoogleOAuthTokens = {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  id_token?: string | null;
  expiry_date?: number | null;
  token_type?: string | null;
};

export function mergeRefreshedGoogleOAuthTokens(
  stored: GoogleOAuthTokens,
  refreshed: GoogleOAuthTokens,
): GoogleOAuthTokens {
  const next: GoogleOAuthTokens = {
    ...stored,
    ...refreshed,
  };

  if (refreshed.access_token) {
    next.access_token = encrypt(refreshed.access_token);
  }

  if (refreshed.refresh_token) {
    next.refresh_token = encrypt(refreshed.refresh_token);
  } else {
    next.refresh_token = stored.refresh_token;
  }

  return next;
}
