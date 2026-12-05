import { EmailTemplate } from "../types";

export const SignInAttackAlertTemplate: EmailTemplate["signInAttackAlert"] = {
  subject: "Suspicious sign-in activity on your account",
  body: {
    previewText: "We blocked repeated sign-in attempts on your account",
    content: [
      {
        type: "title",
        text: "Suspicious sign-in activity",
      },
      {
        type: "text",
        text: `Hi **{{name}}**,

We detected and blocked repeated failed sign-in attempts on your Hacado account (**{{email}}**).

**Details**
- Time: {{attemptedAt}}
- IP address: {{ip}}

If this was you, you can ignore this email and try again later. If you do not recognize this activity, reset your password now and review recent account access.
`,
      },
      {
        type: "button",
        button: {
          text: "Reset password",
          url: "{{resetPasswordUrl}}",
        },
      },
      {
        type: "text",
        text: `> **Button not working?**

> <span style="font-size: 12px;">Copy and paste the link below into your browser:</span>

> <span style="font-size: 12px;">{{resetPasswordUrl}}</span>
---

#### Important Notes

- <span style="font-size: 12px;">We temporarily blocked more sign-in attempts to protect your account</span>
- <span style="font-size: 12px;">**Never share** your password or reset link with anyone</span>
---`,
      },
    ],
  },
};
