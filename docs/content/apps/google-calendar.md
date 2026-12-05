---
description: Read busy time from a Google calendar, add a Google Meet link to a virtual appointment, and accept bookings written by Calendar Writer.
---

# Google Calendar

**Google Calendar** connects one person's Google account to Hacado. Hacado can treat events on a calendar you pick as busy, create a Google Meet link for a virtual appointment, and write bookings onto that calendar when [Calendar Writer](/docs/apps/calendar-writer) is pointed at this App.

Connecting Google Calendar on its own does not put new bookings on the calendar. That write step is [Calendar Writer](/docs/apps/calendar-writer).

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Member. Each person connects their own Google account. |
| Who can add or remove it | Any role: Owner, Admin, Coordinator, or Staff |
| Copies | More than one per person. Use a second copy when you need a second Google account. |
| Outside account | A Google account you can sign in to |
| Scopes | [Calendar source](/docs/apps/scopes-and-events), [Calendar store](/docs/apps/scopes-and-events), [Meeting URL provider](/docs/apps/scopes-and-events) |
| Subscribed events | None |

It is listed under the **Member** tab of **Installed apps**. See [Plans and permissions](/docs/apps/plans-and-permissions).

## What each scope is for

| Scope | What Hacado does with it |
| --- | --- |
| **Calendar source** | Reads events on the calendar you selected and treats that time as busy, so customers are not offered it. |
| **Meeting URL provider** | Creates a Google Meet link when a virtual appointment needs one. |
| **Calendar store** | Lets [Calendar Writer](/docs/apps/calendar-writer) add, update, and delete the appointment on the selected calendar. |

## Adding the App

1. Open **Apps**, then **Store**.
2. Open **Google Calendar** and click **Add app**.
3. Click **Connect with Google Calendar**. A Google sign-in window opens. Allow pop-ups if it does not.
4. Sign in with the Google account that owns the calendar, and approve every permission Hacado asks for. If a permission is missing, the App fails with **App was not given required scopes**.
5. Under **Select calendar**, pick the calendar Hacado should use. **Primary** is your main Google calendar. The choice saves on its own, and Hacado shows **Your changes were saved.**
6. When Hacado asks **Use this app for these targets?**, tick the jobs you want and click **Apply selected**.

| Target | Tick it when |
| --- | --- |
| **Calendar sources** | This calendar should block bookable time. You can also add it later on your profile. |
| **Meeting URL provider** | Virtual appointments for you should get a Google Meet link. |

Click **Not now** if you want to choose later. See [Editing your profile](/docs/profile/editing-your-profile).

If the window stays on **Pending authorization** or closes without connecting, read [Apps troubleshooting](/docs/apps/troubleshooting).

### Good to know

- Use a Google account you control. A shared mailbox only works when that account can see the calendar and can approve the permissions.
- **Select calendar** is the only calendar this copy reads and writes. Events on your other Google calendars are ignored until you connect another copy or pick a different calendar.
- **Reconnect Google Calendar** opens the sign-in window again. Use it when the status is **Connection failed** or Google asks you to approve access again.

## Changing settings

Open **Apps → Installed apps**, on the **Member** tab, and click **Update app** on the Google Calendar card.

| Control | What it does |
| --- | --- |
| **Select calendar** | The Google calendar this copy uses. **Primary** is the account's main calendar. Changing it saves immediately. |
| **Reconnect Google Calendar** | Signs in again and replaces the saved access. |

## Usage

### Keep personal events off the booking page

**Use this when:** A meeting already on Google should stop a customer from booking that time.

**You need:** This App connected, a calendar selected, and that copy added under **Calendar sources** on your profile. See [Editing your profile](/docs/profile/editing-your-profile#calendar-sources).

Hacado reads busy time from the selected calendar only.

### Add a Google Meet link to a virtual appointment

**Use this when:** The visit is online and the customer should get a Meet link.

**You need:**

- This App set as your **Meeting app** on your profile. See [Editing your profile](/docs/profile/editing-your-profile#meeting-url-provider).
- The service turned on as a **Virtual appointment**. See [Creating a new service](/docs/catalog/services/creating-a-new-service#virtual-appointment).

Hacado creates a new Meet space for the appointment. It does not reuse a standing personal Meet link.

### Put the booking on Google Calendar

**Use this when:** You want the appointment to show up in Google, and to move or disappear when it changes in Hacado.

**You need:** [Calendar Writer](/docs/apps/calendar-writer) added, with this Google Calendar copy chosen as the calendar it writes to.

Calendar Writer creates the event, updates it when the appointment changes, and deletes it when the appointment is removed. Google Calendar does not do that write by itself.

## Troubleshooting

**The status says App was not given required scopes.** Google sign-in finished, but a permission was left off. Click **Reconnect Google Calendar** and approve every permission on the consent screen.

**The status says Failed to retrieve calendar list or Calendar not found.** Hacado could not read calendars for that account. Reconnect, and confirm the Google account still has the calendar you selected.

**The App stays on Pending authorization.** The Google window is still open, or it was blocked. Allow pop-ups, finish sign-in, then look at the card again. See [Apps troubleshooting](/docs/apps/troubleshooting).

**Customers can still book over a Google event.** The event is on a calendar that is not the one in **Select calendar**, or this copy is not one of your **Calendar sources**.

**A virtual appointment has no Meet link.** Your profile has no **Meeting app**, or the service is not a virtual appointment. A missing permission also fails Meet creation. Reconnect and approve every permission.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On the **Member** tab, click **Disconnect app** on this Google Calendar card.
3. Confirm **Disconnect**.

### What changes afterward

- Hacado stops reading busy time from that calendar. Remove it from **Calendar sources** on your profile if the card is still listed.
- New virtual appointments no longer get a Meet link from this copy. Set another **Meeting app** if you still sell virtual visits.
- [Calendar Writer](/docs/apps/calendar-writer) can no longer write to this copy. Pick another calendar there, or new bookings stay only in Hacado.
- Events already on Google stay there until someone deletes them in Google. Revoke Hacado under the Google account's security settings if you also want Google to forget the connection.
