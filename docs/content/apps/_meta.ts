import type { MetaRecord } from "nextra";

function separator(title: string) {
  return {
    type: "separator" as const,
    title,
  };
}

const meta: MetaRecord = {
  overview: "Overview",
  troubleshooting: "Troubleshooting",
  "--calendars": separator("Calendars & scheduling"),
  "google-calendar": "Google Calendar",
  outlook: "Outlook",
  "ics-feed": "ICS Feed",
  caldav: "CalDAV Calendar",
  "busy-events": "Busy events",
  "url-busy-events": "URL busy events",
  "weekly-schedule": "Weekly schedule",
  "smart-schedule": "Smart schedule",
  "calendar-writer": "Calendar Writer",
  "url-schedule-provider": "URL schedule provider",
  "--meetings": separator("Meetings"),
  zoom: "Zoom",
  "--payments": separator("Payments"),
  stripe: "Stripe",
  square: "Square",
  paypal: "PayPal",
  "payment-links": "Payment Links",
  "--email": separator("Email"),
  smtp: "SMTP",
  resend: "Resend",
  "--notifications": separator("Notifications"),
  "my-appointment-notifications": "My appointment notifications",
  "customer-appointment-updates": "Customer Appointment Updates",
  "appointment-reminders": "Appointment Reminders",
  "customer-package-email-notification": "Customer package emails",
  "customer-waitlist-notifications": "Customer waitlist notifications",
  "--sms": separator("Text messaging"),
  "text-belt": "Textbelt SMS",
  "text-message-auto-reply": "Text message auto reply",
  "text-message-forwarding": "Text Message Forwarding",
  "--site": separator("Website features"),
  blog: "Blog",
  waitlist: "Waitlist",
  forms: "Forms",
  "gift-card-studio": "Gift Card Studio",
  "my-cabinet": "My Cabinet",
  "automatic-structured-data": "Automatic structured data",
  "automatic-ai-discovery": "Automatic AI discovery",
  "custom-scripts": "Custom scripts",
  "google-analytics": "Google Analytics",
  "--other": separator("Contacts & automation"),
  carddav: "CardDAV contacts",
  webhooks: "Webhooks",
};

export default meta;
