import { EmailTemplate } from "../types";

export const PaymentDestinationAlertTemplate: EmailTemplate["paymentDestinationAlert"] =
  {
    subject: "Alerte de sécurité : configuration de paiement modifiée",
    body: {
      previewText:
        "Un paramètre lié au paiement a été modifié sur votre compte Hacado",
      content: [
        {
          type: "title",
          text: "Configuration de paiement modifiée",
        },
        {
          type: "text",
          text: `Bonjour **{{name}}**,

Une modification sensible de la configuration de paiement a été effectuée sur **{{organizationName}}**.

**Détails**
- Action : {{actionLabel}}
- Application : {{appName}}
- Par : {{actorName}} ({{actorEmail}})
- Heure : {{attemptedAt}}
- Adresse IP : {{ip}}

Si vous reconnaissez cette modification, aucune action n'est requise. Sinon, vérifiez l'activité récente, reconnectez votre fournisseur de paiement et réinitialisez les mots de passe concernés.
`,
        },
        {
          type: "button",
          button: {
            text: "Voir l'activité",
            url: "{{activityUrl}}",
          },
        },
        {
          type: "text",
          text: `> **Le bouton ne fonctionne pas ?**

> <span style="font-size: 12px;">Copiez et collez le lien ci-dessous dans votre navigateur :</span>

> <span style="font-size: 12px;">{{activityUrl}}</span>
---`,
        },
      ],
    },
  };
