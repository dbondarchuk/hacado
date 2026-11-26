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
    name: "Reminder appointment email",
    subject: "Reminder about your appointment",
    content: [
      {
        type: "title",
        text: "Reminder about your appointment for {{service.name}} on {{dateTime.full}}",
      },
      {
        type: "text",
        text: `Hi {{fields.name}},

This is a friendly reminder about your upcoming appointment on {{dateTime.full}} with {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}.

We are looking forward to seeing you!

Best regards,

{{config.name}}`,
      },
      onlineMeetingBlock(),
      manageAppointmentButtonBlock("Manage my appointment"),
      businessFooterBlock,
    ],
  });
