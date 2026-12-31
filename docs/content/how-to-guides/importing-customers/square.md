---
description: Export customers from Square and import the CSV into Hacado.
---

# Square

Square can export your customer directory as a CSV. Import that file into Hacado to recreate profiles (not Square invoices or appointments).

## Before you start

- Sign in to Square as someone who can view the **Customers** directory
- You need permission to export customer data

## Export from Square

1. Open Square **Dashboard** in a browser (not only the Point of Sale app).
2. Open **Customers**, then the **Directory** (customer list).
3. Look for **Import and export**, **Export**, or a similar action on the directory. Square often places this near the top of the customer list or under directory settings.
4. Choose **Export** / **CSV**.
5. Download the file when Square finishes.

If you cannot find export, open Square’s help for **export customers** while signed in. The control moves between Square Dashboard updates.

## What to map in Hacado

Square files usually include given name, family name, email, and phone. Map:

| Square-style column | Import as |
| --- | --- |
| First name / Given name | **First name** |
| Last name / Surname | **Last name** |
| Email | **Email** |
| Phone | **Phone** |
| Customer ID | **Customer or source ID** (optional) |
| Notes | **Note** |
| Other columns | **Ignore** |

Then follow [Importing customers](/docs/customers/importing-customers). Examples: [CSV file](/docs/customers/csv-file).

### Good to know

- Square appointments and payments stay in Square. This import only copies people.
- If phones lack a country code, set **Default country for phone numbers** in Hacado before you continue.
