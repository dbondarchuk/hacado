---
description: Send a reminder before each visit, or a follow-up after it, by email or text, on a timer you set.
---

# Appointment Reminders

**Appointment Reminders** sends a message to your customer at a time you choose, relative to their visit. Use it for a reminder the day before, a text two hours ahead, or a thank-you a day after. You write each reminder once as a rule, and Hacado applies it to every confirmed appointment that matches.

This App only sends on a timer. For a message that goes out the moment a booking is requested, confirmed, declined, canceled, or moved, use [Customer Appointment Updates](/docs/apps/customer-appointment-updates).

## At a glance

| Question                 | Answer                                                                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free                                                                                                                                                                                    |
| Belongs to               | Company. One connection serves the whole workspace.                                                                                                                                     |
| Who can add or remove it | Owner and Admin                                                                                                                                                                         |
| Copies                   | One for the whole workspace. It can hold as many reminders as you need.                                                                                                                 |
| Outside account needed   | No. Emails and texts go out through the senders you picked under [Default apps](/docs/apps/overview).                                                                                  |
| Scopes                   | [Scheduled](/docs/apps/scopes-and-events), [Event Subscriber](/docs/apps/scopes-and-events), [Communication Templates Provider](/docs/apps/scopes-and-events), [Customer Appointment Text Message](/docs/apps/scopes-and-events), [AI Tools Provider](/docs/apps/scopes-and-events) |
| Subscribed events        | `appointment.*`, which is every appointment event                                                                                                                                       |
| Blocks for the website   | None                                                                                                                                                                                    |

## How a reminder is timed

Each reminder is one rule with a type. It sets when the message is sent, relative to the appointment.

| Type                              | Sends                                                               | Example                                  |
| --------------------------------- | ------------------------------------------------------------------- | ---------------------------------------- |
| **Time before appointment start** | A set amount of weeks, days, hours, and minutes before the start.  | 1 day before                             |
| **At time before appointment start** | On a set day, at a set clock time, before the appointment.       | 9:00 AM, 1 day before                    |
| **Time after appointment end**    | A set amount of weeks, days, hours, and minutes after it.           | 1 day after                              |
| **At time after appointment end** | On a set day, at a set clock time, after the appointment.           | 9:00 AM, 1 day after                     |

Hacado works out the send time for each appointment as it is booked and as it changes. Two rules that apply to every type:

- **Only confirmed appointments get reminders.** A pending, declined, or canceled appointment is skipped. An appointment that you confirm later gets its reminders then.
- **Past times are skipped.** If the send time has already passed when the appointment is booked or moved, that reminder is not sent.

The "after" types count from the end of the appointment. Hacado works out that end from the booked start and length, not from when the visit actually finished. Hacado uses the appointment's time zone for all of them.

## Adding the App

1. Open **Apps**, then **Store**.
2. Click **Details** on **Appointment Reminders**, then click **Add app**.

   ![Appointment Reminders on its store page with its labels](/img/apps/appointment-reminders-store.png)

3. Hacado connects it straight away. There is no form and no prompt about targets.
4. Hacado opens the **Appointment Reminders** list under **Communications**. It is empty until you add a reminder.

   ![The empty Appointment Reminders list](/img/apps/appointment-reminders-empty.png)

5. Click **Add** and create your first reminder. See [Changing settings](#changing-settings).

The App is now listed under **Apps → Installed apps**, and **Appointment Reminders** appears in the **Communications** menu.

![Appointment Reminders in the Communications menu](/img/apps/appointment-reminders-sidebar.png)

### Good to know

- Email reminders need your email sender set under **Apps → Default apps**. Without one, the reminder cannot go out, and the App shows **Email sender default app is not configured**. See [Default apps](/docs/apps/overview).
- Text reminders need text messaging turned on. See [Text messaging](/docs/settings/text-messaging). A customer who has not agreed to texts does not get them.
- Customer Appointment Updates and Appointment Reminders are separate. Turning one on does not turn the other on, and both can message the same customer. Think about both so one booking does not flood a customer.
- A reminder counts once per appointment. If a customer books two visits, each visit gets its own copy.

## Changing settings

Open **Communications → Appointment Reminders**.

![The Appointment Reminders list with one rule](/img/apps/appointment-reminders-list.png)

The list has a search box and two filters, **Channel** (**Email** and **Text message**) and **Type**. Each row shows the name, type, channel, and when it was last changed. Use the **…** menu on a row for **Edit**, **Clone**, and **Delete**. Tick rows to delete several at once.

### The form

Click **Add** to create a reminder, or **Edit** on an existing one. Every form has these parts.

![The new reminder form with Time before appointment start selected](/img/apps/appointment-reminders-new-form.png)

| Field                                 | What it does                                                                                                                                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Name**                              | An internal name, for example "Reminder 1 day before". It is not sent to customers. It must be at least 2 characters and unique among your reminders.                                                    |
| **Type**                              | Chooses one of the four timings above.                                                                                                                                                                     |
| **Weeks, Days, Hours, Minutes**       | For the two **Time** types. Enter how far before or after the appointment to send. Hours can go up to 120 and minutes up to 600. Weeks can go up to 10, and days up to 31.                                 |
| **Time**                              | For the two **At time** types. The clock time the message goes out. The default is 9:00 AM.                                                                                                              |
| **Preview sentence**                  | Under the timing, a line that says when the message will go out if an appointment starts now, or ends now for the "after" types. Use it to check the offset before you save.                    |
| **Specific number of appointments**   | Optional. Turn it on to send only when the customer has a certain number of confirmed appointments. See below.                                                                                              |
| **Email**                             | Sends the reminder by email. You can leave **Custom email template** empty to use the built-in message, or choose one of your own. **Preview email** shows the result.                                     |
| **Text message**                      | Sends the reminder by text. **Custom text template** is optional, and only shown when your plan and texting setup allow custom texts. Otherwise the built-in wording is used.                             |

![The follow-up form with a Time and the Specific number of appointments switch](/img/apps/appointment-reminders-follow-up-form.png)

**At time** types ask for a **Time** in place of minutes and hours, and **Days** must be at least 1.

#### Specific number of appointments

Turn on the switch to choose a comparison and a number.

![Specific number of appointments with Equal to and a count](/img/apps/appointment-reminders-appointment-count.png)

| Choice                       | Sends when the customer's confirmed appointments are                |
| ---------------------------- | ------------------------------------------------------------------- |
| **Equal to**                 | exactly that number. For example, the 1st, only.                    |
| **Less than**                | fewer than that number.                                             |
| **Less than or equal to**    | that number or fewer.                                               |
| **Greater than**             | more than that number.                                              |
| **Greater than or equal to** | that number or more.                                                |

The count is the customer's **confirmed** appointments, so a pending or canceled visit does not count. **Equal to** 1 is the first confirmed visit. That is the audience for a first-visit intake. See [Forms](/docs/apps/forms#a-first-visit-intake).

#### Choosing channels

![How to send with email and text message turned on](/img/apps/appointment-reminders-how-to-send.png)

Turn on **Email**, **Text message**, or both. A reminder with neither switch on cannot be saved, and the form shows **At least one channel is required**.

![The red message when neither channel is on](/img/apps/appointment-reminders-channel-required.png)

Click **Save**. The rule appears in the list.

**Ask Avo** on this form can draft the reminder. The quick actions are **Generate reminder**, **Remind before**, **Follow up after**, and **Limit audience**. **Apply** writes the result into the form. It is not saved until you click **Save**. From the Avo panel elsewhere, you can ask Avo to create, update, or delete a reminder. Those changes are saved when you apply them, as long as this reminder form is not open.

### Example rules

| Name                       | Type                              | Timing                | Channel       |
| -------------------------- | --------------------------------- | --------------------- | ------------- |
| Reminder 1 day before      | Time before appointment start     | 1 day before          | Email and text |
| Reminder 2 hours before    | Time before appointment start     | 2 hours before        | Text          |
| Thank you 1 day after      | At time after appointment end     | 9:00 AM, 1 day after  | Email         |

## Your own wording

**Use this when:** The built-in reminder says "upcoming", and a follow-up after the visit should say something else. Or you want the text to include a link.

**You need:** The App installed, so its starters appear in the template list.

1. Open **Communications → Templates**.
2. Click **Add new template**.
3. Set **Type** to **Email** or **Text message**.
4. Open **Template** and pick a starter. See [Create a template](/docs/communications/templates/creating-a-template).

The same two starters are used for a reminder before the visit and a follow-up after it.

| Starter | Use it for |
| --- | --- |
| **Reminder appointment email** | **Custom email template** on a reminder |
| **Reminder appointment text message** | **Custom text template** on a reminder |

5. Name the template and edit the wording. Click **Save**.
6. Edit the reminder and choose that template. Leave the field empty to keep the built-in message.

These are the values you can use. Dates and prices have more pieces in [Using template expressions](/docs/how-to-guides/templates/template-expressions).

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
| `dateTime.isTomorrow` | True when the appointment is tomorrow. The built-in text says "tomorrow" only then |
| `duration.hours` | Hours in the visit |
| `duration.minutes` | Minutes in the visit |
| `config.name` | Your business name |
| `config.phone` | Your business phone |
| `manageLink` | The page where the customer manages the appointment, when that page exists. On a text, this is set only for a number in the United States or Canada |

## Usage

### Cut missed visits with a day-before reminder

**Use this when:** People forget midday or evening appointments.

1. Click **Add**.
2. Name it, for example "Reminder 1 day before".
3. Keep **Time before appointment start**, and set **Days** to 1.
4. Turn on **Text message** if you text your customers, and **Email** if you mail them.
5. Click **Save**.

### Send a thank-you after the visit

**Use this when:** You want a short note or a review link later.

1. Click **Add**, and choose **At time after appointment end**.
2. Set **Time**, for example 9:00 AM, and **Days** to 1.
3. Pick an email template, or keep the built-in message.
4. Click **Save**.

### Remind only first-time customers

**Use this when:** A new customer needs directions or a welcome, but a regular does not.

1. Click **Add** and set the timing.
2. Turn on **Specific number of appointments**.
3. Choose **Equal to** and **1**.
4. Click **Save**.

### Clone a rule

**Use this when:** You want the same reminder with a different time.

Open the **…** menu on the rule and click **Clone**. Change the name and timing, then save. The copy is a new rule. The original is not changed.

### Check what was sent

Open **Communications → Logs**. Each reminder shows as **Reminder - {name}**, and each follow-up as **Follow-up - {name}**. See [Communication logs](/docs/communications/logs).

## Troubleshooting

### The reminder never arrived

**What you might see:** A customer booked, but no reminder reached them.

**Try this:**

- Open the appointment and check it is **Confirmed**. Only confirmed appointments get reminders. A pending one gets them once you confirm it.
- Check the send time is still in the future. A reminder whose time has already passed is skipped.
- Check the customer has an email address, or a phone number for texts, on the booking.
- For texts, check the customer agreed to texts, and that text messaging is on. See [Text messaging](/docs/settings/text-messaging).
- Open **Communications → Logs** and search for the reminder's name. If it is there, read its status and reason. See [Communication logs](/docs/communications/logs).

### The reminder went out at the wrong time

**What you might see:** The message arrived an hour or a day off.

**Try this:**

- Check the appointment's time. If it was moved, Hacado re-plans its reminders for the new time, so give it a moment, then check **Logs**.
- Remember that "after" types count from the appointment's end, and that clock times are read in the appointment's time zone.
- Check the rule's **Days**, **Hours**, and **Minutes**. Each one adds to the total.

### A follow-up went out at a different time than the visit

**What you might see:** A follow-up arrived earlier or later than you expected, based on when the visit really finished.

**Try this:** Hacado counts from the booked end, which is the start plus the booked length. It does not use the time the visit actually finished. If the appointment's duration was changed, the follow-up moves with it. Open the appointment to check its start and length.

### Save says **Please fix** and will not save

**What you might see:** A red message after you click **Save**, and a red mark on a field.

**Try this:** Read the list of errors. Common ones are:

- **Name**: at least 2 characters, and unique. Another reminder already uses that name.
- **At least one channel**: turn on **Email**, **Text message**, or both.
- **Specific number of appointments**: choose a comparison and enter a number of 1 or more.
- **Days** for an "At time" rule: at least 1, since the clock time needs a day to fall on.

### The reminder card says the email sender is not configured

**What you might see:** The App shows **Email sender default app is not configured**.

**Try this:** Open **Apps → Default apps**, and choose an **Email sender**. See [Default apps](/docs/apps/overview).

### Text messages are not offered, or I cannot choose a custom text

**What you might see:** The **Text message** switch is unavailable, with a button to turn on text messaging. Or **Custom text template** is not shown.

**Try this:** Turn on text messaging under [Text messaging](/docs/settings/text-messaging). Custom texts need Solo or higher, and a verified business or your own texting App. Without them, the built-in wording is used.

### I cannot add the App, or I cannot see Appointment Reminders

**What you might see:** **Add app** is missing, or **Appointment Reminders** is not under **Communications**.

**Try this:** Only an Owner or Admin can add Company Apps. See [Plans and permissions](/docs/apps/plans-and-permissions).

## Removing the App

1. Open **Apps**, then **Installed apps**, and open the **Company** tab.
2. Find **Appointment Reminders** and click **Disconnect app**.
3. Click **Disconnect**.

![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

### What changes afterward

- Every reminder rule is deleted. This cannot be undone. Use **Clone** or copy the names and timings somewhere first if you want them back.
- Messages already scheduled for those rules are skipped, because their rule no longer exists.
- **Appointment Reminders** disappears from the **Communications** menu.
- Messages already sent stay in **Communications → Logs**.
- Customers still get [Customer Appointment Updates](/docs/apps/customer-appointment-updates) messages, if that App is still connected.

### Outside Hacado

Nothing outside Hacado changes. Customers who already received a reminder keep it.

## Related

- [Customer Appointment Updates](/docs/apps/customer-appointment-updates)
- [Templates](/docs/communications/templates)
- [Communication logs](/docs/communications/logs)
- [Text messaging](/docs/settings/text-messaging)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
