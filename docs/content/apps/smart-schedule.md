---
description: Show customers a shorter list of better start times, so your day fills up without small gaps nobody can book.
---

# Smart Schedule

**Smart Schedule** decides which start times customers see on your booking page. Without it, a customer sees every time that is free. With it, Hacado looks at each open stretch of your day, keeps the start times that leave the least wasted space, and hides the rest.

Use it when your calendar fills up with 20 or 40 minute holes that nobody can book. If your day is quiet or your hours are flexible, you do not need it.

Smart Schedule does not change your working hours, your breaks, or your services. It only chooses between times that were already free.

## At a glance

| Question                 | Answer                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| Minimum plan             | Free                                                                                           |
| Belongs to               | Company. One connection serves the whole team.                                                 |
| Who can add or remove it | Owner and Admin                                                                                |
| Who can change settings  | Owner and Admin                                                                                |
| Copies                   | More than one is allowed, but only one can be your Availability provider app, so one is enough |
| Outside account          | None                                                                                           |
| Scopes                   | [Availability Provider](/docs/apps/scopes-and-events) (Company)                                |
| Subscribed events        | None                                                                                           |
| Blocks for the website   | None                                                                                           |

## How it picks times

Hacado first works out which times are free, using your [schedule](/docs/settings/schedule), your appointments, and your calendars. Smart Schedule then takes each free stretch between two appointments (or between the start of the day and the first appointment) and scores every possible start time in it.

A start time scores higher when:

- It matches one of your normal start times from **Allowed slot start times**.
- It leaves enough room before and after for another booking, or no awkward leftover at all.
- It does not leave a large gap that nothing else could fill.

Smart Schedule keeps the best-scoring times in each stretch and hides the rest. That is why customers usually see **fewer** times than before. The times left are the ones that keep your day tidy.

These parts are always on and have no switch:

- Low-scoring times are hidden. In each gap, Hacado keeps the times that score close to the best one in that gap.
- Large leftover gaps count against a time.
- With **Maximize appointments for a specific service** on, a time that leaves no room for that service on either side counts a little less.

The settings below change how the scoring works.

Two settings outside the App also matter. Both are under **Settings → Appointments → Main**:

![Minimum break time and Allowed slot start times in appointment settings](/img/apps/smart-schedule-break-and-times.png)

- **Minimum break time** is the gap Hacado keeps before and after each appointment. Smart Schedule uses it as its break length.
- **Allowed slot start times** is your normal rhythm, for example every 15 minutes. Times on this rhythm score higher.

See [Appointment settings](/docs/settings/appointments) for both.

## Adding the App

1. Open **Apps**, then **Store**.
2. Click **Details** on **Smart Schedule**, then click **Add app**.

   ![Smart Schedule on its store page with its scope label](/img/apps/smart-schedule-store.png)

3. In the **Connect new app** window, choose your options and click **Add Smart Schedule**. You can leave every switch off and change them later.

   ![The Connect new app window for Smart Schedule](/img/apps/smart-schedule-form.png)

4. When Hacado asks **Use this app for these targets?**, leave **Availability provider** ticked and click **Apply selected**.

   ![The prompt shown after adding Smart Schedule](/img/apps/smart-schedule-install-targets.png)

Hacado shows **Your app was successfully connected**. The App now appears in **Apps → Installed apps** with the status **Successfully configured Smart Schedule**.

![Smart Schedule in Installed apps](/img/apps/smart-schedule-installed-card.png)

If setup fails, read **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

- Smart Schedule only affects your booking page while it is your **Availability provider app**. If you click **Not now** in the prompt, choose it later under **Settings → Appointments → Main**.

  ![Availability provider app set to Smart Schedule](/img/apps/smart-schedule-providers.png)

- It works together with [Weekly schedule](/docs/apps/weekly-schedule), but does not need it. Smart Schedule takes whatever hours are in effect and chooses among them.
- Smart Schedule has no page in the sidebar. All of its settings are in one window.

## Changing settings

Open **Apps → Installed apps**, find **Smart Schedule**, and click **Update app**. The window shows your saved choices. Change them and click **Update Smart Schedule**.

![The Update app window with saved choices](/img/apps/smart-schedule-update-dialog.png)

The new choices apply to the times customers see from then on. Appointments that are already booked do not move.

| Setting                                    | What it does                                                                                                                                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Allow skipping break**                   | By default a start time needs your **Minimum break time** free before it, unless it is the first start of the day. With this on, Hacado may also offer times that squeeze in without the full break.                               |
| **Prefer back-to-back appointments**       | Gives a higher score to times that sit right against another appointment, within your **Minimum break time**. Your day fills in one block instead of leaving gaps between bookings. The first and last times of the day do not get this bonus. |
| **Prefer later starts and earlier ends**   | Pushes bookings toward the middle of the day. The open time lands at the very start and the very end of each shift, where it is easy to ignore, instead of in small pieces between appointments.                                  |
| **Allow smart slot start times**           | Normally only times from **Allowed slot start times** are offered. With this on, Hacado can also offer starts on a finer step that divides your rhythm evenly. With **Every hour**, that means 5, 10, 15, 20, or 30 minutes. With **Every 15 minutes**, only 5-minute starts. Times on your normal rhythm still score higher. |
| **Maximize appointments for a specific service** | Prefers start times after which the most bookings of one service still fit in the day. Pick the service in **Preferred service**.                                                                                          |
| **Preferred service**                      | Appears when the option above is on, and is required. Only services with a fixed length are useful here.                                                                                                                              |

### Maximize appointments for a service

Turn this on when one service pays your bills and you want as many of them as possible. Hacado works out, for every possible start time, how many of that service would still fit in the open time before and after it, and prefers the times that fit the most.

When you turn the switch on, **Preferred service** appears and is empty. The **Add** or **Update** button stays gray and the field reads **Service is required** until you choose one.

![Preferred service marked as required](/img/apps/smart-schedule-service-required.png)

After you choose a service, the button works again.

![The window with a service chosen](/img/apps/smart-schedule-form-filled.png)

The list shows every service with its length and price. Choose one with a fixed length, for example **Portrait Session**, 1hr 0min. A service billed by the hour with a flexible length, such as **Flexible Mini Session**, can be selected but has no effect, because Hacado cannot tell how long it will last.

## Usage

### Fill the day with fewer awkward gaps

**Use this when:** You often end up with holes between appointments that are too short to sell.

1. Turn on **Prefer back-to-back appointments**.
2. Turn on **Prefer later starts and earlier ends** if you also want the edges of the day to stay tight.
3. Click **Update Smart Schedule**.

Open your booking page and look at a day that already has an appointment. The times that sit right against that appointment score highest, so they are the most likely to stay.

### Protect breaks, but not at any price

**Use this when:** You want a break between customers most of the time, but you would rather take a booking than lose it.

1. Set **Minimum break time** under **Settings → Appointments → Main**.
2. Turn on **Allow skipping break** in Smart Schedule.

Hacado still prefers times that leave your break, and offers tighter ones when they fit better.

### Sell more of your main service

**Use this when:** One service with a fixed length is your best seller.

1. Turn on **Maximize appointments for a specific service**.
2. Choose the service in **Preferred service**.
3. Click **Update Smart Schedule**.

### Offer more start times

**Use this when:** Your **Allowed slot start times** is "Every hour" and customers keep finding no time that fits.

Turn on **Allow smart slot start times**. Hacado can then offer times such as half past or quarter past the hour when they fit a gap that no on-the-hour time would.

## Troubleshooting

### Customers see fewer times than before

**What you might see:** After adding the App, your booking page lists fewer start times.

**Try this:** This is how Smart Schedule works. It hides times that would leave awkward gaps. If it hides too much, turn on **Allow skipping break** or **Allow smart slot start times**, or lower **Minimum break time**.

### No times show for a day I thought was open

**What you might see:** A day with free time shows nothing on your booking page.

**Try this:**

- Check that the length of the service fits in the free time **plus** your **Minimum break time** before the start.
- Turn on **Allow skipping break**.
- Open **Settings → Appointments → Main** and check **Minimum break time**, **Minimum time before booking**, and **How far in the future can customers book appointments?**. See [Appointment settings](/docs/settings/appointments).
- Check the [schedule](/docs/settings/schedule) and [Weekly schedule](/docs/apps/weekly-schedule) for that day.

### Nothing changed after I added the App

**What you might see:** Your booking page shows the same times as before.

**Try this:** Open **Settings → Appointments → Main** and check that **Availability provider app** says **Smart Schedule**. If it is empty, you clicked **Not now** in the prompt. Choose it from the list.

### The Add button is gray

**What you might see:** **Add Smart Schedule** or **Update Smart Schedule** cannot be clicked, and **Preferred service** is red with **Service is required**.

**Try this:** Choose a service in **Preferred service**, or turn off **Maximize appointments for a specific service**.

### Maximize for a service does nothing

**What you might see:** You chose a service but the times do not change.

**Try this:** Make sure the service has a fixed length. Services with a flexible length are ignored. Check under **Catalog**.

### The card says Error processing Smart Schedule configuration request

**What you might see:** The status on the Installed apps card shows an error instead of **Successfully configured Smart Schedule**.

**Try this:** Click **Update app** and save again. If it keeps happening, see **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### I cannot open Update app, or the App is missing from the Store

**What you might see:** You cannot add, change, or remove Smart Schedule.

**Try this:** You need to be an Owner or Admin. Ask one of them. See [Plans and permissions](/docs/apps/plans-and-permissions).

## Removing the App

You have two choices.

- **Pause it.** Open **Settings → Appointments → Main** and click the **×** next to **Availability provider app**. The App stays connected with your settings, but Hacado goes back to the base availability.
- **Remove it.**
  1. Open **Apps**, then **Installed apps**.
  2. Find **Smart Schedule** and click **Disconnect app**.
  3. Click **Disconnect**.

  ![The confirmation before an App is removed](/img/apps/disconnect-app-dialog.png)

Only an Owner or Admin can do either.

### What changes afterward

- Customers see the base availability again, not the shortened list. Expect more start times, including ones that leave small gaps.
- Adding the App later asks for your choices again, so note them before you remove it.
- Open **Settings → Appointments → Main** afterward and check that **Availability provider app** is empty or set to the App you want.
- Appointments that are already booked stay as they are.

## Related

- [Weekly schedule](/docs/apps/weekly-schedule)
- [Default schedule](/docs/settings/schedule)
- [Appointment settings](/docs/settings/appointments)
- [Scopes and events](/docs/apps/scopes-and-events)
- [Plans and permissions](/docs/apps/plans-and-permissions)
