---
description: Which plan each App needs, which team roles can add or remove it, and how many copies you can have.
---

# Plans and permissions

Two things decide whether you can add an App: the **plan** your workspace is on, and the **role** you have on the team. This page explains both and lists every App in one table.

## What you see in the Store

The **Store** only shows Apps you can add right now. If an App you expect is missing, either your plan is too low or your role cannot add it.

![The App Store with featured and all Apps](/img/apps/store-desktop.png)

If you open an App's address directly and you cannot add it, Hacado sends you back to the Store.

If an App is already connected and your plan later drops below what it needs, its page shows **This app requires a Solo subscription** with an **Upgrade in brand settings** link. Upgrade under **Settings → Brand → General**. See [Subscription and checkout](/docs/getting-started/subscription-and-checkout).

### Plans

| Plan   | Apps you can add                                                          |
| ------ | ------------------------------------------------------------------------- |
| Free   | Apps marked **Free** in the table below.                                  |
| Solo   | Everything on Free, plus Apps marked **Solo**.                            |
| Studio | Everything on Solo. No App needs Studio, but Studio adds team seats.      |

Apps that need Solo also stop doing background work when the workspace falls back to Free. For example, scheduled jobs for a Solo App are skipped, and **Custom Scripts** stops loading on your site.

## Who can add and remove Apps

Every App is either a **Company** App or a **Member** App.

- A **Company** App belongs to the whole workspace. One connection serves everyone.
- A **Member** App belongs to one person, for example their own calendar. Each person adds their own.

| Role        | Add or remove Company Apps | Add or remove their own Member Apps | Use Company Apps |
| ----------- | -------------------------- | ----------------------------------- | ---------------- |
| Owner       | Yes                        | Yes                                 | Yes              |
| Admin       | Yes                        | Yes                                 | Yes              |
| Coordinator | No                         | Yes                                 | Yes              |
| Staff       | No                         | Yes, except the two below           | Yes              |

Two Member Apps need the **Coordinator** role or higher, because they hide times from the whole team: **Busy events** and **URL busy events**.

Owners and Admins can see and manage other people's Member Apps. An Admin cannot see the Owner's own Member Apps.

### Good to know

- A Coordinator or Staff member can use a Company App, for example open the Waitlist, but cannot disconnect it.
- Roles are set under **Settings → Team**. See [Team settings](/docs/settings/team).

## How many copies you can add

Some Apps can only be connected once. When that is the case, the Store button reads **Already installed** and stays disabled.

- A Company App that allows one copy can be added once for the whole workspace.
- A Member App that allows one copy can be added once per person. Someone else adding it does not block you.

## Every App at a glance

| App | Minimum plan | Belongs to | Who can add it | Copies |
| --- | --- | --- | --- | --- |
| [Weekly schedule](/docs/apps/weekly-schedule) | Free | Company | Owner, Admin | One |
| [Smart schedule](/docs/apps/smart-schedule) | Free | Company | Owner, Admin | More than one |
| [URL schedule provider](/docs/apps/url-schedule-provider) | Solo | Company | Owner, Admin | More than one |
| [Busy events](/docs/apps/busy-events) | Free | Member | Coordinator and up | One per person |
| [URL busy events](/docs/apps/url-busy-events) | Solo | Member | Coordinator and up | More than one |
| [ICS Feed](/docs/apps/ics-feed) | Free | Member | Any role | More than one |
| [Calendar Writer](/docs/apps/calendar-writer) | Free | Member | Any role | More than one |
| [Google Calendar](/docs/apps/google-calendar) | Free | Member | Any role | More than one |
| [Outlook](/docs/apps/outlook) | Free | Member | Any role | More than one |
| [CalDAV Calendar](/docs/apps/caldav) | Free | Member | Any role | More than one |
| [Zoom](/docs/apps/zoom) | Solo | Member | Any role | More than one |
| [CardDAV contacts](/docs/apps/carddav) | Solo | Member | Any role | One per person |
| [My appointment notifications](/docs/apps/my-appointment-notifications) | Free | Member | Any role | One per person |
| [Customer Appointment Updates](/docs/apps/customer-appointment-updates) | Free | Company | Owner, Admin | One |
| [Appointment Reminders](/docs/apps/appointment-reminders) | Free | Company | Owner, Admin | One |
| [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications) | Solo | Company | Owner, Admin | One |
| [Customer package email notification](/docs/apps/customer-package-email-notification) | Solo | Company | Owner, Admin | One |
| [Text message auto reply](/docs/apps/text-message-auto-reply) | Free | Company | Owner, Admin | More than one |
| [Text Message Forwarding](/docs/apps/text-message-forwarding) | Free | Company | Owner, Admin | More than one |
| [Textbelt SMS](/docs/apps/text-belt) | Solo | Company | Owner, Admin | More than one |
| [SMTP](/docs/apps/smtp) | Solo | Company | Owner, Admin | One |
| [Resend](/docs/apps/resend) | Solo | Company | Owner, Admin | More than one |
| [Stripe](/docs/apps/stripe) | Solo | Company | Owner, Admin | More than one |
| [Square](/docs/apps/square) | Solo | Company | Owner, Admin | More than one |
| [PayPal](/docs/apps/paypal) | Solo | Company | Owner, Admin | More than one |
| [Payment Links](/docs/apps/payment-links) | Solo | Company | Owner, Admin | One |
| [Blog](/docs/apps/blog) | Solo | Company | Owner, Admin | One |
| [Waitlist](/docs/apps/waitlist) | Solo | Company | Owner, Admin | One |
| [Forms](/docs/apps/forms) | Solo | Company | Owner, Admin | One |
| [Gift Card Studio](/docs/apps/gift-card-studio) | Solo | Company | Owner, Admin | One |
| [My Cabinet](/docs/apps/my-cabinet) | Solo | Company | Owner, Admin | One |
| [Automatic Structured Data](/docs/apps/automatic-structured-data) | Free | Company | Owner, Admin | One |
| [Automatic AI Discovery](/docs/apps/automatic-ai-discovery) | Free | Company | Owner, Admin | One |
| [Custom Scripts](/docs/apps/custom-scripts) | Solo | Company | Owner, Admin | One |
| [Google Analytics](/docs/apps/google-analytics) | Solo | Company | Owner, Admin | One |
| [Google Business Profile](/docs/apps/google-business-profile) | Solo | Company | Owner, Admin | One |
| [Webhooks](/docs/apps/webhooks) | Solo | Company | Owner, Admin | More than one |

Every new workspace starts with **Automatic Structured Data** and **Automatic AI Discovery** already connected. The [setup wizard](/docs/getting-started/workspace-install-wizard) can also connect Apps such as Customer Appointment Updates, Appointment Reminders, Waitlist, Blog, Forms, Gift Card Studio, and My Cabinet, depending on what you choose.

## What happens next

- Read [Scopes and events](/docs/apps/scopes-and-events) to understand what each App is allowed to do.
- Go back to the [Apps overview](/docs/apps/overview).
