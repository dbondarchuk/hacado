import { EmailTemplate } from "../types";

export const SignInAttackAlertTemplate: EmailTemplate["signInAttackAlert"] = {
  subject: "Actividad de inicio de sesión sospechosa en tu cuenta",
  body: {
    previewText:
      "Bloqueamos intentos repetidos de inicio de sesión en tu cuenta",
    content: [
      {
        type: "title",
        text: "Actividad de inicio de sesión sospechosa",
      },
      {
        type: "text",
        text: `Hola **{{name}}**,

Detectamos y bloqueamos intentos fallidos repetidos de inicio de sesión en tu cuenta de Hacado (**{{email}}**).

**Detalles**
- Hora: {{attemptedAt}}
- Dirección IP: {{ip}}

Si fuiste tú, puedes ignorar este correo e intentarlo de nuevo más tarde. Si no reconoces esta actividad, restablece tu contraseña ahora y revisa los accesos recientes a tu cuenta.
`,
      },
      {
        type: "button",
        button: {
          text: "Restablecer mi contraseña",
          url: "{{resetPasswordUrl}}",
        },
      },
      {
        type: "text",
        text: `> **¿El botón no funciona?**

> <span style="font-size: 12px;">Copia y pega el siguiente enlace en tu navegador:</span>

> <span style="font-size: 12px;">{{resetPasswordUrl}}</span>
---

#### Notas importantes

- <span style="font-size: 12px;">Bloqueamos temporalmente más intentos de inicio de sesión para proteger tu cuenta</span>
- <span style="font-size: 12px;">**Nunca compartas** tu contraseña ni el enlace de restablecimiento con nadie</span>
---`,
      },
    ],
  },
};
