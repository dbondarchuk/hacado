import type { Payment } from "@hacado/types/booking";

export const dashboardUrls = {
  customer: (id: string) => `/dashboard/customers/${id}`,
  customers: "/dashboard/customers",
  appointment: (id: string) => `/dashboard/appointments/${id}`,
  payment: (payment: Payment) =>
    `/dashboard/financials/payments?id=${encodeURIComponent(payment._id)}`,
  syncedPayment: (record: { externalId: string }) =>
    `/dashboard/financials/inbox?externalId=${encodeURIComponent(record.externalId)}`,
  syncedPaymentConfirm: (id: string) =>
    `/dashboard/financials/inbox/${id}/confirm`,
  syncedPaymentReject: (id: string) =>
    `/dashboard/financials/inbox/${id}/reject`,
  syncedPaymentIgnore: (id: string) =>
    `/dashboard/financials/inbox/${id}/ignore`,
  syncedPayments: "/dashboard/financials/inbox",
  apps: "/dashboard/apps",
  activity: "/dashboard/activity",
  giftCard: (id: string) => `/dashboard/catalog/gift-cards/${id}`,
  giftCards: "/dashboard/catalog/gift-cards",
  appointmentPackage: (id: string) => `/dashboard/catalog/packages/${id}`,
  appointmentPackages: "/dashboard/catalog/packages",
  field: (id: string) => `/dashboard/catalog/fields/${id}`,
  fields: "/dashboard/catalog/fields",
  addon: (id: string) => `/dashboard/catalog/addons/${id}`,
  addons: "/dashboard/catalog/addons",
  option: (id: string) => `/dashboard/catalog/services/${id}`,
  options: "/dashboard/catalog/services",
  discount: (id: string) => `/dashboard/catalog/discounts/${id}`,
  discounts: "/dashboard/catalog/discounts",
  template: (id: string) => `/dashboard/templates/${id}`,
  templates: "/dashboard/templates",
  page: (id: string) => `/dashboard/pages/${id}`,
  pages: "/dashboard/pages",
  pageHeader: (id: string) => `/dashboard/pages/headers/${id}`,
  pageHeaders: "/dashboard/pages/headers",
  pageFooter: (id: string) => `/dashboard/pages/footers/${id}`,
  pageFooters: "/dashboard/pages/footers",
  settings: "/dashboard/settings",
  asset: (id: string) => `/dashboard/assets/${id}`,
  assets: "/dashboard/assets",
  team: "/dashboard/settings/team",
  teamMember: (id: string) => `/dashboard/settings/team/${id}/profile`,
  billing: "/dashboard/settings/brand",
  textMessagingVerification: "/dashboard/settings/text-messaging/verification",
  /** Brand settings; opens the SMS top-up purchase dialog (see `SmsTopupPurchaseDialog`). */
  billingPurchaseSmsTopup: "/dashboard/settings/brand?purchase_sms_topup=true",
  communicationLogs: "/dashboard/communication-logs",
  communicationLog: (id: string) =>
    `/dashboard/communication-logs?id=${encodeURIComponent(id)}`,
};
