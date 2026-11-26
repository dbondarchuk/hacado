---
description: Find, update, clone, and delete the email and text templates your apps send.
---

# Templates

A **template** is custom wording for one customer email or one customer text. Apps send a built-in message by default. Create a template and select it in the app only when you want to override that wording.

Open **Communications → Templates**.

![Communication templates list with search, type filter, and one email template](/img/communications/templates-list.png)

## What the list shows

| Column         | What it is                                        |
| -------------- | ------------------------------------------------- |
| **Name**       | The name you gave the template. Click it to edit. |
| **Type**       | **Email** or **Text message**.                    |
| **Updated at** | When it was last saved.                           |

Search matches the name. **Type** filters the list to **Email** or **Text message**. **Delete selected** removes the checked rows. It stays off until at least one row is checked.

## Row menu

Open the **⋯** menu on a row.

![Row menu with Update, Clone, and Delete](/img/communications/templates-row-menu.png)

- **Update** opens the template.
- **Clone** starts a new template from this one so you can change the copy without editing the original.
- **Delete** asks you to confirm, then removes the template. Apps that were pointing at it no longer have that wording.

## How a template gets used

Apps already send a built-in email or text. Saving a template only stores custom wording. In the app, leave the custom template field empty to keep the built-in message, or select your template to override it. Typical places:

| Who sends it                                                                                | Where you pick the custom template       |
| ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Appointment emails and texts (request, confirmed, declined, canceled, no-show, rescheduled) | Customer Appointment Updates             |
| Appointment reminders                                                                       | Appointment Reminders                   |
| Waitlist emails and texts                                                                   | Waitlist apps                            |
| Package emails                                                                              | Package email notifications              |
| Gift card emails                                                                            | Gift card studio                         |
| Payment link email or text                                                                  | Payment links                            |
| Sign-in code                                                                                | Customer access, once that channel is on |

OTP and auto-reply starters always ship with Hacado. Appointment email and text starters (and other app starters) show up in **Add new template** after the matching app is installed. See [Create a template](./templates/creating-a-template).

## Which kind to write

- [Text messages](./templates/text-messages) - short transactional texts. Solo and above, and verified custom texting in the United States and Canada.
- [Emails](./templates/emails) - the visual email editor and a page for each block.

### Good to know

- The template **name** has to be unique in your workspace.
- Placeholders such as `{{customer.name}}` are filled in when the message is sent. They are not the customer's real name inside the editor.
- Text message templates are hidden until custom text messages are available. See [Text messaging](/docs/settings/text-messaging).
