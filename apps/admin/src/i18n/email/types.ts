import { UserEmailTemplateProps } from "@hacado/email-builder/static";

export type EmailTemplate = {
  changeEmail: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  resetPassword: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  emailVerification: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  emailOtpVerification: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  emailOtpPasswordReset: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  emailOtpChangeEmail: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  teamInvitation: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  membersReactivated: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  signInAttackAlert: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  sensitiveActionOtp: {
    subject: string;
    body: UserEmailTemplateProps;
  };
  paymentDestinationAlert: {
    subject: string;
    body: UserEmailTemplateProps;
  };
};
