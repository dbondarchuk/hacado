---
description: Create, use, and revoke an API token.
---

# API tokens

An API token gives an integration access as the user who created it, in the organization selected when the token was created. The user's current membership and role in that organization, and applicable subscription checks, determine what it can do. A token stops working if that membership is removed or deactivated; it will never switch to another organization.

## Create a token

1. Sign in to Hacado and open your **Profile**.
2. In **API tokens**, select the plus button.
3. Enter a name that identifies the integration and select **Create token**.
4. Copy the token and store it securely. The full value is shown only once; the profile list shows only a short preview.

Use a separate token for each integration so you can revoke one without interrupting the others.

Tokens created before organization binding was introduced do not have an organization recorded and cannot be used. Revoke them and create replacement tokens in the intended organization.

## Use a token

Send the token in the `X-API-Key` header. For example, set the token in your shell and request up to ten recently created pending or confirmed appointments:

```bash
export HACADO_API_TOKEN='your-api-token'

curl --get 'https://app.hacado.com/api/appointments' \
  --header "X-API-Key: ${HACADO_API_TOKEN}" \
  --data-urlencode 'limit=10'
```

Replace `your-api-token` with the token you created. The response contains an `items` array and a `total` count.

<Callout type="warning">
API tokens cannot perform actions that require elevated or critical access, such as refunds and certain sensitive configuration changes. Complete those actions in Hacado using a browser session and the requested verification.
</Callout>

API requests are subject to the user's current access. Invalid or revoked tokens are rejected, and requests that the user cannot perform may return `403 Forbidden`. Account and token management endpoints require a browser session.

If a token exceeds its rate limit, the API returns `429 Too Many Requests` with a `Retry-After` header indicating how many seconds to wait.

## Revoke a token

In **Profile → API tokens**, select the delete icon next to the token and confirm. Requests using it will no longer authenticate. Create a new token and update the integration if access is needed again.

When an API action produces an activity event, the activity record identifies the member and shows that it was made via API, along with the token name and preview.
