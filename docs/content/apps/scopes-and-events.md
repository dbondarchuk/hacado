---
description: What each App scope and subscribed event means, in plain words, with where you will notice it in Hacado.
---

# Scopes and events

Every App guide lists two technical things in its **At a glance** table: **scopes** and **subscribed events**. This page explains both, so you can tell what an App is allowed to do before you add it.

## Scopes

A scope is one thing an App is allowed to do inside your workspace. An App only gets the scopes it declares. It cannot do anything else.

You see an App's scopes as small labels on its store page, under the App name.

![App name with its target and scope labels on the store page](/img/apps/store-app-details.png)

The first label after **Featured** says whether the App is a **Company** App (it belongs to the whole workspace) or a **Member** App (it belongs to one person). See [Plans and permissions](/docs/apps/plans-and-permissions).

A scope with **· Company** or **· Member** after it, such as **Schedule Provider · Company**, is a role the App can take over. Hacado asks you whether to use the App for that role right after you add it, and you can change your mind later under **Apps → Default apps** or in the matching settings screen.

![The prompt shown after adding an App that can take over a role](/img/apps/install-targets-dialog.png)

### Scopes that take over a role

| Scope label                    | What the App can do                                                                | Where you choose it                                   |
| ------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Schedule Provider** · Company | Supply the working hours Hacado uses to decide when people can book.               | **Settings → Appointments → Main**, under **Schedule provider app**. |
| **Availability Provider** · Company | Adjust which start times are offered to customers, without changing your hours. | **Settings → Appointments → Main**, under **Availability provider app**. |
| **Email** · Company            | Send the emails Hacado sends for you.                                              | **Apps → Default apps → Email sender**.               |
| **Text Message** · Company     | Send text messages to customers.                                                     | **Apps → Default apps → Text message sender**.        |
| **Text Message Responder** · Company | Answer text messages that customers send back.                                 | **Apps → Default apps → Text message responder**.     |
| **Payments** · Company         | Take card payments.                                                                | **Apps → Default apps → Payment processor**.          |
| **Payment Links** · Company    | Create payment links.                                                              | Used when you send a payment link.                    |
| **Calendar Source** · Member   | Let Hacado read busy times from a calendar so those times are not offered.         | Each person's own Apps.                               |
| **Meeting URL Provider** · Member | Add an online meeting link to online appointments.                              | Each person's own Apps.                               |

### Scopes that add something to the admin

| Scope label                        | What it adds                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Dashboard Tab**                  | A tab on the **Dashboard** (for example the Waitlist tab).                                                |
| **Customer Tab**                   | A tab on a customer's page.                                                                               |
| **Quick Link Provider**            | A shortcut under the Dashboard tabs.                                                                      |
| **Dashboard Notifier**             | A count or badge, such as the number of new entries.                                                      |
| **Needs Attention Provider**       | An item in **Needs attention** on the Dashboard when the App needs something from you.                    |
| **Command Search Provider**        | Results from the App when you use the top-bar **Search**.                                                 |
| **Communication Templates Provider** | Its own message templates under **Communications → Templates**.                                         |
| **Demo Arguments Provider**        | Sample values, so template previews show realistic data.                                                  |
| **AI Tools Provider**              | Tools that let Avo read or change the App's data when you ask. See [Avo](/docs/avo).                      |
| **AI Agent Provider**              | Avo agents for the App, such as writing a post for you.                                                   |

### Scopes that add something to your website

| Scope label                    | What it adds                                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **UI Components**              | Blocks for the page builder. See [Blocks from Apps](/docs/website/blocks/blocks-from-apps).               |
| **Public Page Provider**       | A page of its own on your public website.                                                                 |
| **Sitemap Items Provider**     | Its pages in your website's sitemap, so search engines find them.                                         |
| **Page SEO Arguments Provider** | Placeholders for the title and description of its pages.                                                 |
| **Page Metadata Provider**     | Extra information in the head of your pages, such as search and AI discovery data.                        |
| **LLMs Full Text Provider**    | Content for the plain-text summary of your site that AI tools read.                                       |
| **Script Provider**            | Scripts that run on your public pages.                                                                    |
| **Public Event Context Provider** | Extra details from a visitor's request that travel with events, such as the page they came from.       |

### Scopes that work in the background

| Scope label                                | What it does                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| **Event Subscriber**                       | Reacts when something happens in your workspace. See [Events](#events) below.                   |
| **Scheduled**                              | Runs on a timer, for example to send a reminder before an appointment.                          |
| **Customer Appointment Text Message**      | Sends appointment texts to customers.                                                             |
| **Calendar Store**                         | Writes appointments into a calendar.                                                            |

## Events

An event is a short note Hacado records when something happens, such as **appointment.created**. An App with the **Event Subscriber** scope listens for events that match its patterns and reacts to them.

You can see the patterns an App listens for on its store page. Click **Subscribed events**.

![The patterns an App listens for](/img/apps/subscribed-events-dialog.png)

A pattern can end in `.*`, which matches every event that starts with that word. `appointment.*` matches all appointment events. A single `*` matches every event.

The same events appear, in plain words, in your [Activity](/docs/activity) feed.

### Events Apps listen for

| Event                            | Happens when                                                      |
| -------------------------------- | ----------------------------------------------------------------- |
| `appointment.created`            | A booking is made, by a customer or by you.                         |
| `appointment.statusChanged`      | An appointment is confirmed, declined, canceled, or closed.      |
| `appointment.rescheduled`        | An appointment moves to another time, with its full details.      |
| `appointment.slotRescheduled`    | An appointment's time slot changes.                               |
| `waitlist.entry.created`         | A customer joins the waitlist.                                      |
| `waitlist.entry.dismissed`       | A waitlist entry is dismissed.                                    |
| `customerPackage.issued`         | A customer buys a package, or you sell one to them.               |
| `customerPackage.redeemed`       | A package credit is used.                                         |
| `customerPackage.restored`       | A used package credit is given back.                              |
| `customerPackage.adjusted`       | A package balance is changed by hand.                             |
| `customerPackage.exhausted`      | A package runs out of credits.                                    |
| `customerPackage.expired`        | A package passes its expiry date.                                 |
| `customerPackage.canceled`      | A package is canceled.                                           |
| `giftCard.created`               | A gift card is issued.                                            |
| `giftCard.updated`               | A gift card is edited.                                            |
| `giftCard.statusChanged`         | A gift card is switched between Active and Inactive.              |
| `giftCard.deleted`               | A gift card is deleted.                                           |
| `gift-card-studio.purchase.created` | Someone buys a gift card from your website.                    |
| `form.response.created`          | A form on your website is submitted.                              |
| `payment-intent.paid`            | A payment is completed.                                           |
| `schedule.changed`               | Your working hours change.                                        |
| `member.profileUpdated`          | A team member's profile changes.                                  |
| `organization.domainChanged`     | Your Hacado web address changes.                                  |
| `app.uninstalled`                | An App is removed.                                                |

### Good to know

- The wildcard patterns may match more events than the table lists, because new events are added over time. An App only acts on the ones it understands.
- Listening for an event does not mean the App changes anything. For example, **Webhooks** listens to everything so it can pass events to your own server.
- If an App stops reacting, check that it is still connected under **Apps → Installed apps**. See [Apps troubleshooting](/docs/apps/troubleshooting).
