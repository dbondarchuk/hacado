---
description: Block lunch, errands, or any other time so customers cannot book you, without connecting an outside calendar.
---

# Busy events

**Busy events** lets you mark time as busy inside Hacado. Block a lunch, a school run, or a half day off, and customers can no longer book you at those times. There is nothing to sign in to. You draw the blocks on a weekly grid.

Use it when your calendar lives outside Hacado, or nowhere at all, and you only need to hide some times. If you already keep a Google or Outlook calendar, connect it instead, and busy times come across by themselves.

Busy events is a personal tool. Each team member has their own, and a block only hides that person's time.

## At a glance

| Question                 | Answer                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free                                                                                                                        |
| Belongs to               | Member. Each person has their own.                                                                                          |
| Who can add or remove it | Coordinator, Admin, and Owner, for their own. Owner and Admin can also manage other people's. Staff cannot add it.          |
| Who can use the screen   | Whoever it is added for                                                                                                     |
| Copies                   | One per person                                                                                                              |
| Outside account needed   | No                                                                                                                          |
| Scopes                   | [Calendar Source](/docs/apps/scopes-and-events) (Member), [AI Tools Provider](/docs/apps/scopes-and-events)                 |
| Subscribed events        | None                                                                                                                        |
| Blocks for the website   | None                                                                                                                        |

## How it works

You draw blocks for one week at a time. Hacado treats each block as busy time for that person, in the same way as an appointment in an outside calendar. When a customer looks for a time, anything inside a block is removed from that person's list.

- A block applies to **one week only**. It does not repeat. To block lunch every day, add it to each week.
- Blocks are saved as you draw them.
- **Past weeks are read-only.** You can look at them but not change them.
- Blocks do not cancel appointments that are already booked. If a customer booked a time before you blocked it, the appointment stays.

For this to work, Busy events must be one of the person's **Calendar sources**. Adding the App usually does that for you. See [Good to know](#good-to-know).

## Adding the App

1. Open **Apps**, then **Store**.
2. Click **Details** on **Busy events**, then click **Add app**.

   ![Busy events on its store page with its labels](/img/apps/busy-events-store.png)

3. Hacado connects it straight away and shows **Connected**. There is no form.
4. When Hacado asks **Use this app for these targets?**, leave **Calendar sources** ticked and click **Apply selected**.

   ![The prompt shown after adding Busy events](/img/apps/busy-events-install-targets.png)

Hacado opens the **Busy events** screen. It also adds **Busy events** under **Appointments → Schedule** in the sidebar.

![Busy events under Schedule in the sidebar](/img/apps/busy-events-sidebar.png)

The App is now listed under **Apps → Installed apps**, on the **Member** tab.

![Busy events on the Member tab of Installed apps](/img/apps/busy-events-installed-card.png)

If setup fails, read **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

- Busy events is a Member App, so each person adds their own. An Owner or Admin can add it for someone else from the **Member** tab of **Installed apps** by picking that person first.
- Only a Coordinator, Admin, or Owner can add it. Staff members cannot, because blocks hide time from the booking page. See [Plans and permissions](/docs/apps/plans-and-permissions).
- Applying the prompt adds **Busy events** to your **Calendar sources** on your profile. If you clicked **Not now**, add it yourself: open **Profile**, click **+** on the **Calendar sources** card, and choose **Busy events** under **Calendar app**.

  ![Busy events in Calendar sources on the profile](/img/apps/busy-events-calendar-source.png)

- A Staff member's calendar sources only count when **Allow staff to manage calendar sources** is on under **Settings → Appointments → Main**. When it is off, their busy events are ignored. See [Editing your profile](/docs/profile/editing-your-profile).

## Changing settings

Busy events has no settings window. The blocks are the settings. Open **Appointments → Schedule → Busy events**. You can also open **Apps → Installed apps**, go to the **Member** tab, and click **Update app**, which opens the same screen.

![The Busy events screen on a desktop screen](/img/apps/busy-events-desktop.png)

### The controls

| Control                                    | What it does                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| **This week**                              | Jumps back to the current week. It is gray when you are already there.               |
| Arrows and the date range                  | Move one week at a time, or click the range to pick any week.                        |
| The grid                                   | Drag across empty cells to add a block. Each row is five minutes.                    |
| Top or bottom edge of a block              | Drag to make the block shorter or longer.                                            |
| The block itself                           | Drag to move it to another time on the same day.                                     |
| **×** on a block                           | Removes the block.                                                                   |

The block shows its time range, for example **12:00 PM - 01:00 PM**.

### On a phone

On a narrow screen the grid becomes a list of days. Each day shows how many events it has, for example **1 event**.

![Busy events on a phone](/img/apps/busy-events-mobile.png)

1. Click a day to open it. Its events are listed with **Edit** and a red **×**.

   ![A day opened on a phone](/img/apps/busy-events-day-mobile.png)

2. Click **Add event**.
3. Choose **Start Time** and **End Time**.
4. Click **Add event**, or **Cancel** to leave without saving.

   ![Adding an event on a phone](/img/apps/busy-events-add-mobile.png)

## Usage

### Block lunch or breaks

**Use this when:** You want the same gap closed on several days.

1. Open **Busy events** and go to the week.
2. Drag across the rows for your lunch, for example 12:00 to 1:00 PM, on each day.
3. Go to the next week and repeat.

Blocks do not repeat on their own, so a regular gap needs its own block in every week. If most of your breaks are the same each week, build it into your [default schedule](/docs/settings/schedule) instead, with two shifts a day.

### Block a vacation or a day off

**Use this when:** You are away for one day or several.

1. Go to the week.
2. Drag a block from the start to the end of your working day for each day you are away, or tap **Add event** on a phone.

For a whole week closed for the whole business, use a holiday in [Weekly schedule](/docs/apps/weekly-schedule). Holidays close every person at once.

### Fix a mistake

**Use this when:** A block is on the wrong day or time.

Drag the block to move it, drag its edges to resize it, or click **×** and draw it again. On a phone, tap **Edit** on the event.

### Ask Avo

Avo can read the busy events for a week and propose changes, for example "block next Friday afternoon". Avo shows the change first, and nothing is saved until you confirm. See [Avo](/docs/avo).

## Troubleshooting

### Customers can still book a time I blocked

**What you might see:** A time inside a block is still offered on your booking page.

**Try this:**

- Check you drew it in the right week and that the block is saved. Reload the page and look again.
- Open **Profile** and check that **Calendar sources** lists **Busy events**. If it does not, add it.
- If you are a Staff member, ask an Owner to turn on **Allow staff to manage calendar sources** under **Settings → Appointments → Main**.
- Check you are looking at the same person. A block only hides that person's time.

### I cannot change a week

**What you might see:** The grid will not let you draw, or the controls do nothing.

**Try this:** The week is in the past. Past weeks are read-only. Go to this week or a later one.

### Busy events is missing from the sidebar

**What you might see:** There is no **Busy events** under **Schedule**.

**Try this:** Busy events belongs to one person. Ask an Owner or Admin to add it for you, or add it yourself if you are a Coordinator or higher.

### Busy events is missing from the Store, or I cannot add it

**What you might see:** The App is not listed, or **Add app** is missing.

**Try this:** Staff members cannot add it. Ask a Coordinator, Admin, or Owner. See [Plans and permissions](/docs/apps/plans-and-permissions).

### My blocks are gone

**What you might see:** Blocks you drew are empty after you reconnected the App.

**Try this:** Removing the App deletes its blocks. Draw them again.

### The screen shows Failed to load schedule

**What you might see:** A message that says **Failed to load schedule**, and an empty grid.

**Try this:**

- Reload the page and try again.
- Check your internet connection.
- If it keeps happening, see **[Apps troubleshooting](/docs/apps/troubleshooting)**.

## Removing the App

1. Open **Apps**, then **Installed apps**, and go to the **Member** tab.
2. Find **Busy events** and click **Disconnect app**.
3. Click **Disconnect**.

![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

You can remove your own. An Owner or Admin can remove anyone's.

### What changes afterward

- Every block you drew is deleted. This cannot be undone, so note anything you still need.
- The times those blocks hid are bookable again.
- The **Busy events** item disappears from the sidebar.
- Open your **Profile** afterward and check **Calendar sources**. Remove the row if it still lists **Busy events**.
- Appointments that are already booked stay as they are.

## Related

- [Weekly schedule](/docs/apps/weekly-schedule)
- [URL busy events](/docs/apps/url-busy-events)
- [ICS feed](/docs/apps/ics-feed)
- [Default schedule](/docs/settings/schedule)
- [Editing your profile](/docs/profile/editing-your-profile)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
