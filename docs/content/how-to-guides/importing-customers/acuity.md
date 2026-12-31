---
description: Export clients from Acuity Scheduling and import the CSV into Hacado.
---

# Acuity Scheduling

Acuity includes a client **Import/export** tool. Export CSV, then import into Hacado.

## Before you start

- An Acuity admin login
- Access to **Clients**

## Export from Acuity

1. Sign in to Acuity Scheduling.
2. Open **Clients**.
3. Open **Import/export** (or **Export** on the clients page).
4. Export clients as **CSV**.
5. Download the file.

## What to map in Hacado

| Acuity-style column | Import as |
| --- | --- |
| First name | **First name** |
| Last name | **Last name** |
| Email | **Email** |
| Phone | **Phone** |
| Notes | **Note** |
| Client ID | **Customer or source ID** (optional) |
| Custom intake fields you do not need | **Ignore** |

Then follow [Importing customers](/docs/customers/importing-customers).

### Good to know

- Acuity appointment types and calendars do not come across. Re-create services in Hacado separately.
- If first and last name are one column, map it to **Full name**.
