import {
  addonsSelectedBlock,
  buildCustomerEmailTemplate,
  businessFooterBlock,
  manageAppointmentButtonBlock,
  onlineMeetingBlock,
} from "@hacado/email-builder/static";
import { TemplatesTemplate } from "@hacado/types/templates";

export const appointmentConfirmedEmailTemplate: TemplatesTemplate =
  buildCustomerEmailTemplate({
    id: "appointment-confirmed-email",
    name: "Підтвердження візиту (email)",
    subject: "Ваш візит підтверджено",
    content: [
      {
        type: "title",
        text: "Візит на послугу {{service.name}} підтверджено",
      },
      {
        type: "text",
        text: `Привіт, {{fields.name}}!

Дякуємо, що обрали {{config.name}}!

Ми підтвердили ваш візит на {{dateTime.full}}.

Послуга: {{service.name}}

Спеціаліст: {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}`,
      },
      addonsSelectedBlock("Додаткові опції: {{#addons}}{{name}}, {{/addons}}"),
      {
        type: "text",
        text: `Час: {{dateTime.full}}

Тривалість: {{#duration.hours}}{{.}} год {{/duration.hours}}{{#duration.minutes}}{{.}} хв{{/duration.minutes}}

Вартість: \${{totalPriceFormatted}}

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
