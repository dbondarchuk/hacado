---
description: Connect an iCloud calendar to Hacado with CalDAV, an app-specific password, and the calendar that should block or receive bookings.
---

# Connect an iCloud calendar

Use this guide when your calendar lives in **iCloud**, for example an account that signs in with an `@icloud.com` address. Hacado connects to iCloud through the **[CalDAV Calendar](/docs/apps/caldav)** App. After that, Hacado can treat events on the calendar you pick as busy, and [Calendar Writer](/docs/apps/calendar-writer) can put new bookings onto that calendar.

Apple does not let CalDAV apps sign in with your normal Apple Account password. You create a separate **app-specific password** for Hacado.

## Before you start

- Your Apple Account must use two-factor authentication. Apple requires it before you can create an app-specific password. See [Sign in to apps with your Apple Account using app-specific passwords](https://support.apple.com/en-us/102654).
- Have the Apple Account email address you sign in to iCloud with. That is the **Username** for Hacado.
- Decide whether this calendar should only block bookable time, or also receive bookings written by Calendar Writer. Receiving bookings needs a calendar that allows creating and updating events.

## Create the app-specific password

1. Open [account.apple.com](https://account.apple.com) and sign in.
2. In **Sign-In and Security**, select **App-Specific Passwords**.
3. Select **Generate an app-specific password**. Give it a name you will recognize, such as `Hacado`, then follow the steps on the screen.
4. Copy the password Apple shows you. You need it in the next part.

## Connect it in Hacado

1. Open **Apps**, then **Store**, and open **CalDAV Calendar**.

![CalDAV Calendar on the store page](/img/how-to-guides/calendars/caldav-store.png)

2. Click **Add app**.
3. Fill in the fields:

| Field | Enter |
| --- | --- |
| **CalDAV Server** | `https://caldav.icloud.com` |
| **Username** | Your Apple Account email address |
| **Password** | The app-specific password from the previous part. Not your Apple Account password. |
| **Calendar** | Leave empty until you fetch the list |

![The CalDAV form filled for iCloud, with the server address and username ready](/img/how-to-guides/calendars/icloud-caldav-form.png)

4. Click **Fetch**. Hacado signs in to iCloud and fills **Calendar** with your iCloud calendars.
5. Open **Calendar** and choose the calendar that should block bookable time, or receive bookings.
6. Click **Connect with CalDAV Calendar**. The status reads **Successfully fetched** with your calendar's name, then **calendar**.
7. When Hacado asks **Use this app for these targets?**, tick **Calendar sources** if this calendar should block bookable time, then click **Apply selected**.

The App is listed under **Apps → Installed apps**, on the **Member** tab.

### Good to know

- **Username** is the email address, not your name or your Apple ID number.
- If you lose the app-specific password, create a new one on the same Apple page, then enter it in Hacado and connect again.
- Apple allows up to 25 active app-specific passwords. Revoke unused ones on the same page.
- Changing your Apple Account password revokes every app-specific password. Hacado then stops connecting until you create a new one and reconnect.

## Put Hacado bookings onto iCloud

Connecting CalDAV alone does not copy new bookings into iCloud. It only reads busy time from the calendar you picked.

To write appointments onto iCloud:

1. Keep this CalDAV copy connected.
2. Add **[Calendar Writer](/docs/apps/calendar-writer)**.
3. Under **Calendar storage**, choose this iCloud CalDAV copy.
4. Click **Add Calendar Writer**.

New appointments then create events on that iCloud calendar. Reschedules update them. Cancellations remove them.

## Troubleshooting

### Fetch says it failed

**What you might see:** A message like **Failed to fetch calendars from https://caldav.icloud.com**.

**Try this:**

- Confirm **CalDAV Server** is exactly `https://caldav.icloud.com`.
- Confirm **Username** is the Apple Account email address.
- Confirm **Password** is an app-specific password, not your normal Apple Account password.
- If you changed your Apple Account password recently, create a new app-specific password and try again.

### Customers can still book over an iCloud event

**What you might see:** Something is busy on iCloud, but the booking page still offers that time.

**Try this:** Open your profile and confirm this CalDAV copy is under **Calendar sources**. Also confirm the event is on the same calendar you selected in **Calendar**, not on a different iCloud calendar. See [Editing your profile](/docs/profile/editing-your-profile#calendar-sources).

### Bookings never appear in iCloud

**What you might see:** Busy time works, but new Hacado appointments do not show up in the Calendar app on your phone or Mac.

**Try this:** Add [Calendar Writer](/docs/apps/calendar-writer) and point **Calendar storage** at this CalDAV copy. CalDAV by itself does not write bookings.

## Related

- [CalDAV Calendar](/docs/apps/caldav) - the App this guide uses, including other CalDAV servers
- [Calendar Writer](/docs/apps/calendar-writer) - writes bookings onto the iCloud calendar
- [Google Calendar](/docs/apps/google-calendar) and [Outlook](/docs/apps/outlook) - if your calendar is not on iCloud
