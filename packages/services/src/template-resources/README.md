# Template resources

Template resources provide arguments backed by a selected, versioned resource. A
provider owns its roots, permissions, subscription feature, resolver, and builder
examples and guidance. Register the provider in `index.ts` and its shared metadata
in `@hacado/utils/template-resources`; add a core selector to the communication
UI registry when needed. App resources use the generic app selector. The selector only submits a resource
reference and reviewed revision. Preview and send resolve the arguments again on
the server, checking access, availability, revision, and argument collisions.

Insight preparation uses the same core providers while also requiring a ready
material belonging to the current insight. Insight bindings capture a hash of
the resolved arguments and provider version; the worker, approval, and dispatch
revalidate it. Insight app materials retain their app-owned resolver and may supply
builder examples and instructions through their material definition. Apps can also
declare `template-resource-provider` and implement the customer-context provider
contract. Ordinary communications discover connected, entitled, accessible apps
and re-resolve selections for the authorized customer and optional appointment.
Payment Links implements this contract for pending links on the selected appointment.
