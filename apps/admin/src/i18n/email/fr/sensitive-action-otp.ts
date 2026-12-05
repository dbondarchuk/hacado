import { EmailTemplate } from "../types";

export const SensitiveActionOtpTemplate: EmailTemplate["sensitiveActionOtp"] = {
  subject: "Votre code de vérification de sécurité Hacado",
  body: {
    previewText: "Utilisez ce code pour confirmer une action sensible",
    content: [
      {
        type: "title",
        text: "Confirmer une action sensible",
      },
      {
        type: "text",
        text: `Bonjour **{{name}}**,

Quelqu'un (idéalement vous) a demandé un code de vérification pour confirmer une action sensible sur votre compte Hacado.

Votre code est :`,
      },
      {
        type: "title",
        text: "{{otp}}",
      },
      {
        type: "text",
        text: `Ce code expire dans 5 minutes. Ne le partagez avec personne.

Si vous n'avez pas fait cette demande, sécurisez votre compte et contactez le support.
`,
      },
    ],
  },
};
