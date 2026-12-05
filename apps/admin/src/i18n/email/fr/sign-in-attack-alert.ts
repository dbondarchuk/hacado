import { EmailTemplate } from "../types";

export const SignInAttackAlertTemplate: EmailTemplate["signInAttackAlert"] = {
  subject: "Activité de connexion suspecte sur votre compte",
  body: {
    previewText:
      "Nous avons bloqué des tentatives de connexion répétées sur votre compte",
    content: [
      {
        type: "title",
        text: "Activité de connexion suspecte",
      },
      {
        type: "text",
        text: `Bonjour **{{name}}**,

Nous avons détecté et bloqué des tentatives de connexion échouées répétées sur votre compte Hacado (**{{email}}**).

**Détails**
- Heure : {{attemptedAt}}
- Adresse IP : {{ip}}

Si c'était vous, vous pouvez ignorer cet e-mail et réessayer plus tard. Si vous ne reconnaissez pas cette activité, réinitialisez votre mot de passe dès maintenant et vérifiez les accès récents à votre compte.
`,
      },
      {
        type: "button",
        button: {
          text: "Réinitialiser mon mot de passe",
          url: "{{resetPasswordUrl}}",
        },
      },
      {
        type: "text",
        text: `> **Le bouton ne fonctionne pas ?**

> <span style="font-size: 12px;">Copiez et collez le lien ci-dessous dans votre navigateur :</span>

> <span style="font-size: 12px;">{{resetPasswordUrl}}</span>
---

#### Remarques importantes

- <span style="font-size: 12px;">Nous avons temporairement bloqué d'autres tentatives de connexion pour protéger votre compte</span>
- <span style="font-size: 12px;">**Ne partagez jamais** votre mot de passe ou le lien de réinitialisation avec qui que ce soit</span>
---`,
      },
    ],
  },
};
