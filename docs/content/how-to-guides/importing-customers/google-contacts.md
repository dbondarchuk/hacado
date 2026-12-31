---
description: Export Google Contacts as CSV and import them into Hacado.
---

# Google Contacts

Use this when clients live in a Google account rather than a booking product.

## Before you start

- Access to that Google account
- A label or group helps if you do not want every personal contact

## Export from Google Contacts

1. Open [Google Contacts](https://contacts.google.com) while signed in.
2. Optionally select a **label** so you only export clients.
3. Open the **More** menu (three dots) or the sidebar **Export**.
4. Choose **Export**.
5. Pick **Google CSV** (or **Outlook CSV** if you prefer).
6. Download the file.

## What to map in Hacado

Google CSV files have many columns. Map only:

| Google-style column | Import as |
| --- | --- |
| Name, or Given Name + Family Name | **Full name** or **First name** / **Last name** |
| E-mail 1 - Value | **Email** |
| Phone 1 - Value | **Phone** |
| Birthday | **Date of birth** |
| Notes | **Note** |
| Address, organization, other phones | **Ignore** |

Then follow [Importing customers](/docs/customers/importing-customers). Extra Google columns can stay in the file as **Ignore**.

### Good to know

- Exporting the whole address book will import family and personal contacts too. Use a label first when you can.
- Google’s CSV headers are long; use the sample values on the mapping screen to pick the right email and phone columns.
