---
description: Write Hacado appointments into a connected Google, Outlook, or CalDAV calendar, and keep them updated when bookings change.
---

# Calendar Writer

**Calendar Writer** copies Hacado appointments onto a calendar you already connected. When a booking is created, moved, confirmed, or cancelled, Writer creates, updates, or removes the matching event on that calendar.

Connecting [Google Calendar](/docs/apps/google-calendar), [Outlook](/docs/apps/outlook), or [CalDAV Calendar](/docs/apps/caldav) on its own only reads busy time (and, for Google and Outlook, meeting links). Writer is the step that puts new bookings on the calendar.

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Member. Each person adds their own. |
| Who can add or remove it | Any role: Owner, Admin, Coordinator, or Staff |
| Copies | More than one. Use another copy when you want a second write target. |
| Outside account | A calendar App that can write events: Google Calendar, Outlook, or CalDAV Calendar |
| Scopes | [Event Subscriber](/docs/apps/scopes-and-events) |
| Subscribed events | `appointment.*`, `app.uninstalled` |
| Blocks | None |

It is listed under the **Member** tab of **Installed apps**. See [Plans and permissions](/docs/apps/plans-and-permissions).

## How it works

Writer listens for appointment events and for the calendar App being removed.

![The Event patterns list for Calendar Writer: appointment.* and app.uninstalled](/img/apps/calendar-writer-subscribed-events.png)

| What happens in Hacado | What Writer does on the calendar |
| --- | --- |
| A new appointment is created | Creates an event |
| The appointment is rescheduled or its status changes (for example confirmed or declined) | Updates the same event |
| The appointment is cancelled or closed | Deletes the event |
| The calendar App you picked is disconnected | Writer fails with **Target app was removed, please select a new app** until you pick another calendar |

The event title and description follow the same wording Hacado uses in appointment emails. The event includes the business name and address, and a meeting link when the visit is virtual. It is not a copy of every personal event on that calendar. Only appointments that Writer is responsible for are written.

By default, Writer only handles appointments assigned to the person who added it. On a plan with more than one seat, an Owner or Admin can turn on **Process other members' appointments** so that person's Writer also writes events for appointments assigned to other team members.

## Adding the App

Connect the calendar you want to write to first:

- [Google Calendar](/docs/apps/google-calendar)
- [Outlook](/docs/apps/outlook)
- [CalDAV Calendar](/docs/apps/caldav), including [iCloud](/docs/how-to-guides/calendars/connect-icloud-calendar)

Without one of those, **Calendar storage** has nothing to pick, and you cannot finish setup.

1. Open **Apps**, then **Store**.
2. Open **Calendar Writer**.

![Calendar Writer on the store page, with Member and Event Subscriber](/img/apps/calendar-writer-store.png)

3. Click **Add app**.
4. Under **Calendar storage**, pick the connected calendar App that should receive appointment events.
5. Optionally turn on **Process other members' appointments** if you see that switch and you want this copy to write events for other people's bookings.
6. Click **Add Calendar Writer**.

![The Connect new app form, with Calendar storage and Process other members' appointments](/img/apps/calendar-writer-connect-dialog.png)

The status reads **Successfully set up**. The App appears on the **Member** tab of **Installed apps**.

If setup fails, read [Apps troubleshooting](/docs/apps/troubleshooting).

### Good to know

- Writer does not replace Google Calendar, Outlook, or CalDAV. Those Apps still provide busy time. Writer only pushes appointment-shaped events into the calendar you select.
- **Calendar storage** lists Apps that support writing. Busy events and read-only calendars do not appear.
- You can install more than one Calendar Writer. Point each copy at a different calendar when you need the same booking in two places, or when different people write to different calendars.
- **Process other members' appointments** only appears for people who can read and update every appointment, on a plan with more than one seat. Staff and single-seat workspaces do not see it.

## Changing settings

Open **Apps → Installed apps**, on the **Member** tab, and click **Update app** on the Calendar Writer card.

| Control | What it does |
| --- | --- |
| **Calendar storage** | The connected calendar App that receives appointment events. Required. |
| **Process other members' appointments** | When on, also write events for appointments assigned to other team members. Shown only when your role and plan allow it. |

Click **Update Calendar Writer** to save.

If the calendar you had selected was removed, the status shows **Target app was removed, please select a new app**. Pick another calendar and update again.

## Usage

### Put bookings on your Google or Outlook calendar

**Use this when:** You want each appointment to show up in Google or Outlook, and to move or disappear when it changes in Hacado.

**You need:** [Google Calendar](/docs/apps/google-calendar) or [Outlook](/docs/apps/outlook) connected for you, then this App with that copy chosen under **Calendar storage**.

After that, new appointments create events on that calendar. Reschedules and status changes update them. Cancellations remove them.

### Keep a CalDAV or iCloud calendar updated

**Use this when:** Your calendar lives on a CalDAV server, including iCloud, and bookings made in Hacado should appear there.

**You need:** [CalDAV Calendar](/docs/apps/caldav) connected, with a calendar that allows creating and updating events. For iCloud, follow [Connect an iCloud calendar](/docs/how-to-guides/calendars/connect-icloud-calendar). Then choose that CalDAV copy under **Calendar storage**.

A read-only CalDAV calendar can still supply busy time, but Writer cannot change it.

### Write other people's appointments from one desk

**Use this when:** You manage the calendar for several team members and want one Writer to push all of their bookings.

**You need:** A plan with more than one seat, and the Owner or Admin role. Turn on **Process other members' appointments**, then save.

Without that switch, Writer only handles appointments assigned to the person who added it.

## Troubleshooting

### Calendar storage is empty or the Add button stays disabled

**What you might see:** The **Calendar storage** list has no apps, or **Add Calendar Writer** stays grey.

**Try this:** Connect [Google Calendar](/docs/apps/google-calendar), [Outlook](/docs/apps/outlook), or [CalDAV Calendar](/docs/apps/caldav) first. Those are the Apps that can accept writes. Then open Calendar Writer again.

### The status says Target app was removed, please select a new app

**What you might see:** Writer was working, then the status turned red after you disconnected Google, Outlook, or CalDAV.

**Try this:** Open **Update app**, pick another calendar under **Calendar storage**, and click **Update Calendar Writer**. Or reconnect the original calendar App, then pick it again.

### The status says Calendar app is not found or does not support write

**What you might see:** Saving fails right after you pick a calendar.

**Try this:** The selected App no longer supports writing, or it was removed while the form was open. Connect a Google, Outlook, or CalDAV copy again, then choose it.

### The status says Error creating or updating a calendar event

**What you might see:** An appointment changed in Hacado, and Writer's status became **Error creating calendar event for new appointment**, **Error updating calendar event for status change**, or **Error updating calendar event for rescheduled appointment**.

**Try this:** Open the calendar App under **Installed apps** and confirm it is still connected. For CalDAV or iCloud, confirm the server still accepts writes and that the password has not been revoked. Fix the calendar connection, then create or update a test appointment and check the status again.

### New bookings never appear on the calendar

**What you might see:** Writer shows **Successfully set up**, but Google, Outlook, or iCloud stays empty.

**Try this:**

- Confirm **Calendar storage** points at the calendar you are looking at.
- Confirm the appointment is assigned to the person who owns this Writer, or that **Process other members' appointments** is on.
- Confirm the calendar App itself is still connected on the **Member** tab.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On the **Member** tab, click **Disconnect app** on the Calendar Writer card.
3. Confirm **Disconnect**.

### What changes afterward

New changes in Hacado no longer create, update, or remove events through this copy. Events already written stay on Google, Outlook, or your CalDAV host until someone deletes them there. The calendar Apps themselves stay installed.

## Related

- [Google Calendar](/docs/apps/google-calendar)
- [Outlook](/docs/apps/outlook)
- [CalDAV Calendar](/docs/apps/caldav)
- [Connect an iCloud calendar](/docs/how-to-guides/calendars/connect-icloud-calendar)
- [Plans and permissions](/docs/apps/plans-and-permissions)
- [Scopes and events](/docs/apps/scopes-and-events)
