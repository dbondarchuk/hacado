---
description: Accept a pending request, or close an appointment as declined, canceled, or a no-show, with an optional refund and without notifying the customer.
---

# Confirming, declining, and canceling

Every appointment starts as **Pending** or **Confirmed**. These steps move it forward, or close it.

## Confirm a pending appointment

A booking is **Pending** when a customer asked for a time and you haven't answered. This happens when **Auto confirm appointments** is off, or when you scheduled the appointment with **Confirm appointment** switched off.

Confirm it from any of these places:

- The **Confirm** button in the header of the appointment.
- The **Confirm** button at the bottom of the **Details** tab.
- **...** on the appointment row in the list, then **Confirm**.
- The **Pending Appointments** tab on the dashboard. See [Get to know your dashboard](/docs/first-steps/dashboard).

![Pending appointment with Confirm in the header](/img/appointments/detail-header-pending.png)

1. Open the appointment.
2. Click **Confirm**.

The status changes to **Confirmed** straight away. Hacado doesn't ask you to confirm the click. If the [Customer Appointment Updates](/docs/apps/customer-appointment-updates) app is on, the customer gets their confirmation message.

If you don't want to accept the request, use **Decline** instead.

## Decline, cancel, or record a no-show

All three use the same dialog. They close the appointment and keep it in your records.

1. Open the appointment.
2. Click **Decline** at the bottom of the **Details** tab, or open **...** and choose **Decline**.
3. Choose a **Reason**.
4. Decide on **Do not notify customer**.
5. Click the red button at the bottom right. When the appointment has refundable payments there are two. See [Refunding payments](#refunding-payments).

![Decline appointment dialog with the appointment details, the reason, and the notify switch](/img/appointments/decline-dialog.png)

The top of the dialog repeats the customer, service, and date, so you can check you have the right appointment.

### Reason

| Reason | Status afterward | Use it when |
| --- | --- | --- |
| **Declined by you** | Declined | You are turning a request down, or you are calling off a visit. |
| **Canceled by customer** | Canceled | The customer told you they can't come. |
| **Customer no-show** | No-show | The customer didn't turn up. |

The title, the sentence under it, and the red button change with the reason you pick.

![Cancel appointment dialog with Canceled by customer selected](/img/appointments/cancel-dialog.png)

![Record no-show dialog with Customer no-show selected](/img/appointments/no-show-dialog.png)

| Reason | Title | Red button |
| --- | --- | --- |
| **Declined by you** | **Decline appointment** | **Decline** |
| **Canceled by customer** | **Cancel appointment** | **Cancel** |
| **Customer no-show** | **Record no-show** | **Record no-show** |

You can't undo any of these. The dialog says **This action cannot be undone.** Click **Cancel** next to the red button to leave the appointment as it is.

### Do not notify customer

Leave this off and the customer is told about the change, as long as the [Customer Appointment Updates](/docs/apps/customer-appointment-updates) app is on. Turn it on to close the appointment without sending anything. Use it for test bookings, duplicates, and visits you settled by phone.

Pick the **Reason** first, then set the switch, and check it again before you click the red button.

### What changes afterward

- The status badge turns to **Declined**, **Canceled**, or **No-show**.
- On the calendar, the block is struck through with a red edge.
- The header keeps only **Send message**. **Reschedule**, **Edit**, **Schedule again**, and **Decline** go away.
- **History** records the old and new status, and who did it.

The customer's payments stay on the **Payments** tab. Closing an appointment doesn't return money on its own. See below.

## Refunding payments

You can also refund from **Financials → Payments** or the appointment **Payments** tab without closing the visit. See [Refunds](/docs/payments/refunds).

When the appointment has payments that can be refunded, the dialog adds a **Refund payments** section under the reason. Each paid payment gets its own card.

A payment can be refunded here when it was paid through a connected payment app, or synced from one, and it is still **Paid** or only partly refunded. Cash and other payments you added by hand aren't listed. Give that money back yourself, then update or remove the payment on the **Payments** tab. See [Working with an appointment](./working-with-an-appointment#payments).

Each card shows:

- How it was paid, and a status badge.
- The **Amount**, and the **Fees** the payment app took.
- The **Transaction ID**, a **Gift card code**, or a **Synced payment** link to **Manage synced payment**, when they apply.
- When it was paid, and its description.
- **Refunded**, when part of it has already been returned.

To refund a payment:

1. Switch on **Refund this payment**. It says **Refund part or all of this payment.**
2. Change **Refund amount** if you want to return only part. It can't go above the **Refundable amount**.
3. Switch on **Refund fees** to add the processing fees to the refund.
4. Repeat for any other payment.
5. Click the refund button. It spells out what it will do, for example **Decline and refund 2 payments for $240.00**, **Cancel and refund payment for $120.00**, or **No-show and refund payment**.

When a payment can be refunded, the dialog has two red buttons. The refund button stays gray until you switch on at least one payment. The plain **Decline**, **Cancel**, or **Record no-show** button closes the appointment without returning any money.

The refunds go out first, then the appointment closes. If a refund fails, Hacado says **One or more refund requests have failed.** Open the **Payments** tab to see which payments were refunded before you try again.

### Good to know

- Nothing is refunded unless you switch **Refund this payment** on. Closing an appointment never returns money by itself.
- **Do not notify customer** applies to the status message. It doesn't change whether the refund happens.

## On a phone

On a phone, open the appointment, tap **...**, and choose **Decline**. The same dialog opens. From the list, tap **...** on the card and choose **Decline**. **Confirm** is in the same menu for a pending appointment.

## What happens next

- [Statuses and notifications](./statuses-and-notifications)
- [Schedule a new visit](./scheduling-an-appointment)
