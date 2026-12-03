---
description: Sell gift cards on your website and track balances inside Hacado.
---

# Gift Card Studio

Gift Card Studio sells **gift cards** on your public site. Visitors pay online using **Stripe**, **Square**, or **PayPal** (**whichever you already connected**). You manage **designs**, **sold cards**, and **redemptions** inside Hacado screens such as Designs, Purchased gift cards, and Settings.

## Adding the App

1. Connect **[Stripe](/docs/apps/stripe)**, **[Square](/docs/apps/square)**, **or [PayPal](/docs/apps/paypal)** first. Resolve any alerts inside their dashboards, then run a tiny test checkout.
2. Open **Apps**, open **Store**, and install **Gift Card Studio**.
3. Finish the **Design** and **pricing** workflow your tenant shows (**Create design**, optional **Purchases** practise path).
4. Buy a cheap real gift card, then redeem it with the same workflow staff will daily.

If checkout fails unexpectedly, **[Apps troubleshooting](/docs/apps/troubleshooting)** collects common fixes.

### Removing Gift Card Studio is blocked while purchases remain

Expect an uninstall error referencing existing purchases honour balances bookkeeping exports refunds until Hacado allows removal.

### Accountants need a say first

Discuss **VAT sales tax breakage expiry legal copy** wherever you operate.

## Blocks

Gift Card Studio adds two blocks to the page builder, in the **Gift Cards** group of the **Blocks** list. They appear once the app is installed, and they are for pages only, not footers. See **[Blocks from apps](/docs/website/blocks/blocks-from-apps)**.

### Gift Card Purchase

The purchase flow for a visitor who wants to buy a gift card.

| Field | What it changes |
| --- | --- |
| **Gift Card Studio app** | The app that sells the cards. It is required. |
| **Hide title and description** | Removes the heading and the text above the form. |
| **Hide steps** | Removes the step indicator. |
| **ID** and **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Gift Card Purchase (Showcase)

The same purchase flow, with a picture of the card beside it and room for your own words. Use it for a page that sells gift cards.

| Field | What it changes |
| --- | --- |
| **Gift Card Studio app** | The app that sells the cards. |
| **Hide title and description** | Removes the heading and the text above the form. |
| **Hide steps** | Removes the step indicator. |
| **Preview position** | **Left** or **Right**. Which side of the form the card preview sits on. On a narrow screen the preview stays below the form. |
| **Show intro text above the form on mobile** | On a phone, puts your intro text above the form. |
| **Amount presets** | Quick amounts that buyers can tap, up to `5`. Use **Add preset** and **Remove preset**. With none set, the block uses `25`, `50`, `75`, and `100`. |

It also has three areas of your own content that you edit on the canvas: the **title**, the area **above the preview**, and the area **below the preview**. Select an area, and **Inspect** shows its styles.

### Good to know

- Choose the app first. The block has nothing to sell until it has one.
- A preset only shows if it is within the minimum and maximum amount in the app's settings.
- Style the block like any other. See **[Styles](/docs/website/styles)**.

## Usage

### Sell holiday gifting without handwritten paper vouchers

**Use this when:** You want prepaid revenue spikes your website can fulfil alone.

### Support corporate buys of many passes

**Use this when:** A single buyer clears checkout for teammates or gifting programmes.

### Keep front desk redemption smooth on busy Saturdays

**Use this when:** Queues spike and handheld codes must stay trustworthy.

## Your own wording

**Use this when:** The purchase email or the recipient email should sound like you.

**You need:** Gift Card Studio installed, so its starters appear in the template list.

1. Open **Communications → Templates**.
2. Click **Add new template**.
3. Set **Type** to **Email**.
4. Open **Template** and pick a starter. See [Create a template](/docs/communications/templates/creating-a-template).

| Starter | Use it for |
| --- | --- |
| **Gift card purchase (to buyer)** | The email to the person who paid |
| **Gift card (to recipient)** | The email to the person the card is for. It includes the code and says the card is attached |

5. Name the template and edit the wording. Click **Save**.
6. Open Gift Card Studio settings. The first **Custom email template** is the email to the buyer. The second is the email to the recipient. Choose the template you saved.

Leave the field empty to go back to the built-in message.

| Value | What it becomes |
| --- | --- |
| `customer.name` | The buyer's name |
| `giftCard.toName` | The recipient's name |
| `giftCard.toEmail` | The recipient's email, when one was entered |
| `giftCard.message` | The note from the buyer, when there is one |
| `giftCard.amountPurchasedFormatted` | The amount, with your currency |
| `giftCard.giftCardCode` | The code the recipient redeems |
| `giftCard.designName` | The design they bought |
| `config.name` | Your business name |

## Removing the App

1. Export purchase ledgers reconcile obligations wait until uninstall is allowed (**product error disappears**).
2. Open **Installed apps**, remove **Gift Card Studio**.

### What changes afterward

Selling new cards pauses redeemed cards follow support guidance for legacy balances.
