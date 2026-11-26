import { getCustomerOtpEmail } from "@hacado/services/customer-auth-emails";
import { TemplatesTemplate } from "@hacado/types/templates";
import { autoReplyTextMessageTemplate } from "./text-message/auto-reply";
import { customerOtpTextTemplate } from "./text-message/customer-otp";

export const enTemplates: Record<string, TemplatesTemplate> = {
  "customer-otp-email": getCustomerOtpEmail("en"),
  "customer-otp-text": customerOtpTextTemplate,
  "auto-reply-text-message": autoReplyTextMessageTemplate,
};
