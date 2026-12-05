import { EmailTemplate } from "../types";

export const SensitiveActionOtpTemplate: EmailTemplate["sensitiveActionOtp"] = {
  subject: "Your Hacado security verification code",
  body: {
    previewText: "Use this code to confirm a sensitive action",
    content: [
      {
        type: "title",
        text: "Confirm a sensitive action",
      },
      {
        type: "text",
        text: `Hi **{{name}}**,

Someone (hopefully you) requested a verification code to confirm a sensitive action on your Hacado account.

Your code is:`,
      },
      {
        type: "title",
        text: "{{otp}}",
      },
      {
        type: "text",
        text: `This code expires in 5 minutes. Do not share it with anyone.

If you did not request this, secure your account and contact support.
`,
      },
    ],
  },
};
