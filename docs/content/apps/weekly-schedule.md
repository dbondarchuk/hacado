---
description: Close the whole business for holidays and change hours for a single week or a single person, without touching your default schedule.
---

# Weekly schedule

**Weekly schedule** lets you change your hours for one week at a time. Close the business for a holiday, open late during a busy week, or give one person different hours, and leave your [default schedule](/docs/settings/schedule) alone. When the week is over, hours go back to normal by themselves.

Use it when your hours change often. If your hours are the same every week, you do not need it.

## At a glance

| Question                     | Answer                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan                 | Free                                                                                                                                   |
| Belongs to                   | Company. One connection serves the whole team.                                                                                         |
| Who can add or remove it     | Owner and Admin                                                                                                                        |
| Who can change the schedule  | Owner, Admin, and Coordinator. Staff can see the schedule but not change it.                                                           |
| Copies                       | One for the whole workspace                                                                                                            |
| Outside account needed       | No                                                                                                                                     |
| Scopes                       | [Schedule Provider](/docs/apps/scopes-and-events) (Company), [Quick Link Provider](/docs/apps/scopes-and-events), [AI Tools Provider](/docs/apps/scopes-and-events) |
| Subscribed events            | None                                                                                                                                   |
| Blocks for the website       | None                                                                                                                                   |

## How your hours are decided

Hacado starts with your default schedule, then lets this App change individual weeks. There are three layers, and a higher layer wins.

1. **Holiday.** A day closed for the whole company. Nobody can reopen it.
2. **Company hours.** Different open hours for the week. A team member can still set their own hours on top.
3. **Member.** One person's hours for the week.

Clearing hours on the company view is **not** a holiday. Members who set their own hours can still be open. To close everyone, mark the day as a holiday.

Only the days that differ from your default schedule are stored. Weeks you never change keep using the default.

## Adding the App

1. Open **Apps**, then **Store**.
2. Click **Details** on **Weekly schedule**, then click **Add app**.

   ![Weekly schedule on its store page with its scope labels](/img/apps/weekly-schedule-store.png)

3. When Hacado asks **Use this app for these targets?**, leave **Schedule provider** ticked and click **Apply selected**.

   ![The prompt shown after adding Weekly schedule](/img/apps/install-targets-dialog.png)

Hacado opens the **Weekly schedule** screen. It also adds **Weekly schedule** under **Appointments → Schedule** in the sidebar.

![Weekly schedule under Schedule in the sidebar](/img/apps/weekly-schedule-sidebar.png)

If setup fails, read **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

- Weekly schedule only changes your bookable hours while it is your **Schedule provider app**. If you click **Not now** in the prompt, choose it later under **Settings → Appointments → Main**.

  ![Schedule provider app set to Weekly schedule](/img/apps/schedule-providers-card.png)

- Check that your workspace time zone is right. A wrong time zone leaves odd gaps on your booking page.
- You also get an **Adjust schedule** shortcut under the Dashboard tabs.

## Changing settings

Open **Appointments → Schedule → Weekly schedule**. You can also open **Apps → Installed apps** and click **Update app** on the Weekly schedule card.

![Weekly schedule on a desktop screen](/img/apps/weekly-schedule-desktop.png)

There is no **Save** button. Every change saves by itself a moment later, and a **Saved!** message confirms it.

### The controls

![The controls at the top of Weekly schedule](/img/apps/weekly-schedule-holidays-desktop.png)

| Control                                  | What it does                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Person selector                          | **Company (all members)** edits the whole company. Pick a person to edit only their hours. The **×** goes back to the company. |
| **Hours come from**                      | Shows where the hours on screen come from: **Default**, **Company**, **Member**, or **Holiday**.          |
| **This week**, arrows, and the date range | Jump to the current week, move one week at a time, or pick any week.                                     |
| **Reset this week to default**           | Throws away this week's changes. It reads **to company** when you are editing one person.                 |
| **Reset all from this week to default**  | Throws away every change from this week onward, including repeating schedules that start on or after it. |
| **Copy schedule**                        | Copies this week's hours to one other week.                                                               |
| **Repeat schedule**                      | Repeats this week's hours every few weeks for as long as you choose.                                      |
| **Close whole week**                     | Marks every day of the week as a company holiday.                                                         |
| **Clear holidays**                       | Opens every day of the week again.                                                                        |
| **Mon** to **Sun** buttons               | Mark a single day as a holiday. Click again to reopen it.                                                 |

The grid below the controls works like the default schedule. Drag the top or bottom of a block to change its hours, drag the block to move it, or drag across empty cells to add a shift. Columns are days and the left column is the time of day.

**Copy schedule** and **Repeat schedule** stay gray until the week has changes of its own.

### Pick a person

Open the person selector to edit one team member's hours. Start typing to find them.

![The list of team members in the person selector](/img/apps/weekly-schedule-member-selector.png)

When you pick a person, the holiday strip disappears, because only the company view sets holidays. The reset buttons now say **company** instead of **default**.

![Weekly schedule showing one team member's week](/img/apps/weekly-schedule-member-desktop.png)

A holiday stays closed for them. They cannot reopen it.

### On a phone

On a narrow screen, the week becomes a list of days.

![Weekly schedule on a phone](/img/apps/weekly-schedule-mobile.png)

1. Click a day to open it.
2. Click **Edit** to change a shift, tap the red **×** to delete it, or tap **Add Shift** to add one.

![One day opened on a phone](/img/apps/weekly-schedule-day-mobile.png)

The holiday buttons, the reset buttons, and **Copy schedule** and **Repeat schedule** work the same way as on a desktop.

## Usage

### Close the business for a holiday

**Use this when:** The whole business is closed and nobody should take bookings.

**You need:** **Weekly schedule** added as your schedule provider.

1. Open **Weekly schedule** and leave **Company (all members)** selected.
2. Go to the week with the holiday.
3. Click the day buttons under **Company holidays**, for example **Thu** and **Fri**. Click **Close whole week** to close all seven days.

The days turn red and the **Hours come from** line shows **Holiday**. Customers no longer see those days on your booking page.

### Change hours for a busy or quiet week

**Use this when:** Everyone works longer or shorter hours for one week.

**You need:** The company view selected.

1. Go to the week.
2. Drag the blocks in the grid to the new hours.

The **Hours come from** line shows **Company**. Team members can still set their own hours on top of it.

### Change one person's week

**Use this when:** One person is away early, starts late, or works a different pattern for a week.

1. Open the person selector and pick them.
2. Go to the week and change their blocks.

The **Hours come from** line shows **Member**.

### Repeat a pattern

**Use this when:** The same different hours should apply every second or third week.

**You need:** A week with the pattern you want already set.

1. Click **Repeat schedule**.
2. Enter a number in **Repeat every**, in weeks.
3. Choose **Repeat until**, the last week the pattern should reach.
4. Tick **Replace existing week overrides** only if you want to clear one-off changes in those weeks.
5. Click **Create**.

![The Repeat schedule window](/img/apps/weekly-schedule-repeat-dialog.png)

Hacado stores one repeating schedule, not a copy for each week. A badge on the screen reads **Recurring every N weeks until a date**. If you edit a single week inside the series, only that week changes. When two repeating schedules overlap, the newer one wins.

### Copy a week once

**Use this when:** One other week should look exactly like this one.

1. Click **Copy schedule**.
2. Choose **Target week**.
3. Click **Copy**.

![The Copy schedule window](/img/apps/weekly-schedule-copy-dialog.png)

A copy is a one-off. It does not repeat.

### Undo changes

**Use this when:** You changed a week and want it back to normal.

1. Go to the week.
2. Click **Reset this week to default**, then **Reset**.

![The confirmation before a week is reset](/img/apps/weekly-schedule-reset-dialog.png)

If the week belongs to a repeating schedule, the button reads **Remove this week from series**. It takes only that week out of the series, and the other weeks keep the pattern. To end the whole series, choose **Remove recurring schedule**. One-off changes you made to individual weeks stay.

### Ask Avo

Avo can read your weekly schedule and propose changes, for example "close us on December 24 and 25". Avo shows the change first, and nothing is saved until you confirm. See [Avo](/docs/avo).

## Troubleshooting

### My changes do not show on the booking page

**What you might see:** You closed a day, but customers can still book it.

**Try this:**

- Open **Settings → Appointments → Main** and check that **Schedule provider app** says **Weekly schedule**.
- Check that you edited the right week and the right person. The **Hours come from** line tells you which layer you are editing.
- Make sure the day is marked as a holiday if you wanted it closed. Clearing hours on the company view is not enough while team members have their own hours.

### Copy schedule and Repeat schedule are gray

**What you might see:** Both buttons cannot be clicked.

**Try this:** Change something in the week first. These buttons need a week with changes of its own to copy.

### A team member cannot reopen a day

**What you might see:** A day shows as closed for one person and cannot be edited.

**Try this:** That day is a company holiday. Open the company view and click the day button to reopen it.

### I cannot open Weekly schedule

**What you might see:** The item is missing from the sidebar, or the page does not open.

**Try this:** You need a role that can change the schedule: Owner, Admin, or Coordinator. Staff can only view it. Ask an Owner or Admin. See [Plans and permissions](/docs/apps/plans-and-permissions).

### The schedule would not load or save

**What you might see:** A message that says **Failed to load the schedule** or **There was a problem with your request**.

**Try this:**

- Reload the page and try again.
- Check your internet connection.
- If it keeps happening, see **[Apps troubleshooting](/docs/apps/troubleshooting)**.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. Find **Weekly schedule** and click **Disconnect app**.
3. Click **Disconnect**.

![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

Only an Owner or Admin can remove it.

### What changes afterward

- Your booking page uses only your default schedule. Every holiday, one-off week, and repeating schedule you set here stops applying.
- The **Weekly schedule** item disappears from the sidebar.
- Open **Settings → Appointments → Main** afterward and check that **Schedule provider app** is empty or set to the App you want.
- Appointments that are already booked stay as they are.

Before you remove the App, note any holidays you still need. Add the App again later and set them again.

## Related

- [Default schedule](/docs/settings/schedule)
- [Appointment settings](/docs/settings/appointments)
- [Smart schedule](/docs/apps/smart-schedule)
- [Plans and permissions](/docs/apps/plans-and-permissions)
