import {
  addonsSelectedBlock,
  buildCustomerEmailTemplate,
  businessFooterBlock,
  manageAppointmentButtonBlock,
  onlineMeetingBlock,
} from "@hacado/email-builder/static";
import { TemplatesTemplate } from "@hacado/types/templates";

export const appointmentCreatedEmailTemplate: TemplatesTemplate =
  buildCustomerEmailTemplate({
    id: "appointment-created-email",
    name: "New appointment email",
    subject: "Your appointment request has been received",
    content: [
      {
        type: "title",
        text: "New appointment request for {{service.name}}",
      },
      {
        type: "text",
        text: `Hi {{fields.name}},

Thank you for selecting {{config.name}}!

We will confirm your appointment for {{dateTime.full}} shortly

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
