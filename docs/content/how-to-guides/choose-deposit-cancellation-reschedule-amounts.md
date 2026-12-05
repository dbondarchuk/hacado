---
description: Pick deposit percentages, cancellation refunds, and reschedule fees that fit your no-show risk without scaring off first-time bookers.
---

# Choose deposit, cancellation, and reschedule amounts

This guide helps you set **Settings → Appointments** so money rules match how you work. The screens themselves are documented under [Appointment settings](/docs/settings/appointments) and [Deposits and tips](/docs/payments/deposits-and-tips). Here the focus is *what numbers to choose*.

Payments features need **Solo or higher**, and a connected default payment processor, before online deposits and refunds work.

## What you are balancing

| Goal | Too soft | Too hard |
| --- | --- | --- |
| Deposits | More no-shows and empty slots | Fewer first bookings; checkout drop-off |
| Cancellations | Last-minute gaps you cannot refill | Customers feel trapped and leave bad reviews |
| Reschedules | Constant calendar churn | People cancel instead of moving |

Start simple. Change one rule at a time, then watch [Financial overview](/docs/payments/financial-overview) booking completion and your no-show rate for a few weeks.

## Deposits

Open **Settings → Appointments → Payments**.

### A practical starting point

| Setting | Suggested start | Why |
| --- | --- | --- |
| **Require deposit** | On | Locks in intent for paid services |
| **Deposit amount** | **30 to 50%** for most services; **100%** for short, cheap, or high-demand slots | Enough to hurt a no-show; not the full price when the rest is paid at the visit |
| **Min appointments to skip deposit** | **3 to 5** completed visits if you know your regulars | Loyalty without opening the door to brand-new bookers |
| **Minimum amount to require full payment** | Around **$5–$25** (in your currency) | Avoids awkward $2 deposits that cost more in fees than they protect |
| **Tips during booking** | **Only for full payments** if you take deposits; **On** if customers usually pay in full online | Tips on a small deposit feel odd to many customers |

![Payments tab with deposit percentage, loyalty skip, full-payment floor, and tip mode](/img/payments/deposits-settings.png)

### How to think about the percentage

- **Under ~25%** - light friction. Fine for low no-show industries or when slots refill easily.
- **About 30 to 50%** - common middle for photography, beauty, and consulting-style visits.
- **100%** - use when the visit is short, discounted, or hard to resell if empty (flash sales, limited events).

Service and customer overrides still win. Use a higher deposit on a high-risk service even when the workspace default is lower. See [Creating a new service](/docs/catalog/services/creating-a-new-service).

## Cancellations

Open **Settings → Appointments → Cancellations**. There are two columns: appointments **without** a deposit and appointments **with** a deposit.

### Suggested pattern

| How far away the visit is | Without deposit | With deposit |
| --- | --- | --- |
| Far out (for example 7+ days) | Allowed | Full refund of deposit |
| Medium (for example 2 to 6 days) | Allowed, or a small fee | Partial refund (keep 25 to 50% of the deposit) |
| Close (under 24 to 48 hours) | Not allowed, or payment required | Forfeit deposit |

Use **Override rules** with **Earliest applicable time** so the strictest rule closest to the appointment applies. Keep **Refund fees** off unless you intentionally want to return the processor fee portion as well.

### Tips

- Match the forfeiture window to how long you need to refill the slot.
- If you take **no deposit**, a late cancellation fee (percentage or fixed) can stand in for a deposit - but customers must be able to pay it online, which still needs a processor.
- Spell the policy out on your site. Surprises cause chargebacks.

## Reschedules

Open **Settings → Appointments → Reschedules**.

| Setting | Suggested start |
| --- | --- |
| **Allowed** | On |
| **Max reschedules** | **1 to 2** |
| Far from the visit | Allowed free |
| Close to the visit | Not allowed, or **Payment required** (small fixed fee or a low percentage) |

A free reschedule far ahead costs you almost nothing and saves a cancellation. Near the visit, a fee or a block pushes people to keep the time or cancel under your cancellation rules.

## Worked example

Studio session priced at **$320**:

1. Deposit **50%** → **$160** at booking (or **30%** → **$96** if you want a lighter ask).
2. Loyalty skip after **3** completed visits.
3. Cancel 5+ days out → full deposit refund. Inside 48 hours → forfeit deposit.
4. Reschedule once free when 3+ days away; otherwise not allowed online.

Tune from there: if the booking funnel drops hard at **Payment**, lower the deposit or switch tips to **Only for full payments**. If no-shows stay high, raise the deposit or tighten the forfeit window.

## Checklist before you go live

1. Default payment processor is set. See [Setting up payments](/docs/payments/setting-up-payments).
2. Deposit and tip rules saved on **Payments**.
3. Cancellation and reschedule tabs saved with at least a default rule you understand.
4. Book a test visit on your public site and pay with a test card in sandbox (or a small live charge you will refund).
5. Decline or cancel that test and confirm the refund path. See [Refunds](/docs/payments/refunds).

## Related

- [Appointment settings](/docs/settings/appointments)
- [Deposits and tips](/docs/payments/deposits-and-tips)
- [Refunds](/docs/payments/refunds)
- [Confirming, declining, and canceling](/docs/appointments/confirming-declining-and-canceling)
- [Financial overview](/docs/payments/financial-overview)
