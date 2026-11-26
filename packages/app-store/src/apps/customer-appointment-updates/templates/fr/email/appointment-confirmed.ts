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
    name: "E-mail de rendez-vous confirmé",
    subject: "Rendez-vous confirmé",
    content: [
      {
        type: "title",
        text: "Le rendez-vous pour {{service.name}} a été confirmé",
      },
      {
        type: "text",
        text: `Bonjour {{fields.name}},

Merci d'avoir sélectionné {{config.name}} !

Nous avons confirmé votre rendez-vous le {{dateTime.full}}

Service demandé : {{service.name}}

Spécialiste : {{member.name}}{{#member.jobTitle}} ({{member.jobTitle}}){{/member.jobTitle}}`,
      },
      addonsSelectedBlock(
        "Modules complémentaires sélectionnés : {{#addons}}{{name}}, {{/addons}}",
      ),
      {
        type: "text",
        text: `Heure : {{dateTime.full}}

Durée : {{#duration.hours}}{{.}} heures {{/duration.hours}}{{#duration.minutes}}{{.}} min{{/duration.minutes}}

Prix : {{totalPriceFormatted}}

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
