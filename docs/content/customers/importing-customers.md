---
description: Import a customer list from CSV, including files exported from other booking software.
---

# Importing customers

Use **Import CSV** when you already have a list of clients - from a spreadsheet, or from Square, Fresha, Calendly, and similar tools. Hacado creates customer profiles from the file. It does not move appointments, payments, or packages.

If you are still exporting from another product, start with [How to import customers from other software](/docs/how-to-guides/importing-customers). Column examples live in [CSV file](./csv-file).

## Before you start

- A **CSV** file, 5 MB or smaller, with at least two columns.
- Each person should have a **name**, **email**, and **phone**.
- Decide the **default country** for numbers that have no country code.

## Open Import CSV

1. Open **Customers**.
2. Click **Import CSV**.

![Import CSV next to Add New on the customers list](/img/customers/import-csv-button.png)

The import page explains that you will map columns, review a sample, and that duplicate customers are skipped.

![Choose a CSV file empty state](/img/customers/import-choose-file.png)

## Choose the file

1. Drag the CSV onto the drop zone, or click it and pick the file.

![Drag and drop a CSV file, or click to select](/img/customers/import-dropzone.png)

Hacado reads the file (comma, semicolon, or tab). If the type, size, or format is wrong, an error appears on this screen.

## Import options

After the file loads, check **Import options**.

![First row contains column names, default country, and date of birth format](/img/customers/import-options.png)

1. Leave **First row contains column names** on when the first row is headers. Turn it off if the first row is already a customer.

![First row contains column names switch](/img/customers/import-header-switch.png)

2. Set **Default country for phone numbers** to the country most numbers belong to.

![Default country for phone numbers and date of birth format](/img/customers/import-country-and-date.png)

3. If you map a date of birth column, choose **Date of birth format**. Use **Automatic (unambiguous dates only)** when dates include a four-digit year-first value or a month name. Choose **Day / month / year**, **Month / day / year**, or **Year / month / day** when `03/04/1990` could mean either.

Header detection and mappings are suggestions. Check them before you continue.

## Column mapping

Green badges show that **Full name** (or first + last), **Email**, and **Phone** are mapped. You need all three.

![Column mapping with name, email, and phone badges](/img/customers/import-mapping-badges.png)

A notice explains that marketing preference columns are not imported.

1. For each **Column**, open **Import as** and pick the Hacado field, or **Ignore**.

![Import as list: Ignore, source ID, names, email, phone, date of birth, note](/img/customers/import-as-fields.png)

![Column mapping table with sample values from the file](/img/customers/import-mapping-table.png)

2. Read **Sample** (up to three values) to confirm the mapping.
3. Leave marketing, tags, and other leftover columns as **Ignore**.

![Marketing column mapped to Ignore](/img/customers/import-marketing-ignore.png)

Optional: map an ID from the other system to **Customer or source ID** so a later import from the same source can recognize the same people.

4. Click **Continue**. Hacado checks the file against customers you already have.

**Start over** discards the file and returns to **Choose a CSV file**.

## Review customers

The preview lists every data row with a status.

![Review customers summary and table](/img/customers/import-preview.png)

| Status           | Meaning                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| **Will import**  | New customer, ready                                                                                            |
| **Ignored**      | Already in your records (matched by email or phone). The existing profile is linked in the status              |
| **Won't import** | Invalid row. Typical reasons: missing email, missing phone, or a phone that does not match the default country |

![Preview table with ignored, will import, and won't import rows](/img/customers/import-preview-table.png)

Invalid and duplicate rows stay in the table so you can fix the CSV or mapping. They are not imported.

1. Click **Back to mapping** if you need to change a column or the date format.
2. Click **Import N customers** when the ready count looks right.

![Start over, Back to mapping, and Import 1 customer](/img/customers/import-preview-actions.png)

If every row is duplicate or invalid, there is nothing to import. Fix the file or mapping, then continue again.

## Import and what you see after

Hacado imports ready rows in the background and then shows **Import complete**.

![Import complete with Start over and View customers](/img/customers/import-complete.png)

1. Click **View customers** to open the list, or **Start over** to import another file.

Imported people are regular customers. They can book online using the email or phone you imported, and you can open each profile as usual. See [Working with a customer](./working-with-a-customer).

## Troubleshooting

These are failures the import actually shows:

| What you see                                               | What to do                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| Choose one file with a .csv extension                      | Export or save as `.csv`, not Excel                                        |
| The file must be 5 MB or smaller                           | Split the list or remove extra columns                                     |
| The CSV needs at least two columns                         | Add email and phone columns next to name                                   |
| The CSV file could not be parsed                           | Re-export as CSV (UTF-8). Remove empty sheets                              |
| Map a name, email, and phone                               | Map **Full name** or first + last, plus **Email** and **Phone**            |
| Map each field only once                                   | Two columns cannot both be **Email**                                       |
| Invalid phone number. Check the number and default country | Add a country code, or change **Default country for phone numbers**        |
| Invalid or ambiguous date of birth                         | Pick **Day / month / year** or **Month / day / year**, or use `YYYY-MM-DD` |
| Already in your records                                    | That person is already a customer; the row is skipped                      |
| Missing email or phone                                     | Map both **Email** and **Phone**, and fill those cells                     |
| Marketing preference columns are not imported              | Expected. Map those columns to **Ignore**                                  |

### Good to know

- Importing is how you move a client list from another platform. It is not a live sync. Export again and import again when the other list changes.
- Duplicate matching uses email and phone, including numbers written with spaces or punctuation.
- Online bookings after import still follow [How customers are created](./how-customers-are-created).
