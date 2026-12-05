---
description: When Hacado asks for your password or a verification code before a sensitive change can finish.
---

# Confirm it's you

Some actions in Hacado ask you to prove who you are again before they finish. A window titled **Confirm it's you** opens. You enter your **password**, or a **verification code** sent to your email. Nothing is saved until you confirm.

![Confirm it's you dialog with a password field](/img/profile/confirm-its-you-dialog.png)

This is separate from changing your email, phone, or password on your profile. Those steps have their own dialogs. See [Security and sign-in](./security-and-sign-in).

## Why we ask

Signing in once is enough for everyday work. A few actions can move money, change where payments go, point your site at a different domain, or send visitor traffic and booking data to a new address. Those changes should not go through on a session alone — for example if someone walks up to an open laptop, or a shared device is still signed in.

**Confirm it's you** checks that the person at the keyboard still knows your password or can open your email. That makes stolen or borrowed access much harder to use for the highest-impact settings, without slowing down the rest of the dashboard.

## How it works

1. You start a protected action, such as disconnecting a payment App or changing your custom domain.
2. Hacado opens **Confirm it's you**.
3. Enter the password for the account you signed in with, then click **Confirm**.
4. If your account uses a one-time code instead, click **Send code**, enter the code from your email, then click **Confirm**.

If you cancel, the change does not apply.

### Good to know

- Use the same password you use to sign in with email. If you only signed up with Google or Microsoft and have never set a password, open [Security and sign-in](./security-and-sign-in#set-a-password) and choose **Set password**, or use the email code when Hacado offers it.
- A short-lived approval can cover more than one related step. You may not see the window again until that approval ends.
- Owners and Admins usually see this for company settings. Staff who cannot run the action will not see the window for it.

## Where you may see it

### Payments and money

| Action | Where |
| --- | --- |
| Refund a payment | [Refunds](/docs/payments/refunds) |
| Change or clear the default **Payment processor** | [Apps](/docs/apps/overview#default-apps) → **Default apps** |
| Disconnect **Stripe**, **Square**, or **PayPal** | That App's guide under **Removing the App** |
| Reconnect **Stripe** or **Square** | [Stripe](/docs/apps/stripe#changing-settings), [Square](/docs/apps/square#changing-settings) |
| Connect or save PayPal Client ID and secret | [PayPal](/docs/apps/paypal) |

### Your web address

| Action | Where |
| --- | --- |
| Connect or disconnect a custom domain | [Brand](/docs/settings/brand#your-hacado-address), [Connect your own domain](/docs/how-to-guides/domains/connect-your-own-domain#disconnect-or-change-the-domain) |

### Apps that point at a URL or run scripts

Hacado asks again when you **set or change** the saved address (or when you **Save** Custom Scripts). Updating other fields without changing the URL usually does not ask.

| App | When |
| --- | --- |
| [Webhooks](/docs/apps/webhooks#changing-settings) | You change **Webhook URL** |
| [ICS Feed](/docs/apps/ics-feed#changing-settings) | You change **ICS link** |
| [CalDAV Calendar](/docs/apps/caldav#changing-settings) | You change the server address |
| [URL Busy Events](/docs/apps/url-busy-events#changing-settings) | You change the busy-events URL |
| [URL Schedule Provider](/docs/apps/url-schedule-provider#changing-settings) | You change the schedule URL |
| [Custom Scripts](/docs/apps/custom-scripts) | You click **Save** on the scripts list |

Each of those guides also has a short **Confirm it's you** note in the section where the action lives.
