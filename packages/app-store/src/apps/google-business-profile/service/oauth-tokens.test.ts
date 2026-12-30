import { decrypt, encrypt } from "@hacado/utils/server";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeRefreshedGoogleOAuthTokens } from "./oauth-tokens";

test("keeps the stored refresh token when Google only returns a new access token", () => {
  const storedRefreshToken = encrypt("1//original-refresh-token");
  const stored = {
    access_token: encrypt("ya29.old-access-token"),
    refresh_token: storedRefreshToken,
    expiry_date: 1,
    token_type: "Bearer",
  };

  const merged = mergeRefreshedGoogleOAuthTokens(stored, {
    access_token: "ya29.new-access-token",
    expiry_date: 2,
    token_type: "Bearer",
  });

  assert.equal(decrypt(merged.access_token), "ya29.new-access-token");
  assert.equal(merged.refresh_token, storedRefreshToken);
  assert.equal(decrypt(merged.refresh_token), "1//original-refresh-token");
  assert.equal(merged.expiry_date, 2);
});

test("encrypts a newly issued refresh token once", () => {
  const stored = {
    access_token: encrypt("ya29.old-access-token"),
    refresh_token: encrypt("1//original-refresh-token"),
  };

  const merged = mergeRefreshedGoogleOAuthTokens(stored, {
    access_token: "ya29.new-access-token",
    refresh_token: "1//rotated-refresh-token",
  });

  assert.equal(decrypt(merged.refresh_token), "1//rotated-refresh-token");
  assert.equal(decrypt(merged.access_token), "ya29.new-access-token");
});
