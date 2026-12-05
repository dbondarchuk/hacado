---
description: What Pending, Confirmed, Declined, Canceled, and No-show mean, how an appointment moves between them, and who gets a message at each step.
---

# Statuses and notifications

Every appointment has one status. It shows as a badge in the [list](./listing-appointments), in the header of the appointment, and in the Details card.

## The statuses

| Status | Meaning | How it gets there |
| --- | --- | --- |
| **Pending** | A request is waiting for your answer. | A customer booked while **Auto confirm appointments** is off, or you scheduled it with **Confirm appointment** off. |
| **Confirmed** | The booking is accepted and on your calendar. | **Auto confirm appointments** is on, you clicked **Confirm**, or you scheduled it with **Confirm appointment** on. |
| **Declined** | You turned it down or called it off. | **Declined by you** in the decline dialog. |
| **Canceled** | The customer canceled. | **Canceled by customer** in the decline dialog, or the customer used the manage link in their confirmation or reminder. If [My Cabinet](/docs/apps/my-cabinet) is installed, that link opens My Cabinet. Otherwise it opens a page that includes a modify-appointment block. |
| **No-show** | The customer didn't come. | **Customer no-show** in the decline dialog. |

Declined, canceled, and no-show are **closed**. A closed appointment can't be rescheduled, edited, or declined again. It keeps its details, payments, files, and history, and you can still send a message from it.

## How an appointment moves

```text
Pending ──Confirm──▶ Confirmed
   │                    │
   └──── Decline ───────┴──▶ Declined, Canceled, or No-show
```

- Rescheduling doesn't change the status. Editing changes it only when you turn on **Confirm appointment** on a pending one.
- Hacado has no action to reopen a closed appointment. To book the customer again, [schedule a new appointment](./scheduling-an-appointment).

See [Confirming, declining, and canceling](./confirming-declining-and-canceling) for the steps.

## Customers: messages about their booking

Customers hear about their booking from the [Customer Appointment Updates](/docs/apps/customer-appointment-updates) app. Install it, then for each event choose email, text, or both. The events are:

- Pending, when a request comes in.
- Confirmed.
- Declined.
- Canceled.
- No-show.
- Rescheduled.

You can always write a message yourself with [Send message](./working-with-an-appointment#send-a-message).

Text messages also need text messaging turned on and the customer's consent. When you schedule an appointment for a customer, the form shows a consent checkbox under **Phone**. See [Text messaging](/docs/settings/text-messaging).

### Skip a message

Three actions have a **Do not notify customer** switch:

- [Declining, canceling, or recording a no-show](./confirming-declining-and-canceling#do-not-notify-customer)
- [Rescheduling](./rescheduling-an-appointment#do-not-notify-customer)
- [Editing](./editing-an-appointment#do-not-notify-customer)

Confirming a pending appointment with the **Confirm** button has no switch.

### Reminders

[Appointment Reminders](/docs/apps/appointment-reminders) is a separate app. It sends messages on a schedule, such as the day before a visit. Status messages go out when something changes. Reminders go out on a clock.

## You and your team

- **Pending requests.** A pop-up on the dashboard says how many are waiting, with a **View** button. The sidebar marks **Appointments** with a dot. The **Needs attention** card and the **Pending Appointments** tab list them. See [Get to know your dashboard](/docs/first-steps/dashboard).
- **Alerts about your own bookings.** The [My appointment notifications](/docs/apps/my-appointment-notifications) app emails or texts you when a booking arrives or changes.

## Where you can see what was sent

- **Communications** tab on the appointment lists the messages for that visit. See [Working with an appointment](./working-with-an-appointment#communications).
- [Communication logs](/docs/communications/logs) lists everything Hacado has sent.
- **History** on the appointment records each status change and who made it.

### Good to know

- Closing an appointment is permanent. Check the **Reason** before you click the red button.
- Customers who cancel or reschedule themselves use the manage link in the confirmation and in reminders. If [My Cabinet](/docs/apps/my-cabinet) is installed, they get the richer My Cabinet experience. Otherwise you can add a [modify-appointment block](/docs/website/blocks/modify-appointment-form-simple) to a page, and the manage link opens that page. Your cancellation and reschedule rules still apply. See [Cancellations in appointment settings](/docs/settings/appointments#cancellations).
