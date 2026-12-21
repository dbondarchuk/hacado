---
description: Pass a customer's text reply to a team member's phone when the App that sent the text does not handle it.
---

# Text Message Forwarding

**Text Message Forwarding** lets a team member answer customer texts from their own phone. When a customer replies and no sending App handles that reply, Hacado sends it to the member's phone. When the member replies to that forwarded text, Hacado sends the answer back to the customer, signed with your business name.

Use it when staff are not at a computer during the day but still need to talk to customers. For an automatic answer in the same situation, use [Text message auto reply](/docs/apps/text-message-auto-reply) instead.

Hacado first offers the reply to the App that sent the original text. [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications) is one App that answers its own texts: a customer who replies with the leave word, such as REMOVE, is taken off the waitlist there, and the reply is not forwarded. If Hacado cannot match the text to a sending App, or that App does not handle the reply, this App forwards it. It does that only when it is the **Text message responder** under **Default apps**.

## At a glance

| Question                 | Answer                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimum plan             | Free                                                                                                                                         |
| Belongs to               | Company                                                                                                                                      |
| Who can add or remove it | Owner and Admin                                                                                                                              |
| Copies                   | More than one                                                                                                                                |
| Outside account needed   | No. Texts go out through your text message sender, set under **Default apps**.                                                               |
| Scopes                   | [Text Message Responder](/docs/apps/scopes-and-events)                                                                                        |
| Subscribed events        | None                                                                                                                                         |
| Blocks for the website   | None                                                                                                                                         |

## Adding the App

1. Open **Apps**, then **Store**, and click **Details** on **Text Message Forwarding**.

   ![Text Message Forwarding on its store page](/img/apps/text-message-forwarding-store.png)

2. Click **Add app**.
3. Choose a **Default member**, or leave it empty.

   ![The Connect new app dialog with no member chosen](/img/apps/text-message-forwarding-connect-dialog.png)

4. Click **Connect with Text Message Forwarding**. The App is connected and listed under **Apps → Installed apps**.

   ![Text Message Forwarding in Installed apps with the status Successfully set up](/img/apps/text-message-forwarding-installed-card.png)

5. Open **Apps**, then **Default apps**. Under **Text message responder**, choose **Text Message Forwarding**, then click **Save**.

   ![The Text message responder field, with no app chosen](/img/apps/default-apps-text-messages.png)

   ![The Text message responder list with Text Message Forwarding](/img/apps/default-apps-responder-options.png)

   ![The Text message responder set to Text Message Forwarding](/img/apps/default-apps-responder-set.png)

   ![The Unsaved bar with Discard and Save](/img/apps/default-apps-save-bar.png)

If the connection fails, read **[Apps troubleshooting](/docs/apps/troubleshooting)**.

### Good to know

- Installing the App does not make it the responder. Until you choose it under **Default apps**, customer replies are not forwarded. Only one App can be the **Text message responder**, so choosing this App replaces any other.
- A reply that the sending App already handled is not forwarded. A waitlist leave reply is one example.
- The **Default member** field appears only on plans that allow more than one team member.
- A reply goes to the team member on the appointment it is about. The **Default member** receives replies that have no assigned member. If you leave it empty, the person who installed the App receives them.

## Changing settings

1. Open **Apps**, then **Installed apps**.
2. Click **Update app** on **Text Message Forwarding**.

   ![The Update app dialog with the default member chosen](/img/apps/text-message-forwarding-update-dialog.png)

3. Change the **Default member**, or click the **×** beside it to clear it.
4. Click **Connect with Text Message Forwarding** to save.

The new member receives replies from the next text onward.

## Usage

### Let the member on the appointment answer

**Use this when:** A customer texts about a booking and the team member on that booking should reply.

**You need:** The App set as the **Text message responder**, and the team member's phone number saved on their profile.

1. The customer replies to a text about their appointment.
2. Hacado sends the reply to the assigned team member's phone. The text reads: "Hi {member}, {customer} has replied from {phone}:" followed by the message, and "You can reply to this message directly".
3. The member replies to that text from their phone.
4. Hacado sends the answer to the customer, starting with your business name.

### Route replies with no member to one phone

**Use this when:** A front-desk person handles messages that are not tied to an appointment.

**You need:** A plan with more than one team member, and that person chosen as the **Default member**.

1. Choose the front-desk member under **Default member** and save.
2. Replies with no assigned member go to that member's phone.

## Removing the App

1. Open **Apps**, then **Installed apps**.
2. Click **Disconnect app** on **Text Message Forwarding**.
3. Click **Disconnect**.

### What changes afterward

- Hacado stops forwarding customer replies. The **Text message responder** is cleared, so replies that no other App answers go to the business email address instead.
- Past replies stay in **Communications → Logs**.

## Troubleshooting

### A customer reply reached no one

**What you might see:** The customer texted, but no team member's phone received it.

**Try this:**

- Open **Apps → Default apps** and check that **Text message responder** shows **Text Message Forwarding**. Only that App forwards replies, and only when the sending App did not handle the text.
- Check whether the App that sent the original text already handled the reply. [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications) does this for its leave word. That reply is not forwarded.
- Check that the team member has a phone number on their profile. If they do not, Hacado uses the business phone number. If that is empty too, nothing is forwarded.
- Open **Communications → Logs** and look for the reply. Its handler name shows which step ran.

### The card says **Error processing Text Message Forwarding reply**

**What you might see:** The App card shows the status **Error processing Text Message Forwarding reply** after a text.

**Try this:** Something failed while forwarding. Open **Communications → Logs** and find the reply, then check the reason. Once the cause is fixed, the next reply is forwarded again.

### The connection fails with **Default member not found**

**What you might see:** **Connect with Text Message Forwarding** shows the status **Error processing Text Message Forwarding configuration**.

**Try this:** The member you chose was removed from the team. Click **Update app**, choose another **Default member** or clear the field, then connect again.

### I cannot see the Default member field

**What you might see:** The form has no **Default member** field.

**Try this:** The field appears only on plans that allow more than one team member. Replies then go to the member on the appointment, or to the person who installed the App.

## Related

- [Text message auto reply](/docs/apps/text-message-auto-reply)
- [Customer waitlist notifications](/docs/apps/customer-waitlist-notifications)
- [Default apps](/docs/apps/overview)
- [Communication logs](/docs/communications/logs)
- [Text messaging](/docs/settings/text-messaging)
- [Plans and permissions](/docs/apps/plans-and-permissions)
