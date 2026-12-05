---
description: Read every column on the Activity page, understand severity and actors, and use search, filters, and date ranges to find events.
---

# Listing activity

The Activity table lists events newest first. Each row is one event. This page explains the columns and the controls above the table.

![Activity table with search, filters, and paging](/img/activity/activity-table-desktop.png)

## Columns

| Column         | What it shows                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Date**       | When the event happened. Sorted newest first by default. Click the header to change the order.                                         |
| **Severity**   | A badge: **Info**, **Success**, **Warning**, or **Error**. See below.                                                                   |
| **Actor**      | Who or what caused the event. See below.                                                                                               |
| **Event type** | The technical name of the event, such as `appointment.statusChanged`. Shown in a monospace font.                                       |
| **Title**      | A short summary, such as **New appointment** or **Payment recorded**.                                                                  |
| **Description**| More detail, such as a customer name with the status change, or the amount of a payment.                                               |
| **Link**       | Opens the record the event is about. Empty when an event has nothing to open.                                                          |

## Severity

Severity tells you how much attention an event may need.

| Badge       | Meaning                                                                     | Example                                                       |
| ----------- | --------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Info**    | Something happened, nothing needs action.                                   | **Appointment status changed** from pending to confirmed.     |
| **Success** | Something finished as planned.                                              | An app was installed.                                         |
| **Warning** | Something may need a look.                                                  | An app was uninstalled.                                       |
| **Error**   | Something failed.                                                           | A text or email could not be sent.                            |

## Actor

The **Actor** column says who or what caused the event.

- **System**: Hacado did it automatically, not a person.
- **Member: name**: a team member did it.
- **Visitor: name**: a visitor who is not signed in did it, for example on your booking website. The **Actor** filter does not offer this option.
- **Customer: name**: a customer did it. The name links to their [customer record](/docs/customers).

## Search

The search box above the table matches the **event type** and the **link** of each row. Type part of an event type, such as `statusChanged`, to see every row of that kind.

![Search for statusChanged showing three matching events](/img/activity/search-event-type.png)

Search does not match titles, descriptions, or names. To find events about one person, use the **Actor** filter or open that person's record.

## Filters

Filters sit to the right of the search box. Each one narrows the list. Several filters work together.

- **Severity**: tick one or more of **Info**, **Success**, **Warning**, or **Error**.

  ![Severity filter with Info, Success, Warning, and Error](/img/activity/filter-severity.png)

- **Actor**: tick **System**, **Member**, or **Customer**.
- **Event type**: a searchable list of the event types your workspace has. Tick one or more. Type in the box to narrow the list.

  ![Event type filter listing event names](/img/activity/filter-event-type.png)

- **Select date range**: pick a shortcut such as **This Month**, **Last Month**, **This Week**, **Last Week**, **This Year**, **Last Year**, **Next Week**, **Next Month**, or **All Time**. Or pick a start day and an end day on the calendars.

  ![Date range filter with shortcuts and two calendars](/img/activity/filter-date-range.png)

When any filter or the search is active, **Reset filters** appears. Click it to clear everything and return to the full list.

## Rows per page and paging

The footer shows the total, for example **Showing 1 to 10 of 385 entries**. Use **Rows per page** to show 10, 20, 30, 40, or 50 rows. Use the arrows to move between pages.

## On a phone

On a phone, the table scrolls sideways. **Date**, **Severity**, and **Actor** show first. Swipe the table to reach the other columns.

The filters move behind one filter icon next to the search box. Click it to open the **Filters** drawer with **Severity**, **Actor**, **Event type**, and **Select date range**. Click **Show Results** to apply them.

![Activity page on a phone with the table and filter icon](/img/activity/activity-mobile.png)

![Filters drawer on a phone](/img/activity/filters-drawer-mobile.png)

## Troubleshooting

### I see "No results found"

Your search or filters match nothing. Click **Reset filters**, then add filters one at a time.

### An event I expected is missing

Check these in order:

1. A filter or search is still active. Click **Reset filters**.
2. The date range is narrower than the event. Choose **All Time**.
3. The event is older than your plan keeps. See [How long events are kept](/docs/activity#how-long-events-are-kept).

### Good to know

- Sort by **Date** to see recent events first. The newest rows are at the top.
- The **Link** opens the record, so you can act on it from there. Activity itself does not change anything.
