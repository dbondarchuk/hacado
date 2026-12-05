import { EmailTemplate } from "../types";

export const SensitiveActionOtpTemplate: EmailTemplate["sensitiveActionOtp"] = {
  subject: "Ваш код підтвердження безпеки Hacado",
  body: {
    previewText: "Використайте цей код, щоб підтвердити важливу дію",
    content: [
      {
        type: "title",
        text: "Підтвердження важливої дії",
      },
      {
        type: "text",
        text: `Привіт **{{name}}**,

Хтось (сподіваємось, ви) запросив код підтвердження для важливої дії у вашому обліковому записі Hacado.

Ваш код:`,
      },
      {
        type: "title",
        text: "{{otp}}",
      },
      {
        type: "text",
        text: `Код дійсний 5 хвилин. Нікому його не повідомляйте.

Якщо ви цього не запитували, захистіть обліковий запис і зверніться до підтримки.
`,
      },
    ],
  },
};
