---
description: Turn an Excel or Google Sheets client list into a CSV and import it into Hacado.
---

# Spreadsheet or Excel

Use this when your client list already lives in Google Sheets, Excel, or Numbers.

## Before you start

- One row per person
- A header row helps: **Name** (or first and last), plus **Email** and/or **Phone**

## Google Sheets

1. Open the sheet.
2. Click **File → Download → Comma Separated Values (.csv)**.
3. Import that file in Hacado.

## Microsoft Excel

1. Open the workbook.
2. Click **File → Save As**.
3. Choose **CSV UTF-8 (Comma delimited) (\*.csv)** if you see it, otherwise **CSV (Comma delimited)**.
4. If Excel warns that some features will be lost, confirm. Customer lists do not need Excel formulas in Hacado.

If your regional Excel uses semicolons in CSV files, that is fine. Hacado detects the separator.

## Numbers (Mac)

1. Open the spreadsheet.
2. Click **File → Export To → CSV**.
3. Save the file and import it in Hacado.

## Clean the columns

Keep columns Hacado can map. You can leave extra columns in the file and set them to **Ignore**.

Typical headers:

```csv
Name,Email,Phone,Date of Birth,Notes
```

See [CSV file](/docs/customers/csv-file) for more examples, then [Importing customers](/docs/customers/importing-customers).
