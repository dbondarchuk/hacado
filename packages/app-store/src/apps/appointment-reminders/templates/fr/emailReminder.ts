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
    name: "E-mail de rappel de rendez-vous",
    subject: "Rappel de votre rendez-vous",
    content: [
      {
        type: "title",
        text: "Rappel de votre rendez-vous pour {{service.name}} le {{dateTime.full}}",
      },
      {
        type: "text",
        text: `Bonjour {{fields.name}},

Ceci est un rappel amical concernant votre prochain rendez-vous le {{dateTime.full}} avec {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}.

Nous avons hâte de vous voir !

Cordialement,

{{config.name}}`,
      },
      onlineMeetingBlock({
        whenText: "Quand :",
        codeText: "Code :",
        passwordText: "Mot de passe :",
        buttonText: "Rejoindre la réunion",
        linkText:
          "Problème pour rejoindre ? Copiez-collez ce lien dans votre navigateur :",
      }),
      manageAppointmentButtonBlock("Gérer mon rendez-vous"),
      businessFooterBlock,
    ],
  });
