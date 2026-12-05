import { EmailTemplate } from "../types";

export const PaymentDestinationAlertTemplate: EmailTemplate["paymentDestinationAlert"] =
  {
    subject: "Alerta de seguridad: configuración de pagos modificada",
    body: {
      previewText:
        "Se modificó un ajuste relacionado con pagos en tu cuenta de Hacado",
      content: [
        {
          type: "title",
          text: "Configuración de pagos modificada",
        },
        {
          type: "text",
          text: `Hola **{{name}}**,

Se realizó un cambio sensible en la configuración de pagos de **{{organizationName}}**.

**Detalles**
- Acción: {{actionLabel}}
- App: {{appName}}
- Por: {{actorName}} ({{actorEmail}})
- Hora: {{attemptedAt}}
- Dirección IP: {{ip}}

Si reconoces este cambio, no hace falta hacer nada. Si no, revisa la actividad reciente, vuelve a conectar tu proveedor de pagos y restablece las contraseñas afectadas.
`,
        },
        {
          type: "button",
          button: {
            text: "Revisar actividad",
            url: "{{activityUrl}}",
          },
        },
        {
          type: "text",
          text: `> **¿El botón no funciona?**

> <span style="font-size: 12px;">Copia y pega el siguiente enlace en tu navegador:</span>

> <span style="font-size: 12px;">{{activityUrl}}</span>
---`,
        },
      ],
    },
  };
