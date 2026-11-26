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
    name: "Confirmed appointment email",
    subject: "Appointment confirmed",
    content: [
      {
        type: "title",
        text: "Appointment for {{service.name}} was confirmed",
      },
      {
        type: "text",
        text: `Hi {{fields.name}},

Thank you for selecting {{config.name}}!

We have confirmed your appointment on {{dateTime.full}}

Service requested: {{service.name}}

Specialist: {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}`,
      },
      addonsSelectedBlock(),
      {
        type: "text",
        text: `Time: {{dateTime.full}}

Duration: {{#duration.hours}}{{.}} hr {{/duration.hours}}{{#duration.minutes}}{{.}} min{{/duration.minutes}}

Price: {{totalPriceFormatted}}

We are looking forward to seeing you!

Best regards,

{{config.name}}`,
      },
      onlineMeetingBlock(),
      manageAppointmentButtonBlock("Manage my appointment"),
      businessFooterBlock,
    ],
  });
