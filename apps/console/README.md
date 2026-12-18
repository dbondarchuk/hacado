# Hacado console

The console is deployed independently from the Hacado customer stack. From `apps/console`, copy `.env.example` to `.env` and configure the identity provider and AI Gateway credentials. To build locally, start MongoDB and Redis first, then the console and worker:

```sh
docker compose -f docker-compose.database.yaml up -d --wait
docker compose -f compose.yaml up -d --build
```

CI publishes `ghcr.io/dbondarchuk/hacado-console` with the same branch, commit and `latest` tags as the other Hacado images. For production, copy `.env.prod.example` to `.env.prod`, fill in the domains, identity provider, storage and credentials, and set `VERSION` to the desired image tag. The production Compose file starts the console, worker, MongoDB and Redis together:

```sh
docker compose --env-file .env.prod -f docker-compose.prod.yaml pull
docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --wait
```

The console and worker use the same image and version. The worker runs the `worker` script instead of the web server. `/health` is an unauthenticated process health endpoint used by the console container health check. Stop the production stack with `docker compose --env-file .env.prod -f docker-compose.prod.yaml down`; omit `-v` to preserve the MongoDB and Redis volumes. The production and separate database Compose files use the same project, network and volume names by default; do not run them as separate stacks simultaneously.

Prospect MongoDB and Redis have separate persistent volumes and use host ports `27018` and `6380` by default. Set `PROSPECTS_MONGO_PORT` or `PROSPECTS_REDIS_PORT` to change those host ports. The console and worker connect over the shared Docker network using `PROSPECTS_MONGODB_URI=mongodb://mongo:27017` and `PROSPECTS_REDIS_URL=redis://redis:6379`; the host port mappings do not change those internal ports. For local Compose, the database stack creates the network shared with the application stack. Authentication has its own `CONSOLE_AUTH_MONGODB_URI` and `CONSOLE_AUTH_MONGODB_DB` settings. Their defaults point to the same MongoDB database as before so existing sessions continue to work; they can be configured independently.

For a locally running Next.js console or worker outside Docker, set `PROSPECTS_MONGODB_URI=mongodb://127.0.0.1:27018`, `CONSOLE_AUTH_MONGODB_URI=mongodb://127.0.0.1:27018` and `PROSPECTS_REDIS_URL=redis://127.0.0.1:6380` in `apps/console/.env.local` or the process environment, adjusting the ports if you changed them. The worker loads `.env*` files from `apps/console` with the same precedence as Next.js; process environment variables take precedence. Restart it after changing an env file. From the repository root, run `yarn workspace @hacado/console dev` for the console and `yarn workspace @hacado/console worker:dev` for the worker. `yarn workspace @hacado/console worker` runs the worker without watch mode. Stop the console and worker first with `docker compose -f compose.yaml down`, then the backing services with `docker compose -f docker-compose.database.yaml down`. Omitting `-v` preserves the data volumes.

When upgrading an existing deployment, copy `MONGODB_URI` and `MONGODB_DB` to both `PROSPECTS_MONGODB_URI`/`PROSPECTS_MONGODB_DB` and `CONSOLE_AUTH_MONGODB_URI`/`CONSOLE_AUTH_MONGODB_DB`, copy `REDIS_URL` to `PROSPECTS_REDIS_URL`, and rename the port settings to `PROSPECTS_MONGO_PORT` and `PROSPECTS_REDIS_PORT`. Keep the database name and Docker volumes to retain existing prospects and sessions.

Create a private S3-compatible bucket for prospect assets and configure `PROSPECTS_S3_BUCKET`, `PROSPECTS_S3_REGION`, and, if applicable, `PROSPECTS_S3_ENDPOINT`, `PROSPECTS_S3_FORCE_PATH_STYLE`, `PROSPECTS_S3_ACCESS_KEY_ID`, `PROSPECTS_S3_SECRET_ACCESS_KEY`, and `PROSPECTS_S3_SESSION_TOKEN`. With no explicit credentials, the AWS default credential chain is used. The bucket must allow the console to put, get, and delete objects (deletion is used to clean up failed uploads). No public bucket policy is needed.

In development, open `http://localhost:3010/console`. Published demo sites are available at `http://localhost:3010/{slug}` and their booking pages at `/{slug}/book`; `/` redirects to the console. In deployed environments, the base domain and upstream host's root return `ok` for Caddy. Register `http://localhost:3010/console/api/auth/callback/internal` with the identity provider for local sign-in. The console uses the localhost origin automatically, without changing `CONSOLE_ORIGIN`. OIDC and the required identity claim still apply. Local path routing is restricted to the Next.js development server and localhost (or `127.0.0.1`); deployed environments continue to use subdomains. If using `127.0.0.1`, register the callback with that exact host instead.

To access the development server through a proxy, set `DEMO_BASE_DOMAIN` to the demo base hostname and `CONSOLE_ORIGIN` to the console URL. They may be on different domains. Next.js allows development assets from the demo domain, its single-label subdomains and the console hostname; restart the development server after changing these settings.

Run `yarn workspace @hacado/console lint` to check the shared ESLint rules, or use `lint:fix` to apply supported fixes. The Docker build runs lint before building the console.

Point DNS for the hostname in `CONSOLE_ORIGIN` and wildcard DNS for `*.DEMO_BASE_DOMAIN` at the app's reverse proxy, and configure TLS for both. Forward the original Host header. For example, the console can use `https://console.example.com` while prospect sites use `https://{slug}.demo.example.net`. Set `DEMO_ORIGIN` to the demo base origin if its scheme or port differs from `CONSOLE_ORIGIN`; when omitted, links use the console scheme and port. Avoid configuring the console hostname as a prospect subdomain, since the console takes precedence. Register `CONSOLE_ORIGIN/api/auth/callback/internal` as the OIDC redirect URI. Configure the identity provider to include the required claim in the signed ID token; it must contain the configured value, either as a string or an array. When the ID token lacks an email address, Better Auth uses the user-info endpoint instead, so the claim must be available there. Browser sessions expire after one hour. API clients can use `Authorization: Bearer <CONSOLE_API_TOKEN>` against the console hostname.

Generation is processed by the separate worker. Publishing copies the current draft; later draft edits do not change the live demo until republished. The public booking form uses services from the prospect and simulates confirmation entirely in the browser.

The console marks a preview out of date when the saved prospect or demo settings differ from the generated snapshot or when images are added or removed after generation. Payment-only changes appear in the draft without regeneration. A separate unpublished changes status appears when an active site differs from its draft, including payment settings. Image changes are tracked from the introduction of this status; older uploads cannot be compared retrospectively.

The booking page contains one `BookingModern` block. AI can position it within the generated page, and the visual editor can move it. The demo editor and published pages use prospect services and simulated booking data rather than a live organization.

Demo payments are optional. Set `settings.demoPayment` to `{ "mode": "full", "currency": "USD" }`, `{ "mode": "percentage", "currency": "USD", "amount": 25 }`, or `{ "mode": "fixed", "currency": "USD", "amount": 20 }`. Fixed amounts use major currency units and are capped at the service price. Priced services show an interactive simulated payment; services without a positive price skip it. The example card cannot be edited and no payment is sent or collected. Payment settings are applied to the draft preview when saved; publish the draft to apply them to the public demo. Other changes still require generating a draft.

For new demos with multiple uploaded images, generation suggests a grid, masonry gallery, or carousel as a creative direction, varying by prospect and page. The AI can omit a gallery where it does not fit, and an explicit design instruction can request a particular layout. Existing drafts retain their layouts unless a revision asks to change them.

The prospect also accepts optional `businessDescription`, `targetAudience`, `specialties`, `locationDetails`, `brandPersonality`, and `testimonials` text. Provide only supported claims and actual quotes. Home-page generation plans a design, can search curated editable block patterns, and runs a separate review with one correction attempt for identified issues. Blocking issues or invalid review output fail the job without replacing the draft; remaining non-blocking suggestions appear on the prospect list. The review examines the block tree rather than rendering screenshots, so visual checks in the preview are still useful. These extra model calls increase generation time and usage; worker logs include phase and issue counts without the brief or generated copy.

The worker writes structured JSON logs for startup, job pickup, page generation, AI tool activity, cancellation, failures, and shutdown. Job and prospect IDs connect events, and each AI response includes its conversation ID. Set `LOG_LEVEL=debug` for completed tool steps; `info` is the default. Prospect details, file URLs, prompts, and AI text are not included in these worker events.

## API

The OpenAPI 3.1 document is publicly available at `/api/openapi.json` on the console hostname, or `/console/api/openapi.json` on localhost. It can be opened from the console sidebar or imported into an API client. Management endpoints require a console session or bearer token.

Create a prospect with `POST /api/prospects`, supplying its business details. Add services separately using `POST /api/prospects/{id}/services` or replace the catalog with `PUT /api/prospects/{id}/services` and a `{ "services": [...] }` body. Individual services support GET, PUT, PATCH, and DELETE at `/api/prospects/{id}/services/{serviceId}`. Each service accepts `name`, optional `group`, `description`, `durationMinutes`, and `price`. Services with the same group appear together in the booking form. A prospect needs an industry and at least one service before a demo can be created. Create a demo with `POST /api/prospects/{id}/demos`, supplying its `slug` and optional `settings` containing `styling`, `demoPayment`, or `instructions`. Regenerate and publish to apply business and service changes.

`industry` uses the shared business industry IDs, such as `hair-salon`, `day-spa`, and `fitness`; the complete enum is in the OpenAPI schema. The optional `address` uses the organization postal address structure: `streetAddress`, `addressLine2`, `addressLocality`, `addressRegion`, `postalCode`, and `addressCountry`.

Prospects have an outreach `status`: `discovered` (the default), `messaged`, `replied`, `follow_up`, `no_response`, `declined`, or `converted`. Set it using `PATCH /api/prospects/{id}`. Status is private and does not affect generated demos.

After publishing, an active prospect's home page is at `https://{slug}.{DEMO_BASE_DOMAIN}/` and its booking page is at `https://{slug}.{DEMO_BASE_DOMAIN}/book`, using the scheme and port from `DEMO_ORIGIN` when set, or `CONSOLE_ORIGIN` otherwise. The OpenAPI document exposes the configured pattern as `x-published-demo-url-template`. In local development, use `http://localhost:3010/{slug}` and `http://localhost:3010/{slug}/book`. Unpublished or deactivated demos return 404.

The optional `settings.styling` uses the same brand settings as admin: `fonts` accepts `primary`, `secondary`, and `tertiary` Google Fonts catalog names, and `colors` is an array of unique `{ "type": "primary", "value": "#123456" }` overrides. The OpenAPI document lists the available color types. Styles are saved in the draft and published snapshot, so regenerate and publish a draft to apply changes.

The optional top-level `instagram_url`, `website_url`, and `booking_url` fields accept HTTP or HTTPS URLs or empty strings. They are private and are not passed to generation or included in published demos. Update them using `PATCH /api/prospects/{id}`.

After creating a prospect, upload assets with `POST /api/prospects/{id}/assets` as multipart form data containing `kind` (`logo` or `additional`) and `file`. To import a URL, send JSON such as `{ "kind": "additional", "url": "https://example.com/photo.jpg" }` (use `logo` for a logo). Logo uploads update the prospect record. Logos must be PNG, JPEG, WebP, or GIF; other files can be attached as additional assets. Files are limited to 10 MB. `GET /api/prospects/{id}/assets` lists assets, and `GET /api/prospects/{id}/assets/{assetId}` downloads one using console authentication.

Images are served via unguessable public console URLs so they can appear on demos and be provided to the page generator. Anyone with an image URL can access that image. Other file types remain authenticated downloads and are not provided to the generator. URL imports accept only public HTTP(S) addresses and validate each redirect target.

Uploaded files can be renamed with PUT or PATCH on `/api/prospects/{id}/assets/{assetId}` using a `{ "name": "..." }` body, and deleted from the prospect form or with DELETE on the same endpoint. Deleting the current logo also clears it from the prospect record. Files referenced elsewhere in a draft or published site must be removed from those places before deletion.

Use `POST /api/demos/{id}/generate` with an optional `instruction`, then poll `GET /api/demos/jobs/{jobId}`. Once the job completes, preview the draft in the console and call `POST /api/demos/{id}/publish` to make it public. `GET /api/demos`, `GET /api/demos/{id}`, `PUT /api/demos/{id}`, and `POST /api/demos/{id}/deactivate` support management. Generation never automatically publishes.

Use the demo actions menu or `DELETE /api/demos/{id}/draft` to discard a draft and make the next generation start from scratch. The published site and demo settings remain in place. Cancel or wait for an active generation first.

Cancel a queued or running generation from the prospect's actions menu or with `POST /api/demos/jobs/{jobId}/cancel`. The job is marked cancelled immediately; a running worker observes the cancellation and aborts its generation request. A cancelled job cannot save its generated draft. Cancellation does not undo a draft already saved before the cancellation.

Use `DELETE /api/prospects/{id}` to permanently delete a prospect, its demo pages, uploaded files, and generation history. `DELETE /api/demos/{id}` deletes only the demo and its generation history. A queued or running generation must finish first. If cleanup fails, the prospect is marked for deletion and the request can be retried. Previously served images may remain in browser or proxy caches for up to five minutes.
