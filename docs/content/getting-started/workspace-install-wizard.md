---
description: Walk through first-time setup, from importing your business to the ready screen.
---

# Set up your workspace

After checkout, Hacado opens a short setup. A bar at the top shows where you are: **Import**, **Business**, **Services**, **Schedule**, **Connect**, **Payments**, **Website**, then **Done**.

You can close the browser and come back later. Use the same browser, and your answers are still there.

## Before you start

- You have created an account and finished checkout.

## Import from other platforms

If your business is listed on Booksy, GlossGenius, Setmore, or Fresha, you can use its public page to fill in some of your setup. You can also skip this step and enter your details yourself.

This step does not import your customer list. After setup, you can import customers from **Customers → Import CSV**. See [Importing customers](/docs/customers/importing-customers).

![The import step showing Booksy, GlossGenius, Setmore, and Fresha options](/img/getting-started/import.png)

1. Choose the platform where your business is listed.
2. Paste the link to your public business page in the dialog, then click the import button.
3. Wait for the import to finish. You cannot continue while it is running.
4. Read the result, then click **Continue**. If the link cannot be read, check it and try again, or close the dialog and click **Skip**.

Hacado imports available business details, a logo, working hours, and services, including their groups and variants. It also copies up to 10 available photos to your media library and tells you if any photos could not be imported. What comes across depends on what is available on your public page. If the page does not specify a country or currency, Hacado defaults the missing field to the United States or USD; check these on the Business step.

Review the imported information on the following steps. Check the business details, service names, groups, durations, prices, and working hours. Descriptions are optional; check any variable prices before continuing.

![Successful import result](/img/getting-started/import-success.png)

To undo the import before saving your business details, click **Discard import**. This restores the setup values you had before the import. Photos already copied remain in your media library. If you have already moved to the Business step, click **Back** to return to the import result.

## Business

This step is how customers recognize you. The name, language, and prices on your booking page start here.

![Business details, with the name, industry, and booking address filled in](/img/getting-started/business.png)

1. Type your **Business or brand name**. This is the name customers see.
2. Add a **Logo** if you have one. Click **Select** and choose a picture. You can skip this.
3. Check **Public booking address**. Hacado fills this in from your business name. It is the short name in your Hacado web address. Change it if you want a different one. Wait until you see **This address is available.**
4. Choose an **Industry**. Hacado uses this to suggest services and a website layout.
5. Choose your **Timezone**. Appointments and reminders use this clock.
6. Choose the **Website language** customers will read.
7. Choose your **Country** and **Currency**. Prices use this currency.
8. A street address is optional. Fill it in only if you want a location on the business. You can look one up with **Find address**, or type it yourself.
9. Add or review the **About your business** description.
10. Click **Continue**.

## Services

A service is something a customer can book, such as a portrait session or a consultation. You need at least one before you can go on.

![A portrait session filled in on the services step](/img/getting-started/services.png)

**From template** opens a dialog. Pick the kind of work you do, then pick a service. Each card shows a short description, how long it takes, and a starting price.

![Photographer templates in the service dialog](/img/getting-started/service-template.png)

1. Click **From template** to start from a ready-made service, or **Custom service** to start with a blank one.
2. If you use a template, pick the kind of work you do, then pick a service. Hacado fills in a name and a description. You can change both.
3. Read the form before you continue. The name, description, price, and length on this form are what customers will see. Imported services appear here too. You can leave a description empty.
4. Optionally, enter a **Group** for each service. Services with the same group name appear together in your public catalog. You can edit imported group names.
5. Under **Pricing**, choose **Fixed total** for one price for the whole visit, or **Per hour** if you charge by the hour.
6. Set **Duration** in hours and minutes.
7. Set the price, or leave it empty if you do not want to set one yet. Check prices for imported services, especially when the original price varies.
8. Click **Continue**.

Hacado shows **Services saved to your booking flow**. If you come back to this step and continue again, the services from this step are replaced with what is on the form now.

### Good to know

The price on a template card and the price on the form are not always the same. Trust the form.

You can add more services later from the dashboard.

## Schedule

This is when customers are allowed to book you. If you imported working hours, review them here. Otherwise, Hacado starts with Monday through Friday, 9:00 AM to 5:00 PM. Saturday and Sunday have no hours, so customers cannot book those days.

![Monday through Wednesday set to 9:00 AM-5:00 PM](/img/getting-started/schedule.png)

1. Open a day if it is closed.
2. Click **Edit** to change the start or end time.
3. Click **Add Shift** if you work two separate blocks in one day, such as a morning and an evening.
4. Click the red **X** to remove a shift. A day with no shifts is a day off.
5. Click **Continue**.

You can change these hours later under **Settings → Schedule**. If your hours change from week to week, install [Weekly schedule](/docs/apps/weekly-schedule) later from **Apps**.

## Connect

This step links a calendar and turns on extra tools. Nothing here is required. You can leave it as it is and still finish setup.

![Calendar choices, with none connected](/img/getting-started/connect.png)

Calendars:

- **Google Calendar** and **Outlook** can add bookings to that calendar and read times when you are already busy.
- **ICS Feed** reads a calendar link from another app. It is usually one-way: Hacado can see busy times, but it does not write bookings back.
- **CalDAV Calendar** connects a calendar that uses a server address and a login.

Click **Connect** on the one you use, and follow the prompts. Skip them all if you do not want a calendar yet.

**How should we deliver bookings to your calendar?** starts on **Do not send bookings to my calendar**. The other choices are:

- **Send bookings to my calendar by email**, which emails you a calendar file you can open.
- **Write bookings to my calendar directly**, which needs Google, Outlook, or CalDAV connected first.

Further down, **Optional apps** are switches. They start off. Turn one on only if you want it now:

- **Customer Appointment Updates** emails or texts customers when a booking is made or changed.
- **Customer package emails** emails customers about prepaid packages.
- **Appointment Reminders** sends a reminder before the visit, and can also send a follow-up after.
- **Waitlist** lets customers ask to be told when a full time opens up.
- **Blog**, **Forms**, and **Gift Card Studio** add those tools to your site.
- **My account** lets customers sign in to see and change their own bookings. After setup, this is the [My Cabinet](/docs/apps/my-cabinet) app.

Click **Continue**. You can change all of this later under **Apps**. See [Apps](/docs/apps/overview).

## Payments

This step decides how a new booking is confirmed, and whether the customer pays online.

![All payment switches on, with PayPal, Square, and Stripe not connected yet](/img/getting-started/payments.png)

1. Leave **Accept online payments** off if customers will pay you another way. Turn it on to connect **PayPal**, **Square**, or **Stripe**. You connect one. **Continue** stays off until one of them is connected. See [PayPal](/docs/apps/paypal), [Square](/docs/apps/square), and [Stripe](/docs/apps/stripe).
2. With online payments on, **Require a deposit** appears. Turn it on to ask for part of the price up front, then set the percentage.
3. Leave **Auto-confirm bookings** off if you want to approve each request yourself. Turn it on if a booking should be confirmed as soon as the customer sends it.
4. **Allow cancellations and reschedules** starts on, so customers can change a booking themselves. You can set time limits and fees later.
5. Click **Continue**.

## Website

Hacado gives you a starter website. You can change the words and pictures later.

![A suggested website layout, with Use this design](/img/getting-started/website.png)

1. Look at the layout under **Suggested for you**.
2. If you want a different look, scroll to **Browse all designs** and open a group, such as photography or salon.
3. Click **Use this design** on the layout you want.
4. Click **Finish setup**.

Hacado then builds the page. Wait on this screen. A spinner is not the last step.

## Done

Stop when you see **Your Hacado is ready**.

![The setup finished](/img/getting-started/ready.png)

- **Manage my Hacado** opens the dashboard, where you run the business.
- **View my booking page** opens the page customers use to book.

## What happens next

- [First steps](/docs/first-steps)
- [Settings](/docs/settings)
- [Apps](/docs/apps/overview)
