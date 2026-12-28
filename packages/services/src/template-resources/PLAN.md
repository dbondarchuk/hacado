# Email template resource bindings: follow-up work

Internal planning notes for resource-backed email variables. This describes the
current workspace and proposed work; it is not a specification of completed
features. See [README.md](./README.md) for the provider architecture.

This plan focuses on email. Text-message templates may also need resource
dependency and binding support later; audit their editor, demo previews, send
and automation paths separately before extending the design. Account for SMS
length and segment limits after real resource values are resolved, and apply
the same access checks and missing-resource safeguards.

## Terminology

- A **resource dependency** is an email's use of a provider's variables, such
  as `{{discountOffer.code}}`. The current communication flow detects it from
  the subject and document; it is not necessarily stored as separate metadata.
- A **resource binding** is a selection of a particular resource, including its
  provider, asset, ID and reviewed revision. Selection can be deferred until a
  message is sent. Insight material bindings have additional Insight-specific
  validation and lifecycle requirements.
- **Demo arguments** are sample values for editing and previewing. They are not
  a selected resource and must never be used as actual send data.

## Current behavior and limitations

- Core discount metadata supplies example `discountOffer` values and guidance.
  Normal communication detects referenced resource roots and offers a selector;
  preview and send resolve selected resources server-side and validate access,
  availability, revision and collisions. App providers use a similar contract.
- Insight preparation passes resource examples and instructions to its email
  agent for selected materials. Ordinary Avo email generation does not yet
  consistently expose the available resource contracts to both the editor
  form-apply and chat direct-save paths. Avo may therefore omit the needed
  placeholders or invent offer details.
- The email template editor does not yet provide a complete resource dependency
  management workflow. In particular, verify and improve how provider demo
  arguments reach the editor canvas and previews: a template using a discount
  should show representative values while being designed, without requiring a
  real discount or treating samples as real values.
- The appointment reminders/follow-up configuration selects an email template
  but does not select or resolve its template resources. Its job renders with
  appointment arguments; unguarded missing discount variables can render empty
  and the message can still be sent. Other automated email consumers must be
  audited individually; the normal communication safeguards do not automatically
  protect all template rendering paths.
- Avo's one-off chat communication and other custom send surfaces require a
  separate audit: the normal send dialog's selector is not proof that those
  paths can choose or submit a binding.

## Required work

### Template editor and previews

- Provide an understandable way to add, inspect and manage resource
  dependencies in the email editor, including core and eligible app providers.
  Show available variables and insert them into supported content fields. Make
  clear whether a resource is required or conditionally optional, and explain
  that a specific resource can be chosen later where supported.
- Decide whether detected usage remains the source of truth or whether explicit
  dependency metadata is needed. Define how add, remove, rename, imported
  templates, subject-only usage and manually entered variables stay consistent.
  Removing a dependency must not silently leave unresolved references behind.
- Supply provider-owned demo arguments to the editor canvas, subject preview,
  render preview and AI builder context. Use the same provider definitions and
  consistent formatting, avoiding collisions and unsafe keys. Show that the
  values are examples; never persist sample values as live bindings or render
  them into customer messages.
- Handle unavailable providers, permissions, plan access, app disconnection and
  missing or changed contracts with clear feedback, without losing content.

### Avo generation

- Expose eligible resource definitions, variable paths, instructions and demo
  values to both form apply and direct save. Use the same contract as the UI,
  rather than embedding discount-specific assumptions in each prompt.
- For a generic promotion, generate a reusable email using discount variables
  and defer the actual selection to a supported send flow. Do not invent a code,
  discount amount, expiry or other terms.
- For a named promotion such as “our New Year promo”, search accessible business
  data. Use a clear match to understand the offer while retaining resource
  variables; ask for clarification when several matches are plausible. If no
  match exists, do not invent terms; explain that the resource must be created
  or selected before sending. Apply permissions and avoid claiming a match was
  found without evidence.
- Decide whether a named promotion should set a persistent default resource or
  always require selection at send time. If defaults are supported, define
  storage, permissions, review, expiry, revision handling and what happens when
  a default becomes invalid. Do not confuse a default with demo data.
- Preserve existing document operations and form-apply behavior, and make the
  dependency discoverable after either generation path saves the template.

### Automated and other send paths

- Audit every email template consumer, including appointment follow-ups,
  reminders and app-owned automation, for available arguments, resource
  selection, validation, preview and delivery behavior.
- At configuration and enable time, detect required dependencies and either
  let the user configure a supported resource or block the configuration with
  actionable feedback. Define optional guarded content consistently with the
  existing resolver.
- Revalidate at delivery time, including when a template changes after setup,
  a resource expires or changes, or access is revoked. Fail closed for missing
  required resources and surface actionable delivery failures. If automated
  discounts are supported, resolve for the actual customer and document the
  policy for revision changes and review.
- Extend the chat send flow if it should support selecting resources there;
  carry reviewed references through proposal, approval, preview and dispatch.
  Keep server-side resolution and authorization authoritative.

## Verification

- Exercise form apply and direct save with generic promotions, named matches,
  ambiguous matches and no matching promotion. Check placeholders, not sample
  or invented values, are stored.
- Verify editor and subject previews show demo discount values; ensure real
  preview and send use only an authorized selected resource, and missing,
  stale, unavailable or unauthorized required resources fail safely.
- Cover manually added and removed variables, optional guarded sections,
  provider collisions and unavailable apps. Verify an automated follow-up
  cannot silently send incomplete required offer details, including after a
  previously configured template is edited.
