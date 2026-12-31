---
description: Export a customer list from Vagaro and import a CSV into Hacado.
---

# Vagaro

Vagaro often exports customers as Excel from **Reports**. Save that file as CSV, then import it into Hacado.

## Before you start

- A Vagaro login that can run **Reports**
- Permission to view customer contact details

## Export from Vagaro

1. Sign in to Vagaro.
2. Open **Reports**.
3. Find a **Customers** / **Customer list** report.
4. Run the report and **Export** (Excel is common).
5. Open the file and save it as **CSV** (see [Spreadsheet or Excel](./spreadsheet)).

Some Vagaro layouts also put export on the customer list itself. Use whichever CSV or Excel download includes name plus email or phone.

## What to map in Hacado

| Vagaro-style column | Import as |
| --- | --- |
| First / last or full name | **First name** / **Last name** or **Full name** |
| Email | **Email** |
| Phone / cell | **Phone** |
| Birthday | **Date of birth** |
| Notes | **Note** |
| Sales, membership, marketing | **Ignore** |

Then follow [Importing customers](/docs/customers/importing-customers).

### Good to know

- Memberships and packages in Vagaro are not imported.
- If birthday cells look like `3/4/90`, pick **Date of birth format** in Hacado before you continue.
