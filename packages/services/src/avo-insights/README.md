# Proactive Avo

Proactive Avo evaluates business data without calling a model. Its dashboard tab is
`/dashboard?activeTab=avo-insights`. The registry contains 18 core detectors (including two paused capacity detectors) alongside app-owned blog and waitlist
detectors. Apps implement `avo-insight-provider`; each owns its queries and labels.
Feature and subscription checks run before detector execution, including financials.

## Deployment and defaults

1. Run `yarn migration:up` to install the insight indexes.
2. Deploy/restart admin, job processor, avo-worker, and notification sender together.
3. Insights are enabled by default for installed organizations. An owner/admin
   can opt out under Settings > Avo Insights. Set `AVO_INSIGHTS_ENABLED=false`
   consistently on admin, job processor, and avo-worker to disable the environment default; `AVO_INSIGHTS_ORGANIZATIONS`
   can still enable selected organization IDs. A saved organization setting
   takes precedence over either environment default, including an explicit opt-out.

Scheduling is registered immediately when enabled in the UI. Organizations
are discovered at worker startup and hourly. Evaluations run every
30 minutes, with daily and weekly local-date checkpoints after 08:00. Monday is
the start of the reporting week. Events request debounced reevaluation, and the
periodic scan repairs missed events. Disable in organization settings to stop
proactive evaluation; underlying booking and waitlist automations keep operating.

## Tomorrow availability

The core `tomorrow` detector ranks currently assigned services for each active
member by completed, confirmed appointments in the preceding 90 days. Future,
in-progress, canceled, and no-show appointments do not count. Ties prefer the
most recent completed booking, then service ID for a stable result. Members
without eligible history produce no finding; there is no shortest-service fallback.

Fixed services use their current catalog duration and staff override. Flexible
services use the most frequent historical service duration that still fits the
current minimum, maximum, and step; ties prefer the most recent booking. Add-on
time is excluded. A current staff duration override takes precedence.

Availability is queried for that duration over tomorrow in the business timezone,
using the normal schedule, busy-time, and booking-notice rules. Overlapping start
times are reduced to non-overlapping windows. The candidate includes visible
`service` and `duration` facts, hidden `serviceId`, and member/service entity
references. Occurrence identity remains member plus local date. The calendar
review action and private email/social preparation actions remain available.

## Cards, refresh, and snooze

The whole card links to insight review. Its separate overflow menu can open the
source record, snooze, dismiss, or restore without opening that review. Cards
summarize amounts and visible facts; detail facts retain their insertion order.

Dashboard Refresh requests a full asynchronous evaluation, not an individual-card
refresh. It does not prepare materials or announce new findings. Reload deployed
job-processor and avo-worker code before refreshing to test a detector change;
otherwise an already-running process can still evaluate the previous logic.

Preference requests accept `snoozeDuration`: `tomorrow` (default), `three-days`,
or `next-week`. The server stores 08:00 on the local date one, three, or seven
days ahead using the configured business timezone. Snoozing remains member-scoped
and does not extend `expiresAt` or reactivate resolved insights. Restore clears
personal dismissal and snooze state; it does not clear workspace resolution.

## New insight notifications

Automatic discovery emits `avoInsight.detected` once per new occurrence. Repeated
evaluation or evidence updates keep the same occurrence quiet. Manual refresh,
settings-triggered refresh, and action revalidation do not emit the event;
insights first discovered that way also stay quiet on the next scheduled scan.
Pending event publications retry during automatic evaluations only.

Each candidate owns required `notifications.dashboard` and `notifications.push`
content (translated `title` and `message`, with optional arguments). Apps use
their own translation namespaces. Optional `notifications.email` content is
reserved for future delivery; no new-insight emails are sent. Event handlers
reload the insight, settings, memberships, app access, and subscription before
choosing recipients. Dashboard toasts and browser push deep-link to the insight.

## Preparation and approval

Every insight declares a primary `target` (`company`, `customer`,
`appointment`, or `member`) and a preferred action for any suggested material.
For example, an individual return insight can declare:

```ts
target: { type: "customer", customerId: customer._id },
materials: { email: { preferredAction: "send-to-target" } },
```

Email currently supports sending to customer and appointment targets, or creating
a reusable template. Company and member targets use templates until their own
delivery workflows exist. `entityRefs` remain the related records used for links
and filtering; hidden facts are not recipient identifiers. Target and preference
changes alter the insight revision and require a fresh review of prepared content.

Preferences can also use an app's namespaced material asset as the key, with an
app-defined action name. App material providers receive the insight during
discovery and preparation, and app material views receive its target and that
asset's preferred action. The app remains responsible for implementing its own
actions; declaring a preference does not execute one.

Detectors that prefer email `send-to-target` must implement `validateAction`. The
service invokes the owning detector at approval and again before dispatch, and
rejects the action if the detector is unavailable or has no validator. Validators
own opportunity-specific checks, such as an unpaid balance or a subsequent
booking; the email material resolves the current target and does not switch on
detector IDs. App detectors can implement the same callback through
`defineInsightDetector`.

Each detector or app supplies presentation metadata with its facts:

```ts
facts: {
  balance: {
    value: 5.73,
    label: "admin.avoInsights.facts.balance",
    format: "currency",
  },
  appointmentId: { value: appointment._id, isVisible: false },
}
```

`isVisible` defaults to true. Labels use full translation keys in the owning core or app namespace. Formats are `text`, `number`, `currency`, `date`, `datetime`, and
`percent` (25 means 25%). Detail facts display in insertion order, and empty values are
omitted. Hidden facts remain available to authorized actions and Avo; visibility
is a presentation preference, not an access boundary. Use `insightFactValue` or
`insightFactValues` when consuming values for actions and model context. Every
fact uses the object shape; primitive facts are not supported.

Only organization owners and admins can access insights or manage their settings
at `/dashboard/settings/avo-insights`. Coordinators and staff cannot access the
feed, contextual cards, API, or insight chat tools.

The insight feed, counts, details, app capabilities, and prepared materials are
checked against current membership, billing, resource permissions, and app access.
Preparations are shared by authorized members of the organization. Dismissal,
read state, snoozing, and material selections are personal. Starting preparation
saves the selected materials and brief in the member's insight preference, even
when results already exist or queueing fails. Reopening restores those choices,
filtered by current material access. Retrying one material preserves the original
selection and brief.

Discounts are core materials for revenue and retention insights, gated by the
discounts feature and discount permissions. An owner can select an existing
discount or review an Avo suggestion; selecting it records a ready discount
preparation and saves a material reference in the personal selection. This works
without an email. When an email is also selected, its queued preparation captures
the selected discount binding and revision separately from the owner brief.

Preparing materials returns HTTP 202 after persisting `queued` records and
enqueuing a `prepareInsightMaterials` job on the existing `avo-worker` queue.
Results stay in the insight's preparation collection. The dialog polls every five
seconds while queued or running; closing it does not cancel generation.

`@hacado/avo-runtime` shares the specialist builders between admin chat and the
worker. Server callers use the explicit builder `/server` exports and
`@hacado/page-builder-base/style/definitions`. Package exports have no
application-specific conditions; editor components stay out of the worker runtime.
The page adapter accepts additional block catalogs from the composition layer,
and core insights obtain app metadata through the connected-app service contract.
There is no admin callback. Deploy admin and avo-worker together, run migrations,
and provide the worker with the same AI provider credentials, billing product map,
stock media credentials, and public/admin domains as admin.

Current membership, billing, app access, and insight revision are rechecked before
generation. BullMQ retries infrastructure failures; persisted material attempt IDs
protect user retries. Ready results survive job recovery. Model failures are saved
for explicit retry. Notification delivery can retry without regenerating materials.
Exhausted infrastructure retries fail only unfinished materials and notify the
requester; completed drafts remain available. A stale attempt without a heartbeat
for twenty minutes can be retried from the review dialog.
Stored materials can still be reviewed after the opportunity resolves.

Apps declare `avo-insight-material-provider` and implement
`IAvoInsightMaterialProvider` to own preparation, preview, and draft persistence.
App material IDs use `app:<installationId>:<localMaterialId>`; labels, permissions,
feature requirements, and preview presentation come from the app. Core asset types
contain only page, email, banner, and social. Providers may implement
`getInsightMaterialAssetsForInsight(app, insight)` to suggest materials dynamically
for compatible insights without adding app names or asset types to core detectors.
Preparation receives the verified insight; saving also receives the actor and
preparation ID so the app can revalidate its own action. App-owned interactive
material views register through `@hacado/app-store/insight-materials` and use the
generic `app` presentation kind. Core dispatches to the view without owning its UI
or business rules. App actions carry the owning
installation ID and its local action ID.
App automations declare `avo-insight-action-provider`. Shared services only
dispatch to eligible providers. Fact helpers live at
`@hacado/utils/insight-facts`; labels are full `AllKeys`, including each app's
translation namespace.

`avoInsight.materialsPrepared` records activity and sends dashboard/push outcomes
to the requesting owner/admin, with a link back to the insight. Email previews
fetch authenticated JSON and use the shared sandboxed `srcDoc` preview, so the
admin site's frame-ancestor policy stays intact. Blog previews render the title
and Markdown; gift card designs use the app's demo values and business currency.

Seasonal occasions use business country, recognized state/province, and timezone.
National and gifting occasions are enabled by default; regional public occasions
can be selected in settings. Lead time defaults to 21 days (7–60). The actual
occasion and its observed substitute are one campaign, and each occurrence/year
has a stable identity.

Selected materials share an owner brief and proposed destination. Pages, blog
posts, gift card designs, banners, emails, and captions are prepared privately.
Saving creates an unpublished page/post, archived gift card design, or email
template; owners review and publish in existing editors. Banner preparation is a
standalone draft section, never a modification to a live homepage. Social text is
copyable. Approved unpaid-appointment reminders, individual return-visit
messages, and milestone celebrations can be sent from the insight review. These messages use the existing
individual communication flow; email marketing consent and unsubscribe controls
are not currently available. Waitlist approvals enter the existing configured offer queue.
An app material can declare `bindingArgumentRoots` and implement
`resolveInsightMaterialBinding` to provide current template arguments from a
saved resource. Optional `bindingGuardRoot` and `bindingLinkRoot` identify a
conditional root and a customer-facing URL when applicable. A binding does not
require a URL: discounts and other materials can supply ordinary values. For
example, payment links provide `{{paymentLink}}` and
`{{payment.amountFormatted}}`, while discounts provide `{{discountOffer.code}}`
and `{{discountOffer.valueFormatted}}`. Approval resolves each used binding on
the server, compares it with the reviewed revision and rejects argument-name
collisions; dispatch resolves it again before sending.
Each email draft exposes one merged `templateArguments` object and a list of
binding references (`provider`, `asset`, `resourceId`, `revision`). The
reference contains no provider arguments. At approval and delivery, the server
reloads the resource, rechecks access and compares a deterministic revision of
its arguments, declared roots and provider version. Core resources register in
`template-resources`; insight bindings adapt those providers and add insight-specific
preparation checks. App providers declare roots and implement their resolver without
adding fields to the email draft or execution schema.
Payment links remain explicit approval actions and are not created by preparation.
The email editor submits the edited content with its preparation and revision to
the insight approval endpoint. Approval reloads the recipient and insight evidence
and claims a durable execution before queuing. Delivery rechecks sender access,
the recipient and relevant balance, booking, or milestone evidence, then claims
the dispatch once. Marking the insight resolved after approval preserves the
queued message; relevant payment, booking, or recipient changes block it.

Execution records are claimed before side effects. Duplicate approvals do not
repeat an action. An uncertain result is retained for manual reconciliation in
the communication logs or destination editor, rather than retried blindly.

## Verification and operational notes

Run `node --import tsx --test packages/services/src/avo-insights/insights.test.ts`
from the repository root. The suite uses in-memory data and covers core detectors,
provider dispatch, scheduled checkpoints, holiday calendars, permissions,
lifecycle, preferences, and execution deduplication without Redis, MongoDB, or
model calls. App detector tests live beside their implementations at
`packages/app-store/src/apps/blog/service/insight-detectors.test.ts` and
`packages/app-store/src/apps/waitlist/service/insights.test.ts`.

Run `yarn test:typescript-boundaries` to check explicit package exports and keep
app implementations and application aliases out of core packages.

After building the six worker apps, run `node --test scripts/worker-imports.test.cjs scripts/avo-builder-runtime.test.cjs` to load their
bundles with Next.js imports blocked, without starting queues or HTTP servers.

Detector errors retain previous findings and are logged with organization and
detector IDs. Queries have explicit safety bounds; exceeding one fails that
detector rather than resolving findings from incomplete data. Inspect stale
findings and logs before expanding the pilot. Preparations interrupted for more
than 20 minutes can be retried individually. Organization deletion automatically
includes these collections through the existing organization-scoped purge.

Do not attribute revenue merely because a booking/payment follows an insight.
Execution and preparation IDs provide explicit action history; additional
attribution requires a verified link to the resulting booking/payment.
