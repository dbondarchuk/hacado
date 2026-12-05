---
description: Hide the times on an outside calendar from your booking page by pasting its public ICS link, with no sign-in.
---

# ICS Feed

**ICS Feed** reads an outside calendar from a link and treats every event on it as busy time. Paste the link once, and customers can no longer book you at times when that calendar has an event.

Use it when you keep another calendar, for example a school timetable, a second job, or a partner's shared calendar, and the other system gives you a link ending in `.ics`. There is nothing to sign in to. If the calendar is a Google or Outlook one that you can sign in to, connect it directly instead, so Hacado can also write to it.

ICS Feed only reads. It never changes the other calendar, and appointments from Hacado do not appear on it.

## At a glance

| Question                 | Answer                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Minimum plan             | Free                                                                                                         |
| Belongs to               | Member. Each person connects their own link.                                                                 |
| Who can add or remove it | Staff, Coordinator, Admin, and Owner, for their own. Owner and Admin can also manage other people's.         |
| Copies                   | More than one per person, for example one link per outside calendar                                          |
| Outside account needed   | No account, but you need a link that anyone on the internet can open                                         |
| Scopes                   | [Calendar Source](/docs/apps/scopes-and-events) (Member)                                                     |
| Subscribed events        | None                                                                                                         |
| Blocks for the website   | None                                                                                                         |

## How it works

When Hacado checks whether someone is free, it opens the link, reads the calendar, and removes the times of its events from that person's list. It does this at that moment, so the answer is always as current as the calendar. Hacado does not keep a copy of the events.

What Hacado does with the events:

- **Every event is busy.** There is no difference between an all-day event, a meeting, and a reminder.
- **Cancelled events are ignored.** An event marked as canceled is skipped, and so is any event whose title starts with "cancel", such as "Cancelled: dentist".
- **An event with no end time blocks a year.** If the calendar gives a start but no end, Hacado blocks from the start for a year.
- **Each event is read once, as written in the file.** If the calendar repeats an event, for example every Tuesday, Hacado uses the dates stored in the file. If your busy times repeat, check that the other system writes each date out in its link.

Because the link is opened every time, a slow or blocked link slows the booking page. See [Troubleshooting](#troubleshooting).

## Adding the App

Before you start, copy the link from the other calendar. It must open without signing in and start with `https://`. For Google Calendar, use the **Secret address in iCal format** from the calendar's settings, or the public address if the calendar is public.

1. Open **Apps**, then **Store**.
2. Click **Details** on **ICS Feed**, then click **Add app**.

   ![ICS Feed on its store page with its labels](/img/apps/ics-feed-store.png)

3. In **Connect new app**, paste the link into **ICS link**.

   ![The ICS Feed connection form](/img/apps/ics-feed-form.png)

4. Click **Connect with ICS Feed**. Hacado opens the link and checks it. When it works, the status says **Successfully fetched calendar**.
5. When Hacado asks **Use this app for these targets?**, leave **Calendar sources** ticked and click **Apply selected**.

   ![The prompt shown after adding ICS Feed](/img/apps/busy-events-install-targets.png)

The App is now listed under **Apps → Installed apps**, on the **Member** tab. The card shows the link and the latest status.

![ICS Feed on the Member tab of Installed apps](/img/apps/ics-feed-installed-card.png)

If setup fails, see [Troubleshooting](#troubleshooting) and the general [Apps troubleshooting](/docs/apps/troubleshooting).

### Good to know

- ICS Feed is a Member App, so each person adds their own. An Owner or Admin can add it for someone else from the **Member** tab of **Installed apps** by picking that person first.
- The link is public to anyone who has it. Treat a secret address like a password, and do not paste it into messages or documents others can read.
- Applying the prompt adds **ICS Feed** to your **Calendar sources** on your profile. If you clicked **Not now**, add it yourself: open **Profile**, click **+** on the **Calendar sources** card, and choose **ICS Feed** under **Calendar app**. Without that row, the calendar is connected but nothing is blocked.
- A Staff member's calendar sources only count when **Allow staff to manage calendar sources** is on under **Settings → Appointments → Main**. When it is off, their ICS calendars are ignored. See [Editing your profile](/docs/profile/editing-your-profile).
- You can add the App more than once, once for each outside calendar. Hacado asks every calendar and combines their busy times.
- Hacado asks for the link by itself. It does not sign in, so a link that needs a password or a Google sign-in will not work.

## Changing settings

ICS Feed has one setting, the link.

1. Open **Apps → Installed apps** and go to the **Member** tab. Pick the person first if you are changing someone else's.
2. Click **Update app** on **ICS Feed**.
3. Paste the new link into **ICS link** and click **Connect with ICS Feed**.

Hacado checks the new link right away. If it cannot open it, the status turns to **Connection failed** and nothing is saved, so the old link may be gone. Keep the link elsewhere, so you can paste it again.

| Field        | What it does                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------- |
| **ICS link** | The address of the outside calendar. Required. It must be a full address, for example starting with `https://`. |

### Confirm it's you

Setting or changing **ICS link** may open **Confirm it's you** and ask for your **password** or a **verification code**. See [Confirm it's you](/docs/profile/confirm-its-you).

### What the status means

The card shows one of these.

| Status                             | Meaning                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| **Successfully fetched calendar**  | The link opened when you connected it.                                         |
| **Successfully fetched events**    | The calendar was read the last time a customer looked for a time.                |
| **Connection failed**, with a note | Hacado could not open or read the link. The note says why, for example **Failed to fetch url. Status code: 404**. |

## Usage

### Show another calendar as busy

**Use this when:** You keep a school, side-job, or shared calendar elsewhere, and you want Hacado to block those hours.

1. Get the calendar's link from the other product.
2. [Add the App](#adding-the-app) and paste the link.
3. Check **Calendar sources** on your profile lists **ICS Feed**.

Open your booking page afterward and look at a day that has an event on the other calendar. The time should be missing.

### Combine more than one calendar

**Use this when:** Busy time should include several outside calendars.

Add **ICS Feed** again for each link. Each copy is its own card on the **Member** tab, and each needs its own row under **Calendar sources**.

If the other product can merge calendars into one link, one copy of ICS Feed is simpler.

### Check what Hacado can see

**Use this when:** A time is blocked and you do not know why.

Open the link in your browser. Every event in it is busy time for you, whatever its title. Find the event that covers that time, and remove it from the other calendar, or mark it canceled there.

### Block the same time for the whole team

ICS Feed belongs to one person. To block the same times for everyone, for example a public holiday, use a holiday in [Weekly schedule](/docs/apps/weekly-schedule). To block time for one person without an outside calendar, use [Busy events](/docs/apps/busy-events).

## Troubleshooting

### Connection failed with Status code 404

**What you might see:** The form says **Connection failed, Failed to fetch url. Status code: 404**.

![The ICS Feed form after a link that does not exist](/img/apps/ics-feed-failed.png)

**Try this:**

- Open the link in a private browser window. If it shows an error there too, the link is wrong or has been switched off.
- Copy the link again from the other product. Make sure you copy all of it, and none of the surrounding spaces.
- Check that the calendar is still shared. If it was shared with a link that you reset, the old link no longer works.
- If the link works for you but not here, the host may block automated requests. Ask the other product's support, or use their other link type.

### Status code 401 or 403

**What you might see:** The status says **Failed to fetch url. Status code: 401** or **403**.

**Try this:** The link needs a sign-in. ICS Feed cannot sign in. Use the public or secret address of the calendar, not the page that asks you to log in. If the other product does not offer one, connect the calendar with its own App, for example Google Calendar.

### ICS must be a valid URL to your calendar

**What you might see:** A red message **ICS must be a valid URL to your calendar** under the field, and **Connect with ICS Feed** stays gray.

![The ICS Feed form with a link that is not an address](/img/apps/ics-feed-link-invalid.png)

**Try this:** Paste a full address. It must start with `https://`, and it cannot contain spaces. A name such as "my work calendar" is not a link.

### The App says Connected, but the times are still bookable

**What you might see:** The card says **Connected**, but a time that has an event on the other calendar is still offered.

**Try this:**

- Open **Profile** and check that **Calendar sources** lists **ICS Feed**. If it does not, click **+** and add it.
- If you are a Staff member, ask an Owner to turn on **Allow staff to manage calendar sources** under **Settings → Appointments → Main**.
- Check that you are looking at the same person. A calendar only hides the time of the person it belongs to.
- Open the link in your browser and look for the event. Check its date and time, and make sure it is actually in the file.
- Check the event is not marked canceled, and its title does not begin with "cancel". Hacado ignores those.
- Check the event is not a repeating one that the other system keeps as a rule. Hacado reads the dates in the file as they are written.

### Times I did not expect are blocked

**What you might see:** The booking page hides a time, and you do not see why.

**Try this:**

- Every event in the calendar blocks time, including all-day events, birthdays, and reminders. Remove or hide them in the other calendar, or use a link that excludes them.
- An event with a start and no end blocks for a year. Give it an end time in the other calendar.
- If you added several copies of ICS Feed, each calendar adds to the busy time. Check each card on the **Member** tab.

### The booking page is slow or shows no times

**What you might see:** Times load slowly, or no times load at all, and the ICS Feed card says **Connection failed**.

**Try this:**

- Open the link in your browser. If it is slow or fails, the other calendar is the problem.
- Update the App with a working link, or disconnect it until the other calendar is back. Hacado opens the link every time it checks, so a link that keeps failing can stop times from loading.
- If the link is very large, for example years of history, use a link that only lists upcoming events.

### Changes on the other calendar take a while to show

**What you might see:** You added an event, but Hacado still offers the time.

**Try this:** Hacado reads the link each time, so the delay is usually on the other side. Some products refresh the file for outside readers only every few hours. Check the link in your browser to see when the event appears in the file.

### ICS Feed is missing from the Store, or I cannot add it

**What you might see:** The App is not listed, or **Add app** is missing.

**Try this:** Check you have a role that can add Member Apps. See [Plans and permissions](/docs/apps/plans-and-permissions). Hacado only shows an App you can add.

## Removing the App

1. Open **Apps**, then **Installed apps**, and go to the **Member** tab.
2. Find the **ICS Feed** card and click **Disconnect app**.
3. Click **Disconnect**.

![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

You can remove your own. An Owner or Admin can remove anyone's. If you added more than one copy, remove each one.

### What changes afterward

- Hacado stops reading the link. The times that the outside events blocked are bookable again.
- Open your **Profile** afterward and check **Calendar sources**. Remove the row if it still lists **ICS Feed**.
- Appointments that are already booked stay as they are.

### Outside Hacado

Nothing on the other calendar changes. If you want the link to stop working for everyone, turn off sharing or reset the secret address in the other product.

## Related

- [Busy events](/docs/apps/busy-events)
- [URL busy events](/docs/apps/url-busy-events)
- [Weekly schedule](/docs/apps/weekly-schedule)
- [Editing your profile](/docs/profile/editing-your-profile)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
