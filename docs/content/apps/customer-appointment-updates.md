---
description: Email or text your customers when a booking is requested, confirmed, declined, canceled, missed, or moved, with built-in messages you can replace.
---

# Customer Appointment Updates

**Customer Appointment Updates** tells your customers what is happening with their booking, as it happens. When a booking is requested, confirmed, declined, canceled, marked as a no-show, or moved to another time, the customer gets an email, a text message, or both.

You choose which of these six updates to send and by which channel. Hacado already has wording for every one of them, so you can turn an update on and stop there. Replace the wording only when you want your own.

This App sends a message the moment something changes. To send a message on a timer, for example the day before a visit, use [Appointment Reminders](/docs/apps/appointment-reminders). To tell yourself or your team about a booking, use [My appointment notifications](/docs/apps/my-appointment-notifications).

## At a glance

| Question                 | Answer                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free. Custom text messages need Solo. See [Plans](#plans-and-limits).                                                                                                           |
| Belongs to               | Company. One connection serves the whole workspace.                                                                                                                               |
| Who can add or remove it | Owner and Admin                                                                                                                                                                   |
| Who can change settings  | Owner and Admin                                                                                                                                                                   |
| Copies                   | One for the whole workspace                                                                                                                                                       |
| Outside account needed   | No. Emails and texts go out through the senders you picked under [Default apps](/docs/apps/overview).                                                                           |
| Scopes                   | [Event Subscriber](/docs/apps/scopes-and-events), [Customer Appointment Text Message](/docs/apps/scopes-and-events), [Communication Templates Provider](/docs/apps/scopes-and-events) |
| Subscribed events        | `appointment.*`, which is every appointment event                                                                                                                                 |
| Blocks for the website   | None                                                                                                                                                                              |

## What it sends

| Update                       | Sent when                                                                                                     | Built-in subject                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Appointment is pending**   | A customer requests an appointment and it is waiting for you to confirm it.                                   | Your appointment request has been received |
| **Appointment is confirmed** | A booking is confirmed straight away, or you confirm a pending one later.                                     | Appointment confirmed                     |
| **Appointment is declined**  | You decline a request.                                                                                        | Appointment declined                      |
| **Appointment is canceled**  | The customer cancels, or you record the appointment as canceled by the customer.                              | Appointment canceled                      |
| **Customer does not show**   | You mark the customer as a no-show.                                                                           | Appointment marked as no-show             |
| **Appointment is rescheduled** | The time changes, unless that change is set not to notify the customer.                                     | Appointment rescheduled                   |

Each update is off until you turn it on. A text message uses short built-in wording, for example "Northline Studio: Hi John Smith, your Demo service is confirmed for Wed, Nov 20, 9:00 AM."

An email also carries the service, the person, the add-ons, the time, the price, and a **Manage my appointment** button (the manage link). That link opens [My Cabinet](/docs/apps/my-cabinet) when the App is installed. Otherwise it opens a page that includes a [modify-appointment block](/docs/website/blocks/modify-appointment-form-simple). An online meeting link is included when the appointment has one. Times are written in the appointment's time zone, and the language follows the language you chose under [Brand](/docs/settings/brand).

## Adding the App

1. Open **Apps**, then **Store**.
2. Click **Details** on **Customer Appointment Updates**, then click **Add app**.

   ![Customer Appointment Updates on its store page with its labels](/img/apps/customer-appointment-updates-store.png)

3. Hacado connects it straight away. There is no form and no prompt about targets, because the App does not take over any role.
4. Hacado opens the settings page. Turn on the updates you want, choose email, text, or both for each one, and click **Save**.

The App appears under **Apps → Installed apps** with the status **Connected**.

![Customer Appointment Updates on Installed apps](/img/apps/customer-appointment-updates-installed-card.png)

It also adds **Customer Appointment Updates** under **Communications** in the sidebar, next to **Templates** and **Logs**.

![Customer Appointment Updates in the Communications menu](/img/apps/customer-appointment-updates-sidebar.png)

If something goes wrong, see [Troubleshooting](#troubleshooting).

### Good to know

- Adding the App does not send anything yet. Every update starts switched off.
- Only an Owner or Admin can add or remove it. Coordinators and Staff cannot. See [Plans and permissions](/docs/apps/plans-and-permissions).
- Emails go out through your email sender. Texts go out through your text message sender. Both are set under **Apps → Default apps**. **Use default email sender** and **Use default text message sender** use Hacado's own.
- Texts also need text messaging switched on under [Text messaging](/docs/settings/text-messaging), and the customer's consent. When any update has **Text message** on, the booking form asks the customer to agree to texts under their phone number.
- Appointment Reminders and Customer Appointment Updates are separate Apps with separate switches. Think about both so one booking does not flood a customer.

## Plans and limits

- The App is free on every plan.
- **Custom text template** is only shown when your plan and your text messaging setup allow custom texts. That means Solo or higher, and for a business in the United States or Canada, a verified number or your own texting App. On Free the built-in wording is always used. See [Text messaging](/docs/settings/text-messaging).
- When you use Hacado's own texting, the text ends with a short line such as "Sent via Hacado" and how to stop messages.

## Changing settings

Open **Communications → Customer Appointment Updates**. You can also open **Apps → Installed apps** and click **Update app** on the card, which opens the same page.

![Customer Appointment Updates settings with every update switched off](/img/apps/customer-appointment-updates-settings-empty.png)

Each update is a card. Turn its switch on to open it.

![The Appointment is confirmed card with email and text turned on](/img/apps/customer-appointment-updates-confirmed-card.png)

| Setting                      | What it does                                                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Update switch                | Turns the whole update on or off. When it is off, nothing is sent for that change.                                                                                       |
| **Email**                    | Sends the customer an email.                                                                                                                                             |
| **Custom email template**    | Optional. Pick one of your own email templates to use instead of the built-in email. Leave it empty to keep the built-in wording. **Preview email** shows the result.   |
| **Text message**             | Sends the customer a text message.                                                                                                                                       |
| **Custom text template**     | Optional, and only shown when your plan allows custom texts. Pick one of your own text templates to use instead of the built-in message. The built-in text is previewed below it. |

Pick at least one of **Email** and **Text message** for every update you switch on. Hacado will not save an update that has neither.

![The red message when an update has no way to send](/img/apps/customer-appointment-updates-channel-required.png)

The preview is only an example, with a made-up customer and service. Your own templates are made under **Communications → Templates**. See [Templates](/docs/communications/templates).

Two more cards sit at the bottom.

![Package email and calendar event options](/img/apps/customer-appointment-updates-package-and-calendar.png)

| Setting                                                    | What it does                                                                                                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Send a different email for pending package appointments**   | For an appointment that a package pays for, sends this email instead of the pending email. You must pick an **Email template**.                |
| **Send a different email for confirmed package appointments** | Same, for the confirmed email.                                                                                                                  |
| **Include a calendar event**                               | Attaches a calendar event to emails, so customers can save the appointment in their own calendar. You must pick a **Calendar event template**. Text messages do not get it. |

The package emails only replace the **pending** and **confirmed** emails, and only for an appointment covered by a package. Other updates keep their usual email.

Click **Save** when you are done. **Discard** drops what you changed since the last save. The card on **Installed apps** shows **Connected, Successfully set up** after a save.

## Your own wording

**Use this when:** You want an update to sound like you, or you want the text to include a link.

**You need:** The App installed, so its starters appear in the template list.

1. Open **Communications → Templates**.
2. Click **Add new template**.
3. Set **Type** to **Email** or **Text message**.
4. Open **Template** and pick a starter. See [Create a template](/docs/communications/templates/creating-a-template).

![Email starters, including the appointment emails](/img/communications/templates-add-email.png)

| Starter | Use it for |
| --- | --- |
| **New appointment email** | **Appointment is pending** |
| **Confirmed appointment email** | **Appointment is confirmed** |
| **Declined appointment email** | **Appointment is declined** |
| **Canceled appointment email** | **Appointment is canceled** |
| **No-show appointment email** | **Appointment is a no-show** |
| **Rescheduled appointment email** | **Appointment is rescheduled** |
| **New appointment request text message** | The pending text |
| **Confirmed appointment text message** | The confirmed text |
| **Declined appointment text message** | The declined text |
| **Canceled appointment text message** | The canceled text |
| **No-show appointment text message** | The no-show text |
| **Rescheduled appointment text message** | The rescheduled text |

5. Name the template and edit the wording. Click **Save**.
6. Return to **Customer Appointment Updates** and choose that template in the matching **Custom** field.

Leave the field empty to go back to the built-in message.

These are the values you can use. A date has more pieces than the ones below. See [Using template expressions](/docs/how-to-guides/templates/template-expressions).

| Value | What it becomes |
| --- | --- |
| `fields.name` | The name entered on the booking |
| `customer.name` | The name on the customer record |
| `customerName` | The name in a text. Empty when the booking has no name, so the greeting can be left out |
| `service.name` | The service |
| `member.name` | The team member |
| `member.jobTitle` | Their job title. The parentheses in the starter are left out when there is no title |
| `dateTime.full` | The date, time, and time zone |
| `dateTime.date` | The date |
| `dateTime.time` | The time |
| `dateTime.sms` | The short date and time, for a text |
| `dateTime.isTomorrow` | True when the appointment is tomorrow |
| `oldDateTime.full` | The previous time. Only on a reschedule, and only when there was one |
| `duration.hours` | Hours in the visit |
| `duration.minutes` | Minutes in the visit |
| `totalPriceFormatted` | The price, with your currency |
| `config.name` | Your business name |
| `config.phone` | Your business phone |
| `manageLink` | The page where the customer manages the appointment, when that page exists. On a text, this is set only for a number in the United States or Canada |
| `packageUsage.name` | The package name, when a package covers the visit |
| `packageUsage.credits` | The credits that visit uses |
| `packageUsage.isPackageAppointment` | True when a package covers the visit |

## Usage

### Confirm every booking

**Use this when:** Customers want proof the time is theirs.

1. Turn on **Appointment is confirmed**.
2. Turn on **Email**, and **Text message** if you use texts.
3. Click **Save**.

Hacado now sends this when a booking is confirmed straight away, and also when you confirm a pending one later.

### Tell customers you received a request

**Use this when:** You confirm requests by hand, and customers wonder whether their request went through.

Turn on **Appointment is pending**. Pair it with **Appointment is confirmed** and **Appointment is declined**, so the customer hears back either way.

### Let customers save the appointment in their calendar

**Use this when:** You want fewer missed visits.

1. Turn on **Include a calendar event**.
2. Pick a **Calendar event template**.
3. Click **Save**.

The calendar event is attached to emails. It is not part of text messages.

### Use different wording for package visits

**Use this when:** A package pays for the visit, and the customer should see something else, for example how many visits are left.

1. Turn on **Send a different email for pending package appointments** or **...confirmed package appointments**.
2. Pick the template.
3. Click **Save**.

### Stay silent for one change

**Use this when:** You fix a booking in the background and do not want the customer told.

Turn on **Do not notify customer** on that action. It is on the screen where you decline, cancel, mark a no-show, reschedule, or edit. See [Statuses and notifications](/docs/appointments/statuses-and-notifications).

### Check what was sent

Open **Communications → Logs**. Each message from this App shows a **Handler** such as **Customer Appointment Updates - Confirmed**. The first message of a new booking says **Customer Appointment Updates - New Request**. See [Communication logs](/docs/communications/logs).

## Troubleshooting

### Nothing is sent

**What you might see:** A booking changes, and the customer receives nothing.

**Try this:**

- Open the settings page and check that the switch for that update is on, and that **Email** or **Text message** is on inside it. Click **Save**.
- Check the **Do not notify customer** switch was not on for that change.
- Check the booking has an email address, or a phone number for texts.
- Open **Communications → Logs** and look for the message. If it is there, read its status and reason. See [Communication logs](/docs/communications/logs).
- Make sure the App is under **Installed apps** and shows **Connected**.

### Choose at least one way to send, email or text message

**What you might see:** A red message on an update, and **Save** will not work.

**Try this:** Turn on **Email**, **Text message**, or both inside that update. Or switch the update off.

### Select an email template, or Select a calendar event template

**What you might see:** A red asterisk and a message under **Email template** or **Calendar event template**.

**Try this:** The package emails and the calendar event need a template, and there is no built-in one. Pick one, or switch the option off.

### The card says Error sending customer appointment update

**What you might see:** **Installed apps** shows a red status such as **Error sending customer appointment update for status change**. The same words exist for a new appointment and a rescheduled one.

**Try this:**

- Open **Communications → Logs** and find the failed message. Its reason says what went wrong.
- Check your email sender and your text message sender under **Apps → Default apps**. Test them with another message.
- Check the template you picked still exists. If it was deleted, pick another or clear the field.
- Save the settings again. The card shows **Connected** after a successful save.

### Texts are not delivered

**What you might see:** Emails arrive, but no text does.

**Try this:**

- Turn on text messaging under [Text messaging](/docs/settings/text-messaging), and check you have credits.
- Check the customer agreed to texts, and has not opted out.
- Check the booking has a valid phone number.
- Look at the **Reason** in **Communications → Logs**. It will say, for example, **Text credits are used up** or **Customer has not agreed to texts**.
- If you use your own texting App, check that it is the default under **Apps → Default apps**.

### My own text template is ignored

**What you might see:** You picked a custom text template, but the customer got the built-in text. Or **Custom text template** is not shown.

**Try this:** Custom texts need Solo or higher, and for a business in the United States or Canada, a verified number or your own texting App. Without them, Hacado always uses the built-in wording. See [Text messaging](/docs/settings/text-messaging).

### A customer was not texted a second time

**What you might see:** You moved the same appointment twice, and the customer got only one text.

**Try this:** Hacado sends one text of each kind for one appointment, so a repeated change of the same kind is not texted again. Emails are sent for every change. If the customer needs to know, send a message from their [customer page](/docs/customers/working-with-a-customer).

### The customer was not told about a reschedule

**What you might see:** You moved an appointment, but no message went out.

**Try this:**

- Check **Appointment is rescheduled** is on.
- Check **Do not notify customer** was off when you moved it.
- Open **Communications → Logs** and look for a message with the handler **Customer Appointment Updates - Rescheduled**.

### The wrong language

**What you might see:** Messages are in the wrong language.

**Try this:** The built-in messages use the language set under [Brand](/docs/settings/brand). Custom templates are used as you wrote them.

### The App is missing from the Store, or I cannot add it

**What you might see:** The App is not in the Store, or **Add app** is missing.

**Try this:** Only an Owner or Admin can add Company Apps. See [Plans and permissions](/docs/apps/plans-and-permissions). If it is already installed, the Store shows it as installed.

## Removing the App

1. Open **Apps**, then **Installed apps**. The **Company** tab is already open.
2. Find **Customer Appointment Updates** and click **Disconnect app**.
3. Click **Disconnect**.

![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

### What changes afterward

- Customers stop receiving these updates from the moment you disconnect.
- **Customer Appointment Updates** disappears from the Communications menu.
- Messages already sent stay in **Communications → Logs**.
- Your choices on the settings page may be lost. If you add the App again, set every switch again, and do not count on the old ones being kept.
- Your own email and text templates stay under **Communications → Templates**.
- Appointment Reminders and other Apps are not touched. Customers still receive what they send.

## Related

- [Appointment Reminders](/docs/apps/appointment-reminders)
- [My appointment notifications](/docs/apps/my-appointment-notifications)
- [Statuses and notifications](/docs/appointments/statuses-and-notifications)
- [Templates](/docs/communications/templates)
- [Communication logs](/docs/communications/logs)
- [Text messaging](/docs/settings/text-messaging)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
