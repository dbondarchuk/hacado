---
description: Open an appointment and use its header, Details, Payments, Files, Communications, and History tabs, and send the customer a message.
---

# Working with an appointment

Open an appointment to see everything about one visit and to act on it. Click the service name in the [list](./listing-appointments), or click an appointment on any calendar.

The page title is the service name with a status badge. The line under it shows the customer, the date, and the time. Tabs under the title switch between the sections below.

![Appointment header with the status badge, Send message, Reschedule, and the more button](/img/appointments/detail-header.png)

## The header buttons

| Button | What it does |
| --- | --- |
| **Send message** | Opens an email to the customer. See [Send a message](#send-a-message). |
| **Confirm** | Shows on a pending appointment instead of **Reschedule**. Accepts the request. See [Confirming, declining, and canceling](./confirming-declining-and-canceling). |
| **Reschedule** | Moves the visit to a new time. See [Rescheduling an appointment](./rescheduling-an-appointment). |
| **...** | Opens the rest of the actions. |

![The more menu with Schedule again, Edit, and Decline](/img/appointments/detail-actions-menu.png)

The **...** menu has **Schedule again**, **Edit**, and **Decline**. On a pending appointment it also has **Reschedule**, because **Confirm** takes that spot in the header.

![The more menu on a pending appointment with Reschedule added](/img/appointments/detail-actions-menu-pending.png)

Once an appointment is declined, canceled, or a no-show, only **Send message** is left. The rest of the actions are for open appointments.

![Header of a canceled appointment with only Send message](/img/appointments/detail-header-canceled.png)

## Details

**Details** is the first tab. The left side lists the facts. The right side shows a calendar.

![Details tab with date, time, payment, customer, team member, service, and fields](/img/appointments/detail-details-tab.png)

| Section | What it shows |
| --- | --- |
| **Date** and **Time** | When the visit is, and how long it lasts. |
| **Payment** | **Total** is the price, **Paid** is what you have collected, and **Due** is what is left, in red while money is owed. A promo code adds a discount line. A closed appointment shows only **Total** and **Paid**. |
| **Customer** | Name, email, and phone. Click the name to open the profile in [Customers](/docs/customers). |
| **Team member** | Who the visit is assigned to. |
| **Service** | The service, its length, and its price. Selected add-ons are listed under it. Click the service name to open it. |
| **Fields** | The details the booking was made with. |
| **Note** | A free text note for your team. |

Some bookings add more sections below **Fields**:

- **Package** shows the package the visit used and the credits it took, with a link to the customer's packages.
- **Discount** shows the promo code's name, its code, and the amount taken off.
- **Online meeting information** shows the link, the type, the meeting ID, and the password when an app created an online meeting.

Under the facts, a line says when the booking was requested and in which time zone.

### Note

Type in **Note**, then click anywhere outside the box. The note saves on its own.

### Collect payment and Decline

At the bottom of an open appointment, two buttons sit under the note.

![Note box, the requested at line, Collect payment, and Decline](/img/appointments/detail-note-and-actions.png)

- **Collect payment** shows the amount still due, for example **Collect payment · $220.00**. It opens the same form as **Add payment**. See [Payments](#payments).
- **Decline** closes the appointment. See [Confirming, declining, and canceling](./confirming-declining-and-canceling).
- **Confirm** also shows on a pending appointment.

**Collect payment** is hidden when nothing is due, and when a package covers the visit.

### The calendar

The calendar on the right shows three days around the appointment. The appointment is outlined. Your working hours are shaded green, and other appointments show with the customer and team member.

![Three day calendar with the appointment outlined among other bookings](/img/appointments/detail-calendar.png)

On a declined, canceled, or no-show appointment, the block is struck through and has a red edge.

![Calendar block for a canceled appointment, struck through with a red edge](/img/appointments/calendar-canceled-event.png)

On a closed appointment the **Payment** area shows only **Total** and **Paid**, because nothing more can be collected.

![Total and Paid boxes on a canceled appointment](/img/appointments/payment-summary-canceled.png)

## Payments

The **Payments** tab lists every payment recorded for this appointment. With none yet, it says **No payments** and offers **Add payment**.

![Payments tab with no payments and an Add payment button](/img/appointments/payments-tab-empty.png)

### Add a payment

Use this for money you took outside Hacado, such as cash at the desk.

1. Open the **Payments** tab and click **Add payment**. Or click **Collect payment** on the **Details** tab.
2. Choose the **Method**: **Cash**, **Card**, or **Gift card**. If the [Payment Links](/docs/apps/payment-links) app is installed and a payment processor is connected, **Payment link** also appears here. Payment Links is not installed by default.
3. Enter the **Amount**. From **Collect payment** it starts at the amount due.
4. Choose the **Type**.
5. Check **Paid at**. It starts at the current time.
6. Add a **Description** if you want one.
7. Click **Add new**.

![Add payment form with method, amount, type, paid at, and description](/img/appointments/payments-add-dialog.png)

The **Type** list has **Payment**, **Deposit**, **Reschedule fee**, **Cancellation fee**, **Tips**, and **Other**.

![Type list with Deposit, Reschedule fee, Cancellation fee, Payment, Tips, and Other](/img/appointments/payments-type-menu.png)

The payment shows on the tab with a **Paid** badge, and **Paid** and **Due** on the **Details** tab update.

![A paid cash deposit on the Payments tab](/img/appointments/payments-tab-with-payment.png)

### Change or remove a payment

Click the **...** at the end of a payment. **Update** reopens the form. **Delete** removes the record.

![Payment menu with Update and Delete](/img/appointments/payments-row-menu.png)

Card payments that customers make on your site, and payments synced from a connected payment app, show on this tab too. You can refund those when you close the appointment. See [Confirming, declining, and canceling](./confirming-declining-and-canceling#refunding-payments). For the full Payments section (deposits, Financials, fees), see [Payments](/docs/payments) and [Payments on appointments and customers](/docs/payments/payments-on-appointments-and-customers).

## Files

Use **Files** to keep photos and documents with the appointment.

![Files tab with a drop area and a disabled Upload button](/img/appointments/files-tab.png)

1. Open the **Files** tab.
2. Drag files onto the dashed box, or click it and choose files.
3. Click **Upload**.

**Upload** stays gray until you have chosen a file. To remove a file, use its remove button. Hacado asks **Are you sure that you want to remove this file?** before it deletes it.

## Communications

**Communications** lists the emails and texts sent for this appointment. With none, it says **No communications**. It is the same list you get on [Communication logs](/docs/communications/logs), limited to this visit. A message you send from here shows up in it.

## History

**History** is a log of what happened, newest first. It records who did it: **By member** for your team, **By customer** for the customer.

![History with a reschedule and the creation of the appointment](/img/appointments/history-tab.png)

You will see entries for:

- Creation, with the starting status.
- Status changes, with the old and new status.
- Reschedules, with the old and new date and time.
- Service changes, with the old and new service.
- Payments and refunds, with the amount.

## Send a message

Use **Send message** to email the customer about this appointment.

1. Click **Send message** in the header, or choose it from **...** on a phone.
2. Click **Select template** to start from a saved template. Or write from scratch.
3. Fill in **Email subject**. It is required.
4. Write the message in the editor. Use the blocks panel to add text, images, buttons, and more.
5. Click **Send**.

![Send new message dialog with the subject, the editor, and the Send button](/img/appointments/send-message-dialog.png)

The message goes to the email on the appointment. The editor, the blocks, and templates work as described in [Templates](/docs/communications/templates).

Click **Close** to cancel. If you wrote something, Hacado asks **Are you sure?** because closing throws the message away. Click **Continue** to discard it, or **Cancel** to keep writing.

## On a phone

On a phone the header keeps one **...** button. Tapping it lists everything in one place: **Confirm** (pending only), **Reschedule**, **Schedule again**, **Edit**, **Decline**, and **Send message**. The tabs scroll sideways.

![Appointment on a phone with the status, tabs, and the details](/img/appointments/appointment-detail-mobile.png)

![The phone menu with Confirm, Reschedule, Schedule again, Edit, Decline, and Send message](/img/appointments/detail-actions-menu-mobile.png)

### Good to know

- Rescheduling, editing, and declining are only available to people allowed to update that appointment. If you only see read-only details and **Schedule again**, your role does not cover this appointment.
- **Add payment** and **Collect payment** record an in-store payment. Use them for money you have already taken.
