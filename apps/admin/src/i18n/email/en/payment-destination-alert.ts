import { EmailTemplate } from "../types";

export const PaymentDestinationAlertTemplate: EmailTemplate["paymentDestinationAlert"] =
  {
    subject: "Security alert: payment configuration changed",
    body: {
      previewText:
        "A payment-related setting was changed on your Hacado account",
      content: [
        {
          type: "title",
          text: "Payment configuration changed",
        },
        {
          type: "text",
          text: `Hi **{{name}}**,

A sensitive payment configuration change was made on **{{organizationName}}**.

**Details**
- Action: {{actionLabel}}
- App: {{appName}}
- By: {{actorName}} ({{actorEmail}})
- Time: {{attemptedAt}}
- IP address: {{ip}}

If you recognize this change, no action is needed. If you do not, review recent activity, reconnect your payment provider, and reset passwords for affected accounts.
`,
        },
        {
          type: "button",
          button: {
            text: "Review activity",
            url: "{{activityUrl}}",
          },
        },
        {
          type: "text",
          text: `> **Button not working?**

> <span style="font-size: 12px;">Copy and paste the link below into your browser:</span>

> <span style="font-size: 12px;">{{activityUrl}}</span>
---`,
        },
      ],
    },
  };
