---
description: Get an email or text when appointments are requested, confirmed, declined, canceled, marked as no-shows, or rescheduled, and confirm or decline a request by replying to the text.
---

# My Appointment Notifications

**My appointment notifications** sends you a message when an appointment changes. Choose which events you want to hear about, and whether each one arrives by email, by text message, or both. For a new request that needs confirmation, you can reply **Y** to confirm or **N** to decline without opening Hacado.

Use it when you want to know about bookings as they happen, even when you are away from the dashboard. For reminders that go to your customers, use [Appointment reminders](/docs/apps/appointment-reminders) instead.

## At a glance

| Question                 | Answer                                                                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free                                                                                                                                                                    |
| Belongs to               | Member                                                                                                                                                                  |
| Who can add or remove it | Any role. Each person adds their own copy.                                                                                                                              |
| Copies                   | One per person                                                                                                                                                          |
| Outside account needed   | No. Emails use your email sender, and texts use your text message sender, both set under **Default apps**.                                                             |
| Scopes                   | [Event Subscriber](/docs/apps/scopes-and-events)                                                                                                                        |
| Subscribed events        | Every appointment event (`appointment.*`), filtered by the events you turn on                                                                                           |
| Blocks for the website   | None                                                                                                                                                                    |

## Adding the App

1. Open **Apps**, then **Store**, and click **Details** on **My appointment notifications**.

   ![My appointment notifications on its store page, with the tags Member, Event Subscriber, and Subscribed events](/img/apps/my-appointment-notifications-store.png)

2. Click **Add app**. Hacado connects the App to your account and opens its settings page.
3. Turn on the events you want under **Events**, choose how each one is sent, then click **Save**.

### Good to know

- Each person on the team adds their own copy, and each copy follows its own settings.
- Text alerts are limited to roles that can install privileged apps. Staff accounts see only the email option.
- Turning on text messaging for your business is required before the text option works. If it is off, the option stays unavailable until you turn it on.

## Changing settings

Open **Communications**, then **My appointment notifications**. You can also open **Apps**, then **Installed apps**, and click **Update app**.

![Communications in the sidebar, with My appointment notifications under it](/img/apps/communications-menu-apps.png)

### Contact details

- **Send to email** is where the alerts go. Leave it empty to use your default email address.
- **Phone number** receives text alerts. Leave it empty to use the phone number on your profile.

![The Send to email and Phone number fields, and the Process other members' appointments switch](/img/apps/my-appointment-notifications-contacts.png)

### Other members' appointments

Turn on **Process other members' appointments** to also get alerts for appointments assigned to other team members. This is available only on plans with more than one team member, and only to roles that can see and update everyone's appointments. Leave it off to get alerts only for your own appointments.

![The Process other members' appointments switch, off](/img/apps/my-appointment-notifications-other-members.png)

### Events

Each event has its own card. Turn on the switch in the card to get alerts for that event. When it is on, two channels appear under **How to send**:

- **Email** sends the alert to your inbox. Appointment emails include a calendar attachment when one is available.
- **Text message** sends the alert by text.

Turn on either channel or both. Each event can use its own mix.

![The New appointment request card with the Email channel on](/img/apps/my-appointment-notifications-event-card.png)

![The New appointment request card with both Email and Text message on](/img/apps/my-appointment-notifications-channels.png)

These events are available:

| Event                  | Sent when                                                            |
| ---------------------- | -------------------------------------------------------------------- |
| New appointment request | A customer requests an appointment that still needs confirmation.    |
| Appointment confirmed   | An appointment is confirmed, including auto-confirmed bookings.      |
| Appointment declined    | You decline a booking request.                                       |
| Appointment canceled    | The appointment is canceled.                                         |
| Customer no-show        | You mark the customer as a no-show.                                  |
| Appointment rescheduled | The appointment time changes.                                        |

Click **Save** after you change anything. The bar at the bottom shows **Unsaved** until you do.

## Usage

### Confirm a request from a text

**Use this when:** A customer requests an appointment and you want to answer from your phone.

**You need:** The **New appointment request** event turned on with **Text message** selected, and text messaging working for your business.

1. Hacado texts you the request, with the words "Respond Y to confirm, N to decline".
2. Reply **Y** to confirm the appointment, or **N** to decline it.
3. Hacado texts back that the appointment is now confirmed or declined.

**Y** works only on a request that still needs confirmation. **N** works on any appointment that is not closed yet. If you reply with a word Hacado does not recognize, it texts back "Unknown option. Respond Y to confirm, N to decline".

### Get an email for every change

**Use this when:** You want a written record of changes, and you check your inbox more than your phone.

**You need:** Email turned on for the events you care about, and your email address in **Send to email** or on your profile.

1. Turn on the events you want.
2. Leave **Email** selected on each one.
3. Click **Save**.

Email alerts include a calendar attachment when one is available.

### Follow your team's bookings

**Use this when:** You are a coordinator or owner and want to see every booking that changes, not just your own.

**You need:** **Process other members' appointments** turned on, on a plan that allows more than one team member.

1. Turn on **Process other members' appointments**.
2. Click **Save**.

## Removing the App

1. Open **Apps**, then **Installed apps**. Choose the **Member** tab if the App is on your own account.

   ![My appointment notifications on the Member tab of Installed apps, with Update app and Disconnect app](/img/apps/my-appointment-notifications-installed-card.png)

2. Click **Disconnect app** on **My appointment notifications**.
3. Click **Disconnect** to confirm.

### What changes afterward

- Hacado stops sending you alerts for appointments.
- Your contact details and event choices on this page are removed with the App. Installing it again starts from the defaults.
- Customers and other team members are not affected.

## Troubleshooting

### I did not get an email

**What you might see:** The App card shows the status **Email sender default is not configured**, or no alert arrives.

**Try this:** Open **Apps**, then **Default apps**, and set the **Email sender**. Alerts use that sender. Then check the card again. If it shows **Error sending email notification for new appointment**, open **Communications → Logs** for the details.

### I did not get a text

**What you might see:** The App card shows **Text message sender default app is not configured**, or the **Text message** option is unavailable.

**Try this:**

- Open **Apps**, then **Default apps**, and set the **Text message sender**.
- Check that text messaging is on for your business. The **Text message** option stays unavailable until it is.
- Check your phone number in **Phone number**. If it is empty, Hacado uses the phone number on your profile.
- If the card shows **Error sending text message notification for new appointment**, open **Communications → Logs** for the details.

### I cannot turn on Text message

**What you might see:** The **Text message** option under **How to send** is unavailable.

**Try this:** Text alerts are limited to roles that can install privileged apps. Ask an Owner or Admin to set up text alerts for you. Text messaging for the business also has to be on.

### The event will not save

**What you might see:** The message **At least one channel is required. Turn on email, text message, or both.** appears under **How to send**, and the bar reads **Please fix the errors before saving**.

**Try this:** An event that is on needs at least one channel. Turn on **Email**, **Text message**, or both, then click **Save**. To stop alerts for an event, turn off its event switch instead.

### I replied Y, but nothing changed

**What you might see:** Hacado texts back **Unknown option. Respond Y to confirm, N to decline**.

**Try this:** **Y** works only on a new request that still needs confirmation. If the appointment is already confirmed, open it in **Appointments** to make changes. If Hacado says **Unknown appointment**, the appointment was deleted or can no longer be found.

### I do not get alerts for other members' bookings

**What you might see:** You see only your own appointments.

**Try this:** Turn on **Process other members' appointments** and click **Save**. The option is available only on plans with more than one team member, and only to roles that can see and update everyone's appointments.

## Related

- [Appointment reminders](/docs/apps/appointment-reminders)
- [Customer appointment updates](/docs/apps/customer-appointment-updates)
- [Text message auto reply](/docs/apps/text-message-auto-reply)
- [Default apps](/docs/apps/overview)
- [Plans and permissions](/docs/apps/plans-and-permissions)
- [Communication logs](/docs/communications/logs)
