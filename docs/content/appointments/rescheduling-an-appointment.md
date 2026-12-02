---
description: Move an open appointment to a new date, time, or length, check for clashes, and choose whether the customer is told.
---

# Rescheduling an appointment

Use **Reschedule** to move a pending or confirmed appointment. The service, team member, customer, and price stay the same. Only the date, time, and duration change.

Declined, canceled, and no-show appointments can't be rescheduled. Use [Schedule again](./scheduling-an-appointment#schedule-again) for those.

## Reschedule one

1. Open the appointment.
2. Click **Reschedule** in the header. On a pending appointment, click **...** and choose **Reschedule**.
3. Pick the new **Date & Time**.
4. Change **Duration** if the visit length changes.
5. Decide on **Do not notify customer**.
6. Click **Reschedule**, then **Reschedule** again in the confirmation.

![Reschedule dialog with the new date, duration, the two switches, and a calendar](/img/appointments/reschedule-dialog.png)

The title shows the service and the customer, so you can check you opened the right one.

### Date & Time

Click the field to open the same picker as the scheduling form. Choose a day, set the hour, minutes, and **AM** or **PM**, then click **Done**. See [Scheduling an appointment](./scheduling-an-appointment#date--time).

The calendar on the right moves to the new week and shows the appointment in its new place among your other bookings. Shaded green is your working hours.

### Duration

Starts with the current length. Change the hours and minutes if the visit now takes longer or shorter. It must be at least one minute and no more than ten days.

### Do not notify customer

Leave it off to tell the customer about the new time, as long as the [Customer Appointment Updates](/docs/apps/customer-appointment-updates) app is on. Turn it on to move the visit quietly, for example after you agreed the change on the phone.

### Confirm overlap

This switch only shows up when the new time clashes with another appointment. A visit that ends exactly when the next one starts counts as a clash, so back-to-back bookings ask for it too.

The **Reschedule** button stays grey until you turn the switch on. Changing the date, time, or duration turns it off again, so set the time first and turn this on last.

### Confirm

Click **Reschedule**. A last question appears: **Are you absolutely sure?** with the note **This action cannot be undone. This will reschedule this appointment.**

![Are you absolutely sure confirmation with Cancel and Reschedule](/img/appointments/reschedule-confirm.png)

Click **Reschedule** to finish, or **Cancel** to go back to the form. Hacado then shows **Appointment was successfully rescheduled.**

## What happens next

- The header, **Details**, and calendar show the new time.
- **History** adds a **Rescheduled** entry with the old and new date and time.

![History showing a Rescheduled entry with the old and new date and time](/img/appointments/history-tab.png)

- The customer gets a message about the new time when the update app is on and you left **Do not notify customer** off. See [Statuses and notifications](./statuses-and-notifications).
- A confirmed appointment stays confirmed.

## Troubleshooting

### The Reschedule button is grey

The new time clashes with another appointment. Turn on **Confirm overlap**, or pick a time that doesn't touch another booking. If you changed the time after turning the switch on, turn it on again.

### Good to know

- Customers can also reschedule from your booking site when your settings allow it. See [Reschedules in appointment settings](/docs/settings/appointments#reschedules).
- To change the service, price, or note as well, use [Edit](./editing-an-appointment).
