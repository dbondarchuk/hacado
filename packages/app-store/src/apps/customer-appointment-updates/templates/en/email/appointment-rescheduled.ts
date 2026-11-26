import {
  buildCustomerEmailTemplate,
  businessFooterBlock,
  manageAppointmentButtonBlock,
  onlineMeetingBlock,
} from "@hacado/email-builder/static";
import { TemplatesTemplate } from "@hacado/types/templates";

export const appointmentRescheduledEmailTemplate: TemplatesTemplate =
  buildCustomerEmailTemplate({
    id: "appointment-rescheduled-email",
    name: "Rescheduled appointment email",
    subject: "Appointment rescheduled",
    content: [
      {
        type: "title",
        text: "Appointment for {{service.name}} was rescheduled",
      },
      {
        type: "text",
        text: `Hi {{fields.name}},

Thank you for selecting {{config.name}}!

Your appointment for {{service.name}} with {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}} was rescheduled{{#oldDateTime}} from {{oldDateTime.full}}{{/oldDateTime}} to {{dateTime.full}} and duration: {{#duration.hours}}{{.}} hr {{/duration.hours}}{{#duration.minutes}}{{.}} min{{/duration.minutes}}.

Please give us a call at {{config.phone}} as soon as possible if this time does not work for you.

We are looking forward to seeing you!

Best regards,

{{config.name}}`,
      },
      onlineMeetingBlock(),
      manageAppointmentButtonBlock("Manage my appointment"),
      businessFooterBlock,
    ],
  });
