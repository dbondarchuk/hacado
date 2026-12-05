import { EmailTemplate } from "../types";

export const SensitiveActionOtpTemplate: EmailTemplate["sensitiveActionOtp"] = {
  subject: "Tu código de verificación de seguridad de Hacado",
  body: {
    previewText: "Usa este código para confirmar una acción sensible",
    content: [
      {
        type: "title",
        text: "Confirmar una acción sensible",
      },
      {
        type: "text",
        text: `Hola **{{name}}**,

Alguien (esperemos que tú) solicitó un código de verificación para confirmar una acción sensible en tu cuenta de Hacado.

Tu código es:`,
      },
      {
        type: "title",
        text: "{{otp}}",
      },
      {
        type: "text",
        text: `Este código caduca en 5 minutos. No lo compartas con nadie.

Si no solicitaste esto, asegura tu cuenta y contacta con soporte.
`,
      },
    ],
  },
};
