---
description: Connect a CalDAV calendar, including iCloud, with a server address, sign-in, and the calendar name Hacado should use.
---

# CalDAV Calendar

**CalDAV Calendar** connects one person's calendar on a CalDAV server. That includes hosts such as Nextcloud, a mail provider that publishes a CalDAV address, or a calendar server you run yourself.

Hacado can treat events on the calendar you pick as busy, and it can accept bookings written there by [Calendar Writer](/docs/apps/calendar-writer). Connecting CalDAV on its own does not copy new bookings onto the server.

This is not [CardDAV contacts](/docs/apps/carddav). CardDAV is the customer list on a phone. CalDAV is a calendar.

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Member. Each person connects their own server login. |
| Who can add or remove it | Any role: Owner, Admin, Coordinator, or Staff |
| Copies | More than one per person. Use another copy for a second server or a second calendar. |
| Outside account | A CalDAV server address, plus the username and password when the server requires them |
| Scopes | [Calendar source](/docs/apps/scopes-and-events), [Calendar store](/docs/apps/scopes-and-events) |
| Subscribed events | None |

It is listed under the **Member** tab of **Installed apps**. See [Plans and permissions](/docs/apps/plans-and-permissions).

## Connect an iCloud calendar

If your calendar lives in **iCloud**, follow the step-by-step guide **[Connect an iCloud calendar](/docs/how-to-guides/calendars/connect-icloud-calendar)**. It covers Apple's app-specific password, the server address `https://caldav.icloud.com`, fetching calendars in Hacado, and optionally writing bookings with [Calendar Writer](/docs/apps/calendar-writer).

## Adding the App

1. Copy the CalDAV server address from your provider. It must be a full address, starting with `https://`.
2. Open **Apps**, then **Store**.
3. Open **CalDAV Calendar** and click **Add app**.
4. Fill in the server fields.

| Field | Required | What to enter |
| --- | --- | --- |
| **CalDAV Server** | Yes | The server address. Hacado rejects a value that is not a valid URL, and it cannot be longer than 4096 characters. |
| **Username** | No | The sign-in name, when the server asks for one. Up to 256 characters. |
| **Password** | No | The password or app password, when the server asks for one. Up to 256 characters. The field is hidden as you type. |
| **Calendar** | Yes | The calendar on that server. Up to 256 characters. |

5. Click **Fetch**. Hacado asks the server for calendar names and fills the **Calendar** list. If the server cannot be reached, it shows **Failed to fetch calendars from** the address you entered.
6. Choose the calendar, then click **Connect with CalDAV Calendar**.
7. When Hacado asks **Use this app for these targets?**, tick **Calendar sources** if this calendar should block bookable time, then click **Apply selected**.

The server must answer over a normal trusted certificate. Hacado does not offer a switch for a self-signed certificate.

### Good to know

- **Username** and **Password** are optional in the form because some servers allow a public calendar. Most private calendars reject the connection until both are filled in.
- **Fetch** uses the address and sign-in currently in the form. Change those, then fetch again, before you pick a calendar.
- One copy stores one calendar. To read a second calendar on the same server, add the App again.

## Changing settings

Open **Apps → Installed apps**, on the **Member** tab, and click **Update app**.

The same four fields are shown. Change the address or the sign-in, click **Fetch**, pick the calendar, and connect again. A calendar name that the server does not have fails with **Calendar "…" was not found**.

### Confirm it's you

Setting or changing **CalDAV Server** may open **Confirm it's you** and ask for your **password** or a **verification code**. Updating only the username, password, or calendar name does not. See [Confirm it's you](/docs/profile/confirm-its-you).

## Usage

### Block time from a calendar you host yourself

**Use this when:** The hours that matter already live on a CalDAV server, and customers should not be offered that time.

**You need:** This App added under **Calendar sources** on your profile. See [Editing your profile](/docs/profile/editing-your-profile#calendar-sources).

Hacado reads busy time from the calendar you selected, not from every calendar on the server.

### Write bookings onto that server

**Use this when:** Appointments made in Hacado should appear on the CalDAV calendar, and follow later changes.

**You need:** [Calendar Writer](/docs/apps/calendar-writer) added, with this CalDAV copy chosen as the calendar it writes to. The server must allow creating and updating events. A read-only calendar can still supply busy time, but Writer cannot change it.

## Troubleshooting

**Fetch says it failed.** The address is wrong, the server is down, or the username or password was rejected. Copy the address again from the provider, including `https://`. A server that only answers inside an office network will fail from Hacado.

**iCloud says the sign-in is wrong.** Use the Apple Account email address as **Username**, and the app-specific password as **Password**, not your normal Apple Account password. If you changed your Apple Account password recently, create a new app-specific password. See [Connect an iCloud calendar](/docs/how-to-guides/calendars/connect-icloud-calendar).

**The status says Calendar "…" was not found or Calendar name was not set.** The saved calendar is no longer on the server, or the list was never fetched. Fetch again and pick a name from the list.

**Customers can still book over an event on the server.** This copy is not a **Calendar source** on your profile, or the event is on a different calendar than the one in **Calendar**.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On the **Member** tab, click **Disconnect app** on this CalDAV card.
3. Confirm **Disconnect**.

### What changes afterward

- Hacado stops reading that calendar and drops the stored server address and password for this copy.
- [Calendar Writer](/docs/apps/calendar-writer) can no longer write to it. Pick another calendar there if bookings should keep leaving Hacado.
- Events already stored on the server stay there. Change the password at the server if you shared an app password only for this connection.
