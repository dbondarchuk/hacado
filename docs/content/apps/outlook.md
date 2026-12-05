---
description: Read busy time from Outlook, send mail through Microsoft 365, add a Teams link, and accept bookings written by Calendar Writer.
---

# Outlook

**Outlook** connects one person's Microsoft account to Hacado. Hacado can treat that account's calendar as busy, send email through it, create a Microsoft Teams link for a virtual appointment, and write bookings onto the calendar when [Calendar Writer](/docs/apps/calendar-writer) is pointed at this App.

Connecting Outlook on its own does not put new bookings on the calendar. That write step is [Calendar Writer](/docs/apps/calendar-writer).

## At a glance

| Question | Answer |
| --- | --- |
| Minimum plan | Free |
| Belongs to | Member. Each person connects their own Microsoft account. |
| Who can add or remove it | Any role: Owner, Admin, Coordinator, or Staff |
| Copies | More than one per person |
| Outside account | A Microsoft account with a mailbox and calendar, such as Microsoft 365 or Outlook.com |
| Scopes | [Calendar source](/docs/apps/scopes-and-events), [Calendar store](/docs/apps/scopes-and-events), [Email](/docs/apps/scopes-and-events), [Meeting URL provider](/docs/apps/scopes-and-events) |
| Subscribed events | None |

It is listed under the **Member** tab of **Installed apps**. See [Plans and permissions](/docs/apps/plans-and-permissions).

## What each scope is for

| Scope | What Hacado does with it |
| --- | --- |
| **Calendar source** | Reads events on the connected account's calendar and treats that time as busy. |
| **Calendar store** | Lets [Calendar Writer](/docs/apps/calendar-writer) add, update, and delete the appointment on that calendar. |
| **Email** | Sends Hacado email through this mailbox when you pick it as the email sender. A calendar invitation can go out as an `.ics` attachment. |
| **Meeting URL provider** | Creates a Microsoft Teams meeting for a virtual appointment, including the join link and the meeting id. A passcode is included when Microsoft returns one. |

There is no calendar picker. This copy uses the calendar of the account you signed in with.

## Adding the App

1. Open **Apps**, then **Store**.
2. Open **Outlook** and click **Add app**.
3. Click **Connect with Outlook**. A Microsoft sign-in window opens. Allow pop-ups if it does not.
4. Sign in with the account whose calendar and mailbox you want, and approve every permission. If a permission is missing, the App fails with **App was not given required scopes** or **Authorization result does not contain enough scopes**.
5. When Hacado asks **Use this app for these targets?**, tick the jobs you want and click **Apply selected**.

| Target | Tick it when |
| --- | --- |
| **Calendar sources** | This calendar should block bookable time. |
| **Email sending** | Hacado email should come from this mailbox. You can also choose it later under **Apps → Default apps → Email sender**. |
| **Meeting URL provider** | Virtual appointments for you should get a Teams link. |

A work account can stop on an admin-approval screen. That is Microsoft, not Hacado. Ask the person who manages Microsoft 365 to allow the app, then connect again. See [Apps troubleshooting](/docs/apps/troubleshooting).

### Good to know

- Company rules such as Conditional Access can block the sign-in even when the password is right.
- **Reconnect Outlook** from **Update app** when the status is **Connection failed** or the refresh token is missing. The status **Error refreshing access token** means the saved sign-in can no longer be renewed.
- Email from this App only goes out when it is the **Email sender** under [Default apps](/docs/apps/overview). A member connection can still be the sender for the workspace if you apply **Email sending**.

## Changing settings

Open **Apps → Installed apps**, on the **Member** tab, and click **Update app**.

The window has one action: **Connect with Outlook** while it is new, and **Reconnect Outlook** after it is connected. Reconnecting replaces the Microsoft sign-in. There is no list of calendars to pick from.

## Usage

### Keep Outlook meetings off the booking page

**Use this when:** Time that is already on this Outlook calendar should not be offered to customers.

**You need:** This App added under **Calendar sources** on your profile. See [Editing your profile](/docs/profile/editing-your-profile#calendar-sources).

### Send Hacado email from this mailbox

**Use this when:** Confirmations and other Hacado mail should come from the Microsoft address you connected.

**You need:** This App chosen as **Email sender** under **Apps → Default apps**. See [Default apps](/docs/apps/overview).

If sending fails, the App can show **Error sending email**. Check that the mailbox is allowed to send, then reconnect.

### Add a Teams link to a virtual appointment

**Use this when:** The visit is online and the customer should join in Teams.

**You need:**

- This App set as your **Meeting app** on your profile. See [Editing your profile](/docs/profile/editing-your-profile#meeting-url-provider).
- The service turned on as a **Virtual appointment**. See [Creating a new service](/docs/catalog/services/creating-a-new-service#virtual-appointment).
- The Microsoft account allowed to create online meetings. If it is not, Hacado shows **Failed to get meeting URL for appointment**.

### Put the booking on the Outlook calendar

**Use this when:** The appointment should appear in Outlook and follow changes made in Hacado.

**You need:** [Calendar Writer](/docs/apps/calendar-writer) added, with this Outlook copy chosen as the calendar it writes to.

## Troubleshooting

**The status says the app was not given required scopes, or the authorization result does not contain enough scopes.** A permission was left off, or Microsoft did not return a refresh token. Reconnect and accept every permission. If the work account needs admin approval, finish that first.

**The status says Failed to get user email or Authorization result does not contain account information.** Microsoft signed you in but did not return the mailbox. Reconnect with an account that has mail and a calendar.

**The status says Error refreshing access token.** The saved sign-in expired and could not be renewed. Click **Reconnect Outlook**.

**The status says Error getting busy times from Outlook.** Hacado could not read the calendar. Reconnect, and confirm the account still has a calendar.

**Customers can still book over an Outlook meeting.** This copy is not one of your **Calendar sources**, or the meeting is on a different mailbox than the one you connected.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. On the **Member** tab, click **Disconnect app** on this Outlook card.
3. Confirm **Disconnect**.

### What changes afterward

- Hacado stops reading busy time from that calendar.
- If this copy was the **Email sender**, mail stops until you pick another sender under **Default apps**. Hacado's own sender is **Use default email sender**.
- New virtual appointments no longer get a Teams link from this copy.
- [Calendar Writer](/docs/apps/calendar-writer) can no longer write to this copy.
- Events already on the mailbox stay until someone deletes them in Outlook. A Microsoft admin can also revoke Hacado for the organization.
