---
description: Send one automatic text back when the App that sent the original text does not handle the customer's reply.
---

# Text message auto reply

**Text message auto reply** answers a customer's text automatically. Hacado sends back a short message you can keep as it is or write yourself. Common uses are telling customers that the number is not watched, sharing your hours, or giving a booking link.

It answers only when two things are true. This App is the **Text message responder** under **Default apps**, and the App that sent the original text does not handle the reply. See [Default apps](/docs/apps/overview).

Hacado first offers the reply to that sending App. [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications) is one App that answers its own texts: a customer who replies with the leave word, such as REMOVE, is taken off the waitlist there, and this App stays quiet. If Hacado cannot match the text to a sending App, or that App does not handle the reply, this App sends its message.

## At a glance

| Question                 | Answer                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free. Writing your own text needs Solo or higher.                                                                                   |
| Belongs to               | Company                                                                                                                             |
| Who can add or remove it | Owner and Admin                                                                                                                     |
| Copies                   | More than one                                                                                                                       |
| Outside account needed   | No. The reply goes out through your text message sender, set under **Default apps**.                                              |
| Scopes                   | [Text Message Responder](/docs/apps/scopes-and-events)                                                                              |
| Subscribed events        | None                                                                                                                                |
| Blocks for the website   | None                                                                                                                                |

## Adding the App

1. Open **Apps**, then **Store**, and click **Details** on **Text message auto reply**.

   ![Text message auto reply on its store page](/img/apps/text-message-auto-reply-store.png)

2. Click **Add app**.
3. Turn on **Auto reply**.
4. Check the message. On a plan that allows custom texts, the **Text message content** box is editable. Otherwise the built-in wording is shown.

   ![The Connect new app dialog with Auto reply on and the message preview](/img/apps/text-message-auto-reply-connect-dialog.png)

5. Click **Connect with Text message auto reply**.
6. Open **Apps**, then **Default apps**. Under **Text message responder**, choose **Text message auto reply**, then click **Save**. See [Text Message Forwarding](/docs/apps/text-message-forwarding) for the same step.

![The installed Text message auto reply card](/img/apps/text-message-auto-reply-installed-card.png)

If the connection fails, read **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

- Only one App can be the **Text message responder**. Choosing this App replaces **Text Message Forwarding**, if you set that one before.
- A reply that the sending App already handled does not get this automatic message. A waitlist leave reply is one example.
- Hacado sends the reply from your business name, to the number that texted you.
- If the text is about an appointment, the reply uses that appointment's team member. Otherwise it uses the person who installed the App.

## Changing settings

1. Open **Apps**, then **Installed apps**.
2. Click **Update app** on **Text message auto reply**.

   ![The Update app dialog with Auto reply on and the saved message](/img/apps/text-message-auto-reply-update-dialog.png)

3. Turn **Auto reply** off to stop the replies, or on to start them again.
4. Edit the **Text message content** if your plan allows it. The message can be up to 300 characters.
5. Click **Connect with Text message auto reply** to save.

### Writing your own message

On Solo and above you can write the reply yourself. The unsubscribe line is added for you, so you do not need to type it. On a platform business, custom text also needs verified business details or your own text message sender App. Until then, the built-in wording is used.

**Text message auto reply** is also a starter under **Communications → Templates**, with **Type** set to **Text message**. Saving it makes your own template. The box on **Update app** and that starter use the same values.

| Value | What it becomes |
| --- | --- |
| `config.name` | Your business name |
| `config.phone` | Your business phone. The starter tells them to reply there |
| `customer.name` | The customer's name, when the text belongs to a customer. The greeting is left out when there is no name |
| `reply.message` | The words they just sent |
| `fields.name` | The name on the booking, when the text is about an appointment |
| `service.name` | The service on that appointment |
| `member.name` | The team member |
| `dateTime.full` | That appointment's date, time, and time zone |

A booking text has the same appointment values as [Customer Appointment Updates](/docs/apps/customer-appointment-updates#your-own-wording). How to insert them is in [Text message templates](/docs/communications/templates/text-messages).

## Usage

### Tell customers you are not watching this number

**Use this when:** Customers text a number that only sends appointment texts, and you want them to know.

**You need:** The App connected and set as the **Text message responder**. The built-in wording works without changes.

1. Install the App and keep the built-in message.
2. Set it as the **Text message responder** under **Default apps**.
3. Text the number from your own phone and check that the reply arrives.

### Share your hours and a booking link

**Use this when:** Customers text after hours and you want them to book online.

**You need:** Solo or higher, so you can write your own text.

1. Open **Update app**, and turn **Auto reply** on.
2. Write the message with your hours and your booking link. Keep it under 300 characters.
3. Click **Connect with Text message auto reply** to save, then send yourself a test text.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. Click **Disconnect app** on **Text message auto reply**.
3. Click **Disconnect**.

### What changes afterward

- Hacado stops sending automatic replies. The **Text message responder** is cleared, so replies that no other App answers go to the business email address.
- Past replies stay in **Communications → Logs**.

## Troubleshooting

### The card says **Template not found** after a customer texts

**What you might see:** The card's status changes to **Template not found** after a text comes in.

**Try this:** Open **Update app** and check that **Auto reply** is on. With it off, the App does not send a reply, and it shows this status. Turn it on and save, then send a test text.

### No reply arrives

**What you might see:** A customer texts your number and nothing comes back.

**Try this:**

- Open **Apps → Default apps** and check that **Text message responder** shows **Text message auto reply**. Replies from this App need it to be the responder.
- Check whether the App that sent the original text already handled the reply. [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications) does this for its leave word. This App does not send a second text in that case.
- Open **Communications → Logs** and search for the text. Its handler name shows which App ran.

### The message is not the one I wrote

**What you might see:** The reply shows the built-in wording, not your text.

**Try this:** Custom text needs Solo or higher. On a platform business, it also needs verified business details or your own text message sender App. See [Text messaging](/docs/settings/text-messaging).

### I cannot write my own message

**What you might see:** The **Text message content** box is not editable, and a sample message is shown instead.

**Try this:** Your plan does not allow custom texts yet. Built-in wording is used until you upgrade. See [Plans and permissions](/docs/apps/plans-and-permissions).

## Related

- [Text Message Forwarding](/docs/apps/text-message-forwarding)
- [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications)
- [Default apps](/docs/apps/overview)
- [Communication logs](/docs/communications/logs)
- [Text messaging](/docs/settings/text-messaging)
- [Plans and permissions](/docs/apps/plans-and-permissions)
