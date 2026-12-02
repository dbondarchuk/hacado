---
description: Book a customer yourself - choose the service, time, and team member, fill in the customer, and decide whether the booking is confirmed.
---

# Scheduling an appointment

Use this when a customer books by phone, walks in, or asks you to add a visit for them. The booking lands on your calendar, and the customer is added to [Customers](/docs/customers) if they are new.

## Before you start

- Add at least one service. See [Services](/docs/catalog/services).
- Know the customer's name, email, and phone. All three are required.

## Schedule one

1. Open **Appointments** and click **Schedule appointment**.
2. Fill in the form on the left. Each field is explained below.
3. Click **Schedule appointment** in the bar at the bottom.

The form opens with no customer chosen. Fields that still need an answer show a red message, and the bar says **Please fix the errors before saving**.

![New appointment form with required fields marked in red and the calendar on the right](/img/appointments/new-appointment-form-desktop.png)

The calendar on the right shows the days around the time you picked, so you can see who else is booked. The appointment you are scheduling appears there as an outlined block and moves when you change the time.

When the booking is saved, Hacado shows **Appointment was successfully scheduled** and opens the new appointment. See [Working with an appointment](./working-with-an-appointment).

## The fields

### Appointment type

Click the field and pick a service. Type in the box to search. Each choice shows its length and price. A service with a flexible length shows **Custom** and a price per hour.

![Appointment type list showing each service with its length and price](/img/appointments/form-service-menu.png)

### Date & Time

Click the field to open the picker. It starts on the current date and time.

![Date picker with the month calendar and the time field](/img/appointments/form-date-picker.png)

1. Click a day on the calendar. Use the arrows to change month.
2. Click the time field under the calendar to open the time lists.
3. Choose the hour, the minutes, and **AM** or **PM**.
4. Click **Done**.

![Time lists with hours, minutes in five-minute steps, and AM and PM](/img/appointments/form-time-list.png)

The calendar on the right shades your working hours, so you can see whether the time you picked falls inside them.

### Addons

Optional. Pick one or more add-ons for the service. They add to the duration and the price.

### Assign to

The team member who will do the visit. The calendar on the right shows that person's schedule, so change this first if you want to check someone else's day.

### Customer

Optional. Click **Select customer** to pick someone you already have. Name, email, and phone fill in for you. Click the **X** next to the field to clear the choice.

If the customer is new, leave this empty and type their name, email, and phone below. Hacado adds them to **Customers**, or matches them to an existing profile. See [How customers are created](/docs/customers/how-customers-are-created).

### Package

Optional. The field stays grey and says **Select customer, service, and staff first** until you have chosen all three. After that, you can pick one of the customer's packages that covers this service. The price becomes zero, add-ons and promo codes are cleared, and a line under the field shows how many credits are left.

### Name, Email, and Phone

All three are required. They are the details the appointment is booked under. Phone has a country picker.

If your workspace sends text messages, a checkbox under **Phone** asks for the customer's consent to be texted. Tick it only when the customer has agreed.

### Discount

Optional. Click **Select promo code** and pick one of your active promo codes. The price drops by the discount. Click the **X** to remove it. See [Discounts](/docs/catalog/discounts).

### Duration and Price

**Duration** and **Price** fill in from the service, the add-ons, the team member, and the promo code. Change them when this booking is different. Click the **X** next to **Price** to clear it.

### Note

Optional. A note about this appointment. It shows on the **Details** tab, where you can keep editing it.

### Confirm appointment

This switch is on when the form opens, which makes the booking **Confirmed** straight away. Turn it off to save the booking as **Pending**, then confirm it later. See [Confirming, declining, and canceling](./confirming-declining-and-canceling).

![Confirm appointment and Confirm overlap switches at the bottom of the form](/img/appointments/form-confirm-switches.png)

### Confirm overlap

This switch only appears when the time you picked overlaps or touches another appointment. It is required. Turn it on to say you know about the clash. The **Schedule appointment** button stays grey until you do.

Changing the date, time, or duration turns the switch off again, so turn it on last.

### Member not assigned

If the team member you chose isn't assigned to the service or one of the add-ons, Hacado opens a **Member not assigned** message and shows a checkbox, **I acknowledge this member is not assigned**. It lists what isn't assigned. The base price and duration are used, so check them before you schedule. Tick the box to continue.

## Schedule again

Use **Schedule again** to book the same customer for the same service another time.

1. Open the appointment.
2. Click **...** in the top right, then **Schedule again**.

![Form opened from Schedule again with the service, time, team member, and customer filled in](/img/appointments/schedule-again-form.png)

The form opens with the service, team member, and customer already filled in. The customer is locked, so you can't swap them. The date starts on the original day. Pick a new date and time, then schedule it as usual.

**Schedule again** is not available on a declined, canceled, or no-show appointment. Open the customer instead, or schedule a new appointment and pick the customer.

## On a phone

On a phone the form is one column. The fields, the switches, and the bottom bar work the same way. **Discard** and **Schedule appointment** stay at the bottom of the screen while you scroll.

![New appointment form on a phone](/img/appointments/new-appointment-form-mobile.png)

## Troubleshooting

### The Schedule appointment button is grey

Scroll up and look for red messages. Name, email, phone, and a valid duration are required. If **Confirm overlap** or **I acknowledge this member is not assigned** is on the form, turn it on or tick it.

### Hacado says there was a problem with my request

Check that your subscription is active. When a subscription payment is past due, Hacado blocks new bookings and changes until it is paid. Try again afterward.

### Good to know

- A new booking sends the customer a message only when the [Customer Appointment Updates](/docs/apps/customer-appointment-updates) app is on. See [Statuses and notifications](./statuses-and-notifications).
- Pick the customer from the list whenever you can. It keeps their history on one profile.

## What happens next

- [Take a payment or add a note](./working-with-an-appointment)
- [Move it to another time](./rescheduling-an-appointment)
