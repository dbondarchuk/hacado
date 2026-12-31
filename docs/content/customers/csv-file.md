---
description: CSV columns, examples, and separators for importing customers into Hacado.
---

# Customer CSV file

Hacado imports customers from a **CSV** file. You can build the file in a spreadsheet, or export clients from another booking tool and map the columns. See [Importing customers](./importing-customers) for the dashboard steps, and [How to import customers from other software](/docs/how-to-guides/importing-customers) for export instructions.

## Before you start

- Save as **CSV** (not Excel `.xlsx`). If your export is Excel, open it and **Save as** CSV.
- The file needs **at least three columns**.
- Maximum size is **5 MB**.
- The first row can be column names. Hacado tries to detect that; you can turn the switch off if the first row is already a customer.
- Comma, semicolon, and tab separators are fine. Hacado detects the separator.

Each customer needs a **name**, **email**, and **phone**. Extra columns (marketing opt-in, tags, visit counts) can stay in the file; map them to **Ignore**.

## Columns Hacado can import

| Import as                      | What to put in the cell                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| **Full name**                  | One column with the whole name                                                                          |
| **First name** / **Last name** | Split names; Hacado joins them                                                                          |
| **Email**                      | One address. Stored in lowercase                                                                        |
| **Phone**                      | Any common format. Use **Default country for phone numbers** when numbers have no country code          |
| **Date of birth**              | See dates below                                                                                         |
| **Note**                       | Free text stored on the customer                                                                        |
| **Customer or source ID**      | Optional ID from the other system, so a later import from the same source can recognize the same people |
| **Ignore**                     | Skip the column                                                                                         |

Do not map the same field twice. Marketing preference columns are never imported; no consent is inferred.

## Minimal example

```csv
Name,Email,Phone
Jordan Hale,jordan.hale@example.com,+1 202 555 0100
Riley Nguyen,riley.nguyen@example.com,+1 202 555 0199
```

## First and last name

```csv
First Name,Last Name,Email,Phone,Date of Birth,Notes
Jordan,Hale,jordan.hale@example.com,+1 202 555 0100,1990-04-12,Prefers morning sessions
Riley,Nguyen,riley.nguyen@example.com,+1 202 555 0199,1988-07-15,Allergic to latex
```

Use **Full name** instead of first and last when the export has a single name column.

## Semicolon or tab files

European spreadsheet exports often use semicolons:

```csv
Name;Email;Phone
Jordan Hale;jordan.hale@example.com;+1 202 555 0100
```

Tabs work the same way. You do not pick the separator in Hacado.

## Source ID for later imports

If you export again from the same product, keep its client ID:

```csv
Client ID,Name,Email,Phone
a1b2,Jordan Hale,jordan.hale@example.com,+1 202 555 0100
```

Map **Client ID** to **Customer or source ID**. Use the same source next time so Hacado can match those rows.

## Dates of birth

**Automatic (unambiguous dates only)** accepts year-first values such as `1990-04-12`, named months, and other dates that cannot be day/month swapped.

If a cell could be either day-first or month-first (`03/04/1990`), open **Date of birth format** and choose:

- **Day / month / year**
- **Month / day / year**
- **Year / month / day**

Times in a date-time cell are stored as the date only. Use a four-digit year.

## What is not imported

| In the file                                | What happens                                   |
| ------------------------------------------ | ---------------------------------------------- |
| Marketing / SMS / email opt-in             | Ignored. No consent is stored                  |
| Appointment history, payments, packages    | Not in this import. Only the customer profile  |
| Tags, memberships, photos                  | Ignored unless you mapped a column to **Note** |
| Duplicate email or phone already in Hacado | Row is skipped on review                       |
| Name without email or without phone        | Row is marked invalid                          |
| Invalid phone for the default country      | Row is marked invalid                          |

### Good to know

- Example addresses above use `example.com`. Put your real customers in the file you upload.
- You can leave unused columns in place and map them to **Ignore**.
- After import, people appear on [Customers](./listing-customers). Appointments are not created from the CSV.
