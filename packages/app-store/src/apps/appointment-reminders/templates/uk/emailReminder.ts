import {
  buildCustomerEmailTemplate,
  businessFooterBlock,
  manageAppointmentButtonBlock,
  onlineMeetingBlock,
} from "@hacado/email-builder/static";
import { TemplatesTemplate } from "@hacado/types/templates";

export const appointmentReminderEmailTemplate: TemplatesTemplate =
  buildCustomerEmailTemplate({
    id: "appointment-reminder-email",
    name: "Нагадування про запис (email)",
    subject: "Нагадування про ваш запис",
    content: [
      {
        type: "title",
        text: "Нагадування про ваш візит на послугу {{service.name}} {{dateTime.full}}",
      },
      {
        type: "text",
        text: `Привіт, {{fields.name}}!

Це дружнє нагадування про ваш майбутній візит {{dateTime.full}} з {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}.

З нетерпінням чекаємо на зустріч!

З повагою,

{{config.name}}`,
      },
      onlineMeetingBlock({
        whenText: "Коли:",
        codeText: "Код:",
        passwordText: "Пароль:",
        buttonText: "Приєднатися до зустрічі",
        linkText:
          "Не вдається приєднатися? Скопіюйте та вставте це посилання в браузер:",
      }),
      manageAppointmentButtonBlock("Керувати записом"),
      businessFooterBlock,
    ],
  });
