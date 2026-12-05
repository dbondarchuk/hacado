import { EmailTemplate } from "../types";

export const PaymentDestinationAlertTemplate: EmailTemplate["paymentDestinationAlert"] =
  {
    subject: "Сповіщення безпеки: змінено налаштування оплати",
    body: {
      previewText:
        "У вашому обліковому записі Hacado змінено налаштування, пов’язані з оплатою",
      content: [
        {
          type: "title",
          text: "Змінено налаштування оплати",
        },
        {
          type: "text",
          text: `Привіт **{{name}}**,

У **{{organizationName}}** виконано важливу зміну налаштувань оплати.

**Деталі**
- Дія: {{actionLabel}}
- Додаток: {{appName}}
- Хто: {{actorName}} ({{actorEmail}})
- Час: {{attemptedAt}}
- IP-адреса: {{ip}}

Якщо ви впізнаєте цю зміну, нічого робити не потрібно. Якщо ні — перевірте активність, знову підключіть платіжний сервіс і змініть паролі.
`,
        },
        {
          type: "button",
          button: {
            text: "Переглянути активність",
            url: "{{activityUrl}}",
          },
        },
        {
          type: "text",
          text: `> **Кнопка не працює?**

> <span style="font-size: 12px;">Скопіюйте та вставте посилання нижче у ваш браузер:</span>

> <span style="font-size: 12px;">{{activityUrl}}</span>
---`,
        },
      ],
    },
  };
