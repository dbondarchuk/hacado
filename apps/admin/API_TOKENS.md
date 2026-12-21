# API tokens

Users can create and revoke named API tokens from their profile. The token is shown only when it is created; store it securely. Requests authenticate by sending the token in the `X-API-Key` header:

```sh
curl -H "X-API-Key: YOUR_TOKEN" "https://YOUR_ADMIN_HOST/api/customers"
```

Tokens belong to the creating user. Requests use their current active membership, role and subscription. Revoking a token or removing its user's active membership prevents subsequent requests. Existing route permission and subscription checks apply. API calls that generate activity record the member and the token's ID, name and short preview; the full token is never included in activity records.

Tokens can be used with admin API routes. Better Auth account and token management endpoints require a browser session.
