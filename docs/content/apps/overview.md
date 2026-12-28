---
description: What Apps are, where to add, change, and remove them, and how every App guide is organized.
---

# Apps

**Apps** add features to your Hacado workspace. Some connect a tool you already use, such as a calendar, a video meeting service, or a payment processor. Others work entirely inside Hacado: they send reminders, add blocks to your website builder, open a waitlist, or keep your working hours.

Each App has a guide in this section. This page shows where Apps live and what every guide covers.

## Where Apps live

Open **Apps** in the admin sidebar. It has three pages.

![The Apps group in the sidebar with Installed apps, Store, and Default apps](/img/apps/apps-sidebar.png)

| Page               | What it is for                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------ |
| **Installed apps** | The Apps you already added. Change an App's settings or remove it here.                    |
| **Store**          | Every App you can add. Open one to read what it does and to add it.                        |
| **Default apps**   | Which App wins when more than one could do the same job, such as sending text messages.    |

### Installed apps

**Installed apps** shows one card for each connected App. The **Company** tab holds Apps that belong to the whole workspace. The **Member** tab holds the ones that belong to you. Use the search box to find an App by name.

![Installed apps with Automatic Structured Data, Automatic AI Discovery, and Weekly schedule connected](/img/apps/installed-apps-desktop.png)

Every card shows the App's status and two buttons.

![An installed App card with Update app and Disconnect app](/img/apps/installed-app-card.png)

- **Update app** changes the App's settings. For an App with its own screen, such as **Weekly schedule**, it opens that screen. For other Apps, it opens a small window where you connect again or change the connection.
- **Disconnect app** removes the App.

The status line reads **Connected, Installed** when everything works. If it reads **Connection failed**, open the App again with **Update app**. See [Apps troubleshooting](/docs/apps/troubleshooting).

### Store

**Store** lists Apps in two rows. **Most Popular** shows featured Apps. **All apps** shows everything you can add, and you can filter it by category or search by name.

![The Store with Most Popular and All apps](/img/apps/store-desktop.png)

The Store only shows Apps your plan and role allow. See [Plans and permissions](/docs/apps/plans-and-permissions) if one is missing.

### Default apps

**Default apps** picks the App Hacado uses for each job when you have more than one that could do it.

![Default apps with Payment processor, Email sender, Text message sender, and Text message responder](/img/apps/default-apps-desktop.png)

| Setting                    | What it picks                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| **Payment processor**      | The App that takes payments. **Disable payments** turns online payments off.               |
| **Email sender**           | The App that sends your emails. **Use default email sender** uses Hacado's own sender.     |
| **Text message sender**    | The App that sends texts to customers. **Use default text message sender** uses Hacado's own.|
| **Text message responder** | The App that answers a text when the App that sent it does not, such as an auto reply. Optional. |

Click the **×** next to a setting to go back to the default.

Changing or clearing **Payment processor** may open **Confirm it's you** and ask for your **password** or a **verification code**. See [Confirm it's you](/docs/profile/confirm-its-you).

## Add an App

1. Open **Apps**, then **Store**.
2. Find the App and click **Details**.
3. Read what it does. The labels under its name show its scopes. See [Scopes and events](/docs/apps/scopes-and-events).

   ![An App's store page with its scope labels](/img/apps/store-app-details.png)

4. Click **Add app**.
5. Finish any steps the App asks for.

If the App can take over a job, Hacado asks **Use this app for these targets?** Tick the jobs you want and click **Apply selected**, or click **Not now** to decide later.

![The prompt that asks which jobs the new App should do](/img/apps/install-targets-dialog.png)

When the App has its own screen, Hacado opens it as soon as the App is added.

## Remove an App

1. Open **Apps**, then **Installed apps**.
2. Find the App's card and click **Disconnect app**.
3. Read the warning, then click **Disconnect**.

![The confirmation shown before an App is removed](/img/apps/disconnect-app-dialog.png)

Removing an App cannot be undone, and it may stop things that relied on it. Each App guide says exactly what changes. Only an Owner or Admin can remove a Company App.

Disconnecting a payment App (Stripe, Square, or PayPal) may ask you to confirm with your **password** or a **verification code**. See [Confirm it's you](/docs/profile/confirm-its-you).

## How each App guide is organized

Every guide follows the same order, so you can jump to what you need.

| Section                | What it tells you                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| **At a glance**        | The plan it needs, who can add it, how many copies are allowed, its scopes, and the events it listens for.|
| **Adding the App**     | Steps to add and set up the App.                                                                         |
| **Changing settings**  | Every setting, what it does, and where to find it.                                                       |
| **Usage**              | Everyday jobs, with what must be in place first.                                                         |
| **Blocks**             | For Apps that add blocks to the website builder: where each block goes and how to set it up.             |
| **Troubleshooting**    | Problems you may meet and what to try.                                                                   |
| **Removing the App**   | How to remove it and what changes afterward.                                                             |

## Apps by job

### Working hours and availability

- [Weekly schedule](/docs/apps/weekly-schedule) - holidays and one-off changes to your hours
- [Smart schedule](/docs/apps/smart-schedule) - offer start times that keep your day tidy
- [URL schedule provider](/docs/apps/url-schedule-provider) - take your hours from a web address
- [Busy events](/docs/apps/busy-events) - block time for personal events
- [URL busy events](/docs/apps/url-busy-events) - block time from a web address

### Calendars and meetings

- [Google Calendar](/docs/apps/google-calendar), [Outlook](/docs/apps/outlook), [CalDAV Calendar](/docs/apps/caldav), [ICS Feed](/docs/apps/ics-feed), [Calendar Writer](/docs/apps/calendar-writer), [Zoom](/docs/apps/zoom)

### Notifications and messages

- [Customer Appointment Updates](/docs/apps/customer-appointment-updates)
- [Appointment Reminders](/docs/apps/appointment-reminders)
- [My appointment notifications](/docs/apps/my-appointment-notifications)
- [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications)
- [Customer package email notification](/docs/apps/customer-package-email-notification)
- [Text message auto reply](/docs/apps/text-message-auto-reply) and [Text Message Forwarding](/docs/apps/text-message-forwarding)

### Website features

- [Blog](/docs/apps/blog), [Waitlist](/docs/apps/waitlist), [Forms](/docs/apps/forms), [Gift Card Studio](/docs/apps/gift-card-studio), [My Cabinet](/docs/apps/my-cabinet), [Instagram](/docs/apps/instagram) (beta, by request), [Google Business Profile](/docs/apps/google-business-profile) (beta)
- [Automatic Structured Data](/docs/apps/automatic-structured-data), [Automatic AI Discovery](/docs/apps/automatic-ai-discovery), [Custom Scripts](/docs/apps/custom-scripts)

### Payments, email, and text sending

- [Stripe](/docs/apps/stripe), [Square](/docs/apps/square), [PayPal](/docs/apps/paypal), [Payment Links](/docs/apps/payment-links)
- [SMTP](/docs/apps/smtp), [Resend](/docs/apps/resend), [Textbelt SMS](/docs/apps/text-belt)

### Automation and contacts

- [Webhooks](/docs/apps/webhooks), [CardDAV contacts](/docs/apps/carddav), [Google Analytics](/docs/apps/google-analytics)

## Related

- [Plans and permissions](/docs/apps/plans-and-permissions)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Apps troubleshooting](/docs/apps/troubleshooting)
- [Blocks from Apps](/docs/website/blocks/blocks-from-apps)
